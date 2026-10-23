import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { format, parseISO, subDays } from "date-fns";
import {
  BarChart3,
  BellRing,
  Check,
  ChefHat,
  Coffee,
  CreditCard,
  IndianRupee,
  LayoutDashboard,
  Loader2,
  LogOut,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  Shirt,
  ShoppingBag,
  Store,
  Trash2,
  Users,
  UtensilsCrossed,
} from "lucide-react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import type { Json, Tables } from "@/integrations/supabase/types";
import {
  categories,
  isBistroCategory,
  isCurrentMenu,
  menuItems as localMenuItems,
} from "@/data/menuData";
import { stationForCategory, STATION_LABEL, isReleasedToKitchen, type Station } from "@/lib/kitchen";
import { CAFE_UPI_ID, IS_UPI_CONFIGURED } from "@/lib/payment";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import JampotMark from "@/components/JampotMark";
import SkuOverview from "@/pages/owner/merch/SkuOverview";
import MerchOrders from "@/pages/owner/merch/MerchOrders";
import AddonsEditor from "@/pages/owner/AddonsEditor";
import { copyDrafts, draftFromRow, draftsToRows, validateAddonDrafts, type AddonDraft, type AddonRow } from "@/lib/addonsAdmin";
import { useMerchData } from "@/pages/owner/merch/useMerchData";
import { foodCode } from "@/lib/orderCode";

type OwnerRole = "admin" | "staff";
type OwnerTab = "live" | "jampot" | "bistro" | "merch" | "merchOrders" | "stock" | "payments" | "analytics" | "team" | "settings";
type OrderStatus = "pending" | "preparing" | "ready" | "completed" | "cancelled";
type PaymentStatus = "unpaid" | "paid_unverified" | "paid" | "failed" | "refunded";

interface OwnerMenuItem {
  id: string;
  name: string;
  price: number;
  price_small: number | null;
  price_large: number | null;
  category: string;
  is_veg: boolean;
  is_available: boolean;
  created_at?: string;
}

interface OrderLine {
  id: string;
  name: string;
  price: number;
  quantity: number;
  isVeg?: boolean;
  category?: string;
  /** Names of the add-ons ticked on this line. */
  addons?: string[];
}

type OwnerOrder = Tables<"orders">;

interface PendingUser {
  user_id: string;
  email: string;
  created_at: string;
}

interface TeamUser extends PendingUser {
  role: OwnerRole | null;
}

interface MenuDraft {
  id?: string;
  name: string;
  category: string;
  price: string;
  priceSmall: string;
  priceLarge: string;
  isVeg: boolean;
  hasVariants: boolean;
  isAvailable: boolean;
}

const emptyDraft: MenuDraft = {
  name: "",
  category: "",
  price: "",
  priceSmall: "",
  priceLarge: "",
  isVeg: true,
  hasVariants: false,
  isAvailable: true,
};

type OwnerSection = "food" | "merch" | "general";

const navItems: Array<{ id: OwnerTab; label: string; icon: React.ElementType; section: OwnerSection; adminOnly?: boolean }> = [
  { id: "live", label: "Live Orders", icon: BellRing, section: "food" },
  { id: "jampot", label: "Jampot Menu", icon: UtensilsCrossed, section: "food" },
  { id: "bistro", label: "Bistro Menu", icon: Coffee, section: "food" },
  { id: "stock", label: "Stock", icon: Package, section: "food" },
  { id: "payments", label: "Payments", icon: CreditCard, section: "food" },
  { id: "analytics", label: "Analytics", icon: BarChart3, section: "food" },
  { id: "merch", label: "Products", icon: Shirt, section: "merch" },
  { id: "merchOrders", label: "Orders", icon: ShoppingBag, section: "merch" },
  { id: "team", label: "Team", icon: Users, section: "general", adminOnly: true },
  { id: "settings", label: "Settings", icon: Settings, section: "general" },
];

const sectionOf = (tab: OwnerTab): OwnerSection => navItems.find((item) => item.id === tab)?.section ?? "food";

const statusTone: Record<string, string> = {
  pending: "bg-amber-100 text-amber-800 border-amber-200",
  preparing: "bg-blue-100 text-blue-800 border-blue-200",
  ready: "bg-emerald-100 text-emerald-800 border-emerald-200",
  completed: "bg-slate-100 text-slate-700 border-slate-200",
  cancelled: "bg-red-100 text-red-800 border-red-200",
  unpaid: "bg-slate-100 text-slate-700 border-slate-200",
  paid_unverified: "bg-amber-100 text-amber-800 border-amber-200",
  paid: "bg-emerald-100 text-emerald-800 border-emerald-200",
  failed: "bg-red-100 text-red-800 border-red-200",
  refunded: "bg-purple-100 text-purple-800 border-purple-200",
};

const titleForTab: Record<OwnerTab, { title: string; description: string }> = {
  live: { title: "Live kitchen", description: "Incoming orders, station routing and preparation status." },
  jampot: { title: "Jampot menu", description: "Meals, munchies and regular beverages." },
  bistro: { title: "Bistro menu", description: "Coffee and desserts, managed separately." },
  merch: { title: "Merch products & stock", description: "One row per product, sizes rolled up. Set one expected arrival date per SKU and record stock as it lands." },
  merchOrders: { title: "Merch orders", description: "Confirm UPI payments, then hand over merch at the café." },
  stock: { title: "Stock control", description: "Hide unavailable products instantly without deleting them." },
  payments: { title: "Payment verification", description: "Review UPI references and reconcile counter payments." },
  analytics: { title: "Sales analytics", description: "Revenue, customer and product performance." },
  team: { title: "Team access", description: "Approve staff and protect administrative access." },
  settings: { title: "Store settings", description: "Control ordering availability and production readiness." },
};

const parseOrderLines = (value: Json): OrderLine[] => {
  if (!Array.isArray(value)) return [];
  return value.flatMap((line) => {
    if (!line || typeof line !== "object" || Array.isArray(line)) return [];
    const record = line as Record<string, Json | undefined>;
    if (typeof record.name !== "string") return [];
    return [{
      id: typeof record.id === "string" ? record.id : record.name,
      name: record.name,
      price: typeof record.price === "number" ? record.price : 0,
      quantity: typeof record.quantity === "number" ? record.quantity : 1,
      isVeg: typeof record.isVeg === "boolean" ? record.isVeg : undefined,
      category: typeof record.category === "string" ? record.category : undefined,
      addons: Array.isArray(record.addons)
        ? record.addons.flatMap((addon) => {
            const name = addon && typeof addon === "object" && !Array.isArray(addon) ? (addon as Record<string, Json | undefined>).name : undefined;
            return typeof name === "string" ? [name] : [];
          })
        : undefined,
    }];
  });
};

const localMenuRows = (): OwnerMenuItem[] => localMenuItems.map((item) => ({
  id: item.id,
  name: item.name,
  price: item.price,
  price_small: item.priceSmall ?? null,
  price_large: item.priceLarge ?? null,
  category: item.category,
  is_veg: item.isVeg,
  is_available: item.orderable !== false,
}));

const money = (amount: number | string | null | undefined) => `₹${Number(amount || 0).toFixed(0)}`;

const OwnerConsole: React.FC = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<OwnerRole | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<OwnerTab>("live");
  const section = sectionOf(activeTab);
  const switchTab = (tab: OwnerTab) => setActiveTab(tab);
  const merch = useMerchData(role !== null);
  const [orders, setOrders] = useState<OwnerOrder[]>([]);
  const [menuItems, setMenuItems] = useState<OwnerMenuItem[]>([]);
  const [menuDbReady, setMenuDbReady] = useState(false);
  const [stock, setStock] = useState<Record<string, boolean>>({});
  const [delivery, setDelivery] = useState({ id: "", is_open: false, dine_in_only: false, admin_override: false });
  const [pendingUsers, setPendingUsers] = useState<PendingUser[]>([]);
  const [teamUsers, setTeamUsers] = useState<TeamUser[]>([]);
  const [menuSearch, setMenuSearch] = useState("");
  const [paymentSearch, setPaymentSearch] = useState("");
  const [addons, setAddons] = useState<AddonRow[]>([]);
  const [addonDrafts, setAddonDrafts] = useState<AddonDraft[]>([]);
  const [removedAddons, setRemovedAddons] = useState<AddonDraft[]>([]);
  const [stockSearch, setStockSearch] = useState("");
  const [stockCategory, setStockCategory] = useState("all");
  const [stockStatus, setStockStatus] = useState<"all" | "available" | "out">("all");
  const [analyticsFrom, setAnalyticsFrom] = useState(format(subDays(new Date(), 7), "yyyy-MM-dd"));
  const [analyticsTo, setAnalyticsTo] = useState(format(new Date(), "yyyy-MM-dd"));
  const [draft, setDraft] = useState<MenuDraft>(emptyDraft);
  const [editorOpen, setEditorOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<OwnerMenuItem | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [clock, setClock] = useState(() => Date.now());

  const checkAccess = useCallback(async (sessionUser: User | null) => {
    if (!sessionUser) {
      setUser(null);
      setRole(null);
      setAuthLoading(false);
      navigate("/auth", { replace: true });
      return;
    }

    setUser(sessionUser);
    const [{ data: isAdmin }, { data: isStaff }] = await Promise.all([
      supabase.rpc("has_role", { _user_id: sessionUser.id, _role: "admin" }),
      supabase.rpc("has_role", { _user_id: sessionUser.id, _role: "staff" }),
    ]);

    if (!isAdmin && !isStaff) {
      setRole(null);
      setAuthLoading(false);
      navigate("/auth", { replace: true });
      return;
    }

    setRole(isAdmin ? "admin" : "staff");
    setAuthLoading(false);
  }, [navigate]);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => checkAccess(session?.user ?? null));
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setTimeout(() => checkAccess(session?.user ?? null), 0);
    });
    return () => subscription.unsubscribe();
  }, [checkAccess]);

  const loadOrders = useCallback(async () => {
    const { data, error } = await supabase.from("orders").select("*").order("created_at", { ascending: false }).limit(500);
    if (error) throw error;
    setOrders(data || []);
  }, []);

  const loadMenu = useCallback(async () => {
    const { data, error } = await supabase.from("menu_items").select("*").order("category").order("name");
    if (error) throw error;
    const rows = (data || []) as OwnerMenuItem[];
    const current = isCurrentMenu(rows);
    setMenuDbReady(current);
    setMenuItems(current ? rows : localMenuRows());
  }, []);

  const loadAddons = useCallback(async () => {
    const { data, error } = await supabase.from("menu_item_addons").select("*").order("sort_order").order("name");
    if (error) throw error;
    setAddons((data || []).map((row) => ({ ...row, price: Number(row.price) })));
  }, []);

  const loadStock = useCallback(async () => {
    const { data, error } = await supabase.from("stock_status").select("item_id,is_available");
    if (error) throw error;
    setStock(Object.fromEntries((data || []).map((row) => [row.item_id, row.is_available])));
  }, []);

  const loadDelivery = useCallback(async () => {
    const { data, error } = await supabase.from("delivery_settings").select("*").limit(1).maybeSingle();
    if (error) throw error;
    if (data) setDelivery(data);
  }, []);

  const loadTeam = useCallback(async () => {
    const [{ data: pending, error: pendingError }, { data: active, error: activeError }] = await Promise.all([
      supabase.rpc("get_pending_users"),
      supabase.rpc("get_all_users_with_roles"),
    ]);
    if (pendingError) throw pendingError;
    if (activeError) throw activeError;
    setPendingUsers(pending || []);
    setTeamUsers((active || []) as TeamUser[]);
  }, []);

  const loadAll = useCallback(async (quiet = false) => {
    if (!role) return;
    if (quiet) setRefreshing(true);
    else setLoading(true);
    try {
      await Promise.all([loadOrders(), loadMenu(), loadAddons(), loadStock(), loadDelivery(), ...(role === "admin" ? [loadTeam()] : [])]);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not load owner data";
      toast({ title: "Owner console unavailable", description: message, variant: "destructive" });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [loadAddons, loadDelivery, loadMenu, loadOrders, loadStock, loadTeam, role, toast]);

  useEffect(() => {
    if (!role) return;
    const timer = window.setTimeout(() => void loadAll(), 0);
    return () => window.clearTimeout(timer);
  }, [role, loadAll]);

  useEffect(() => {
    const timer = window.setInterval(() => setClock(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!role) return;
    const ordersChannel = supabase.channel("owner-orders").on(
      "postgres_changes",
      { event: "*", schema: "public", table: "orders" },
      () => loadOrders().catch(() => undefined),
    ).subscribe();
    const stockChannel = supabase.channel("owner-stock").on(
      "postgres_changes",
      { event: "*", schema: "public", table: "stock_status" },
      () => loadStock().catch(() => undefined),
    ).subscribe();
    const deliveryChannel = supabase.channel("owner-delivery").on(
      "postgres_changes",
      { event: "*", schema: "public", table: "delivery_settings" },
      () => loadDelivery().catch(() => undefined),
    ).subscribe();
    return () => {
      supabase.removeChannel(ordersChannel);
      supabase.removeChannel(stockChannel);
      supabase.removeChannel(deliveryChannel);
    };
  }, [loadDelivery, loadOrders, loadStock, role]);

  const visibleNav = navItems.filter((item) => (!item.adminOnly || role === "admin") && item.section === section);

  const pendingOrders = useMemo(
    () => orders.filter((order) => ["pending", "preparing", "ready"].includes(order.status)),
    [orders],
  );

  const liveOrders = useMemo(
    () => pendingOrders.filter((order) => isReleasedToKitchen(order.scheduled_for, clock)),
    [clock, pendingOrders],
  );

  const upcomingOrders = useMemo(
    () => pendingOrders.filter((order) => !isReleasedToKitchen(order.scheduled_for, clock)),
    [clock, pendingOrders],
  );

  const addonsByItem = useMemo(() => {
    const map = new Map<string, AddonRow[]>();
    addons.forEach((addon) => map.set(addon.menu_item_id, [...(map.get(addon.menu_item_id) ?? []), addon]));
    return map;
  }, [addons]);

  const stockCategories = useMemo(
    () => categories.filter((category) => category.id !== "all" && menuItems.some((item) => item.category === category.id)),
    [menuItems],
  );

  const stockCounts = useMemo(() => {
    const out = menuItems.filter((item) => stock[item.id] === false).length;
    return { all: menuItems.length, out, available: menuItems.length - out };
  }, [menuItems, stock]);

  const filteredStockItems = useMemo(() => {
    const query = stockSearch.trim().toLowerCase();
    return menuItems.filter((item) => {
      const available = stock[item.id] !== false;
      if (stockStatus === "available" && !available) return false;
      if (stockStatus === "out" && available) return false;
      if (stockCategory !== "all" && item.category !== stockCategory) return false;
      if (!query) return true;
      const categoryName = categories.find((category) => category.id === item.category)?.name ?? "";
      return item.name.toLowerCase().includes(query) || categoryName.toLowerCase().includes(query);
    });
  }, [menuItems, stock, stockSearch, stockCategory, stockStatus]);

  // Add-ons follow the same filters as the items they belong to.
  const filteredStockAddons = useMemo(() => {
    const query = stockSearch.trim().toLowerCase();
    const itemsById = new Map(menuItems.map((item) => [item.id, item]));
    return addons.flatMap((addon) => {
      const parent = itemsById.get(addon.menu_item_id);
      if (!parent) return [];
      if (stockStatus === "available" && !addon.is_available) return [];
      if (stockStatus === "out" && addon.is_available) return [];
      if (stockCategory !== "all" && parent.category !== stockCategory) return [];
      if (query && !addon.name.toLowerCase().includes(query) && !parent.name.toLowerCase().includes(query)) return [];
      return [{ addon, parent }];
    });
  }, [addons, menuItems, stockSearch, stockCategory, stockStatus]);

  const stockFiltersActive = stockSearch.trim() !== "" || stockCategory !== "all" || stockStatus !== "all";

  const filteredPayments = useMemo(() => {
    const query = paymentSearch.trim().toLowerCase();
    return orders.filter((order) => {
      if (!order.payment_method) return false;
      return !query || [order.customer_name, order.customer_mobile, order.payment_ref || "", order.id]
        .some((value) => value.toLowerCase().includes(query));
    });
  }, [orders, paymentSearch]);

  const analyticsOrders = useMemo(() => {
    const from = new Date(`${analyticsFrom}T00:00:00`).getTime();
    const to = new Date(`${analyticsTo}T23:59:59`).getTime();
    return orders.filter((order) => {
      const time = new Date(order.created_at).getTime();
      return time >= from && time <= to && order.status !== "cancelled";
    });
  }, [analyticsFrom, analyticsTo, orders]);

  const analytics = useMemo(() => {
    const productMap = new Map<string, { quantity: number; revenue: number }>();
    const customers = new Set<string>();
    let revenue = 0;
    analyticsOrders.forEach((order) => {
      revenue += Number(order.total_amount);
      customers.add(order.customer_mobile);
      parseOrderLines(order.items).forEach((line) => {
        const existing = productMap.get(line.name) || { quantity: 0, revenue: 0 };
        productMap.set(line.name, {
          quantity: existing.quantity + line.quantity,
          revenue: existing.revenue + line.price * line.quantity,
        });
      });
    });
    return {
      revenue,
      customers: customers.size,
      average: analyticsOrders.length ? revenue / analyticsOrders.length : 0,
      products: Array.from(productMap.entries()).sort((a, b) => b[1].revenue - a[1].revenue).slice(0, 10),
    };
  }, [analyticsOrders]);

  const updateOrderStatus = async (orderId: string, status: OrderStatus) => {
    setUpdatingId(orderId);
    const { error } = await supabase.from("orders").update({ status }).eq("id", orderId);
    if (error) toast({ title: "Order update failed", description: error.message, variant: "destructive" });
    else await loadOrders();
    setUpdatingId(null);
  };

  const updatePaymentStatus = async (orderId: string, paymentStatus: PaymentStatus) => {
    setUpdatingId(orderId);
    const { error } = await supabase.from("orders").update({ payment_status: paymentStatus }).eq("id", orderId);
    if (error) toast({ title: "Payment update failed", description: error.message, variant: "destructive" });
    else {
      toast({ title: "Payment updated", description: `Marked ${paymentStatus.replace("_", " ")}.` });
      await loadOrders();
    }
    setUpdatingId(null);
  };

  const updateStock = async (item: OwnerMenuItem, isAvailable: boolean) => {
    setUpdatingId(item.id);
    const { error } = await supabase.from("stock_status").upsert({
      item_id: item.id,
      item_name: item.name,
      is_available: isAvailable,
      updated_by: user?.id || null,
    }, { onConflict: "item_id" });
    if (error) toast({ title: "Stock update failed", description: error.message, variant: "destructive" });
    else setStock((current) => ({ ...current, [item.id]: isAvailable }));
    setUpdatingId(null);
  };

  const setAddonAvailability = async (addon: AddonRow, available: boolean) => {
    setUpdatingId(addon.id);
    const { error } = await supabase.rpc("set_addon_availability", { p_addon_id: addon.id, p_available: available });
    if (error) toast({ title: "Add-on update failed", description: error.message, variant: "destructive" });
    else setAddons((current) => current.map((row) => (row.id === addon.id ? { ...row, is_available: available } : row)));
    setUpdatingId(null);
  };

  const updateDelivery = async (updates: Partial<typeof delivery>) => {
    if (!delivery.id) return;
    setUpdatingId("delivery");
    const payload = { ...updates, updated_by: user?.id || null };
    const { error } = await supabase.from("delivery_settings").update(payload).eq("id", delivery.id);
    if (error) toast({ title: "Store setting failed", description: error.message, variant: "destructive" });
    else setDelivery((current) => ({ ...current, ...updates }));
    setUpdatingId(null);
  };

  const openNewItem = (bistro: boolean) => {
    setDraft({ ...emptyDraft, category: bistro ? "coffee" : "fries-munchies" });
    setAddonDrafts([]);
    setRemovedAddons([]);
    setEditorOpen(true);
  };

  const openEditItem = (item: OwnerMenuItem) => {
    setDraft({
      id: item.id,
      name: item.name,
      category: item.category,
      price: item.price ? String(item.price) : "",
      priceSmall: item.price_small != null ? String(item.price_small) : "",
      priceLarge: item.price_large != null ? String(item.price_large) : "",
      isVeg: item.is_veg,
      hasVariants: item.price_small != null || item.price_large != null,
      isAvailable: item.is_available,
    });
    setAddonDrafts((addonsByItem.get(item.id) ?? []).map(draftFromRow));
    setRemovedAddons([]);
    setEditorOpen(true);
  };

  const saveMenuItem = async () => {
    if (role !== "admin" || !menuDbReady) return;
    if (draft.name.trim().length < 2 || !draft.category) {
      toast({ title: "Missing menu details", variant: "destructive" });
      return;
    }
    const price = Number(draft.price || 0);
    const small = draft.hasVariants ? Number(draft.priceSmall || 0) : null;
    const large = draft.hasVariants ? Number(draft.priceLarge || 0) : null;
    if ((!draft.hasVariants && price <= 0) || (draft.hasVariants && (!small || !large || small <= 0 || large <= 0))) {
      toast({ title: "Enter valid prices", variant: "destructive" });
      return;
    }
    const addonProblem = validateAddonDrafts(addonDrafts);
    if (addonProblem) {
      toast({ title: "Check the add-ons", description: addonProblem, variant: "destructive" });
      return;
    }
    setSaving(true);
    const payload = {
      name: draft.name.trim(),
      category: draft.category,
      price: draft.hasVariants ? 0 : price,
      price_small: small,
      price_large: large,
      is_veg: draft.isVeg,
      is_available: draft.isAvailable,
    };
    let itemId = draft.id;
    let saveError: { message: string } | null;
    if (draft.id) {
      saveError = (await supabase.from("menu_items").update(payload).eq("id", draft.id)).error;
    } else {
      const inserted = await supabase.from("menu_items").insert(payload).select("id").single();
      saveError = inserted.error;
      itemId = inserted.data?.id;
    }

    // Add-ons are saved with the item: removed ones deleted, the rest upserted in list order.
    if (!saveError && itemId) {
      const removedIds = removedAddons.flatMap((addon) => (addon.id ? [addon.id] : []));
      if (removedIds.length) {
        saveError = (await supabase.from("menu_item_addons").delete().in("id", removedIds)).error;
      }
      if (!saveError && addonDrafts.length) {
        saveError = (await supabase.from("menu_item_addons").upsert(draftsToRows(addonDrafts, itemId), { onConflict: "id" })).error;
      }
    }

    if (saveError) toast({ title: "Menu update failed", description: saveError.message, variant: "destructive" });
    else {
      toast({ title: draft.id ? "Item updated" : "Item added" });
      setEditorOpen(false);
      await Promise.all([loadMenu(), loadAddons()]);
    }
    setSaving(false);
  };

  const deleteMenuItem = async () => {
    const target = deleteTarget;
    if (role !== "admin" || !menuDbReady || !target) return;
    setSaving(true);
    // Add-ons go with the item (cascade). Past orders keep their own copy of the name and price.
    const { error } = await supabase.from("menu_items").delete().eq("id", target.id);
    if (error) {
      toast({ title: "Couldn't delete the item", description: error.message, variant: "destructive" });
    } else {
      await supabase.from("stock_status").delete().eq("item_id", target.id);
      toast({ title: "Item deleted", description: target.name });
      setDeleteTarget(null);
      await Promise.all([loadMenu(), loadAddons()]);
    }
    setSaving(false);
  };

  const setUserRole = async (userId: string, nextRole: OwnerRole | null) => {
    setUpdatingId(userId);
    const { error } = await supabase.rpc("set_user_role", { p_user_id: userId, p_role: nextRole });
    if (error) toast({ title: "Access update failed", description: error.message, variant: "destructive" });
    else {
      toast({ title: "Team access updated" });
      await loadTeam();
    }
    setUpdatingId(null);
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    navigate("/auth", { replace: true });
  };

  if (authLoading || loading) {
    return (
      <div className="grid min-h-screen place-items-center bg-background">
        <div className="text-center">
          <Loader2 className="mx-auto h-8 w-8 animate-spin text-primary" />
          <p className="mt-3 text-sm text-muted-foreground">Securing owner console…</p>
        </div>
      </div>
    );
  }

  if (!role) return null;

  const renderMenuTab = (bistro: boolean) => {
    const filtered = menuItems.filter((item) => isBistroCategory(item.category) === bistro)
      .filter((item) => item.name.toLowerCase().includes(menuSearch.toLowerCase()));
    return (
      <div className="space-y-5">
        {!menuDbReady && (
          <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
            <strong>Database menu migration pending.</strong> The approved menu is shown for review, but editing is locked until production migrations are applied.
          </div>
        )}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full max-w-md">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={menuSearch} onChange={(event) => setMenuSearch(event.target.value)} placeholder="Search this menu…" className="pl-9" />
          </div>
          {role === "admin" && (
            <Button onClick={() => openNewItem(bistro)} disabled={!menuDbReady} className="gap-2">
              <Plus className="h-4 w-4" /> Add item
            </Button>
          )}
        </div>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((item) => (
            <Card key={item.id} className="overflow-hidden">
              <CardContent className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className={`h-3 w-3 rounded-sm border-2 ${item.is_veg ? "border-emerald-600" : "border-red-600"}`} />
                      <h3 className="truncate font-semibold">{item.name}</h3>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {categories.find((category) => category.id === item.category)?.name || item.category}
                      {addonsByItem.get(item.id)?.length ? ` · ${addonsByItem.get(item.id)?.length} ${addonsByItem.get(item.id)?.length === 1 ? "add-on" : "add-ons"}` : ""}
                    </p>
                  </div>
                  <Badge variant={item.is_available ? "default" : "secondary"}>{item.is_available ? "Active" : "Archived"}</Badge>
                </div>
                <div className="mt-4 flex items-center justify-between border-t pt-3">
                  <div className="font-bold tnum">
                    {item.price_small != null ? `S ${money(item.price_small)} · L ${money(item.price_large)}` : money(item.price)}
                  </div>
                  {role === "admin" && (
                    <div className="flex gap-2">
                      <Button size="sm" variant="outline" onClick={() => openEditItem(item)} disabled={!menuDbReady} className="gap-1.5">
                        <Pencil className="h-3.5 w-3.5" /> Edit
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => setDeleteTarget(item)} disabled={!menuDbReady} aria-label={`Delete ${item.name}`} className="text-destructive hover:text-destructive">
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-muted/30">
      <header className="sticky top-0 z-50 border-b border-border bg-background/95 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-[1500px] items-center gap-3 px-3 sm:px-6">
          <button onClick={() => navigate("/")} className="flex min-w-0 items-center gap-2.5 text-left" aria-label="Back to Cafe Jampot">
            <JampotMark size={30} />
            <span className="hidden sm:block">
              <span className="block font-display text-lg font-bold leading-none">Owner Console</span>
              <span className="mt-1 block text-[10px] uppercase tracking-[0.2em] text-muted-foreground">Café Jampot</span>
            </span>
          </button>
          <div role="group" aria-label="Section" className="mx-auto inline-flex rounded-xl bg-muted p-1 sm:mx-0 sm:ml-4">
            {([
              { id: "food" as const, label: "Food", icon: UtensilsCrossed, badge: pendingOrders.length + orders.filter((order) => order.payment_status === "paid_unverified").length, first: "live" as const },
              { id: "merch" as const, label: "Merch", icon: Shirt, badge: merch.toVerify, first: "merch" as const },
              { id: "general" as const, label: "General", icon: Settings, badge: 0, first: (role === "admin" ? "team" : "settings") as OwnerTab },
            ]).map((entry) => {
              const SectionIcon = entry.icon;
              const selected = section === entry.id;
              return (
                <button
                  key={entry.id}
                  type="button"
                  aria-pressed={selected}
                  aria-label={entry.label}
                  onClick={() => { if (!selected) switchTab(entry.first); }}
                  className={`flex min-h-9 items-center gap-1.5 rounded-lg px-2.5 text-sm font-semibold transition-colors sm:gap-2 sm:px-4 ${selected ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
                >
                  <SectionIcon className="h-4 w-4" /> <span className="hidden sm:inline">{entry.label}</span>
                  {entry.badge > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1 text-[10px] font-bold text-accent-foreground">{entry.badge}</span>}
                </button>
              );
            })}
          </div>
          <Badge variant="outline" className="ml-auto hidden gap-1.5 md:flex">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" /> {role === "admin" ? "Administrator" : "Staff"}
          </Badge>
          <Button variant="ghost" size="icon" onClick={() => { void merch.reload(); void loadAll(true); }} disabled={refreshing} aria-label="Refresh owner console">
            <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
          </Button>
          <Button variant="outline" size="sm" onClick={signOut} className="gap-1.5">
            <LogOut className="h-4 w-4" /><span className="hidden sm:inline">Sign out</span>
          </Button>
        </div>
      </header>

      <Tabs value={activeTab} onValueChange={(value) => switchTab(value as OwnerTab)}>
        <div className="sticky top-16 z-40 border-b border-border bg-background">
          <div className="category-scroll mx-auto max-w-[1500px] overflow-x-auto px-3 py-2 sm:px-6">
            <TabsList className="h-auto w-max gap-1 bg-transparent p-0">
              {visibleNav.map((item) => {
                const Icon = item.icon;
                const badge = item.id === "live" ? pendingOrders.length : item.id === "payments" ? orders.filter((order) => order.payment_status === "paid_unverified").length : item.id === "merchOrders" ? merch.toVerify : 0;
                return (
                  <TabsTrigger key={item.id} value={item.id} className="gap-2 rounded-full border border-transparent px-4 py-2 data-[state=active]:border-primary/20 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
                    <Icon className="h-4 w-4" /> {item.label}
                    {badge > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1 text-[10px] font-bold text-accent-foreground">{badge}</span>}
                  </TabsTrigger>
                );
              })}
            </TabsList>
          </div>
        </div>

        <main className="mx-auto max-w-[1500px] px-3 py-6 sm:px-6 sm:py-8">
          <div className="mb-6">
            <p className="text-xs font-bold uppercase tracking-[0.24em] text-primary">Owner operations</p>
            <h1 className="mt-1 font-display text-3xl font-bold tracking-tight sm:text-4xl">{titleForTab[activeTab].title}</h1>
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground sm:text-base">{titleForTab[activeTab].description}</p>
          </div>

          <TabsContent value="live" className="space-y-6">
            {liveOrders.length === 0 ? (
              <Card><CardContent className="grid min-h-48 place-items-center p-8 text-center"><div><ChefHat className="mx-auto h-9 w-9 text-muted-foreground" /><h2 className="mt-3 font-semibold">No active orders</h2><p className="mt-1 text-sm text-muted-foreground">New orders will appear here automatically.</p></div></CardContent></Card>
            ) : (
              <div className="grid gap-4 xl:grid-cols-2">
                {liveOrders.map((order) => {
                  const lines = parseOrderLines(order.items);
                  return (
                    <Card key={order.id} className="border-primary/20">
                      <CardHeader className="pb-3">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <CardTitle className="text-lg">#{foodCode(order.id)} · {order.customer_name}</CardTitle>
                            <CardDescription>{order.customer_mobile} · {order.order_mode.replace("_", " ")} {order.hostel_name ? `· ${order.hostel_name}` : ""}</CardDescription>
                          </div>
                          <div className="text-right"><Badge className={statusTone[order.status]}>{order.status}</Badge><p className="mt-2 font-bold">{money(order.total_amount)}</p></div>
                        </div>
                      </CardHeader>
                      <CardContent>
                        <div className="grid gap-3 sm:grid-cols-2">
                          {(["A", "B"] as Station[]).map((station) => {
                            const stationLines = lines.filter((line) => stationForCategory(line.category) === station);
                            return (
                              <div key={station} className="rounded-xl bg-muted/60 p-3">
                                <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-primary">{STATION_LABEL[station]}</p>
                                {stationLines.length ? stationLines.map((line) => <div key={line.id} className="flex justify-between gap-2 py-1 text-sm"><span>{line.name}{line.addons?.length ? <span className="block text-xs font-medium text-primary">{line.addons.map((name) => `+ ${name}`).join(", ")}</span> : null}</span><strong>×{line.quantity}</strong></div>) : <p className="text-xs text-muted-foreground">No items</p>}
                              </div>
                            );
                          })}
                        </div>
                        {order.customer_note && <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-sm text-amber-900">Note: {order.customer_note}</p>}
                        <div className="mt-4 flex flex-wrap gap-2">
                          {order.status === "pending" && <Button onClick={() => updateOrderStatus(order.id, "preparing")} disabled={updatingId === order.id}>Start preparing</Button>}
                          {order.status === "preparing" && <Button onClick={() => updateOrderStatus(order.id, "ready")} disabled={updatingId === order.id} className="gap-2"><Check className="h-4 w-4" /> Mark ready</Button>}
                          {order.status === "ready" && <Button onClick={() => updateOrderStatus(order.id, "completed")} disabled={updatingId === order.id}>Complete handover</Button>}
                          <Button variant="outline" onClick={() => switchTab("payments")}>Payment: {order.payment_status.replace("_", " ")}</Button>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
            {upcomingOrders.length > 0 && (
              <Card><CardHeader><CardTitle className="text-lg">Scheduled later</CardTitle><CardDescription>Released to the kitchen one hour before the selected time.</CardDescription></CardHeader><CardContent className="space-y-2">{upcomingOrders.map((order) => <div key={order.id} className="flex flex-col justify-between gap-1 rounded-xl border p-3 text-sm sm:flex-row"><span><strong>{order.customer_name}</strong> · {parseOrderLines(order.items).reduce((sum, line) => sum + line.quantity, 0)} items</span><span className="text-muted-foreground">{order.scheduled_for ? format(parseISO(order.scheduled_for), "dd MMM, HH:mm") : ""}</span></div>)}</CardContent></Card>
            )}
          </TabsContent>

          <TabsContent value="jampot">{renderMenuTab(false)}</TabsContent>
          <TabsContent value="bistro">{renderMenuTab(true)}</TabsContent>

          <TabsContent value="merch">
            {role && <SkuOverview skus={merch.skus} products={merch.products} role={role} toVerify={merch.toVerify} onChanged={merch.reload} />}
          </TabsContent>
          <TabsContent value="merchOrders">
            <MerchOrders orders={merch.orders} onChanged={merch.reload} />
          </TabsContent>

          <TabsContent value="stock" className="space-y-4">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
              <div className="relative w-full lg:max-w-sm">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                <Input
                  type="search"
                  value={stockSearch}
                  onChange={(event) => setStockSearch(event.target.value)}
                  placeholder="Search items or categories…"
                  aria-label="Search stock"
                  className="pl-9"
                />
              </div>
              <select
                value={stockCategory}
                onChange={(event) => setStockCategory(event.target.value)}
                aria-label="Filter by category"
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-base ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 md:text-sm lg:w-56"
              >
                <option value="all">All categories</option>
                <optgroup label="Jampot menu">
                  {stockCategories.filter((category) => !isBistroCategory(category.id)).map((category) => (
                    <option key={category.id} value={category.id}>{category.name}</option>
                  ))}
                </optgroup>
                <optgroup label="Bistro menu">
                  {stockCategories.filter((category) => isBistroCategory(category.id)).map((category) => (
                    <option key={category.id} value={category.id}>{category.name}</option>
                  ))}
                </optgroup>
              </select>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by availability">
                {([
                  { id: "all", label: "All", count: stockCounts.all },
                  { id: "available", label: "In stock", count: stockCounts.available },
                  { id: "out", label: "Out of stock", count: stockCounts.out },
                ] as const).map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    aria-pressed={stockStatus === option.id}
                    onClick={() => setStockStatus(option.id)}
                    className={`min-h-10 rounded-full border px-4 text-sm font-medium transition-colors ${
                      stockStatus === option.id ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:border-primary/40"
                    }`}
                  >
                    {option.label} <span className="tnum font-semibold">{option.count}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 text-sm text-muted-foreground" role="status" aria-live="polite">
              <span>
                Showing {filteredStockItems.length} of {menuItems.length} {menuItems.length === 1 ? "item" : "items"}
              </span>
              {stockFiltersActive && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setStockSearch("");
                    setStockCategory("all");
                    setStockStatus("all");
                  }}
                >
                  Clear filters
                </Button>
              )}
            </div>

            {filteredStockItems.length === 0 ? (
              <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">No items match these filters.</p>
            ) : (
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {filteredStockItems.map((item) => {
                  const available = stock[item.id] !== false;
                  return (
                    <Card key={item.id}><CardContent className="flex items-center justify-between gap-4 p-4"><div className="min-w-0"><p className={`truncate font-medium ${available ? "" : "line-through text-muted-foreground"}`}>{item.name}</p><p className="text-xs text-muted-foreground">{categories.find((category) => category.id === item.category)?.name}</p></div><Switch checked={available} onCheckedChange={(checked) => updateStock(item, checked)} disabled={updatingId === item.id || !menuDbReady} aria-label={`${available ? "Mark" : "Restore"} ${item.name} ${available ? "out of stock" : "in stock"}`} /></CardContent></Card>
                  );
                })}
              </div>
            )}

            {filteredStockAddons.length > 0 && (
              <section className="space-y-3 pt-2" aria-labelledby="stock-addons-heading">
                <h2 id="stock-addons-heading" className="font-display text-xl font-bold tracking-tight">
                  Add-ons <span className="text-sm font-normal text-muted-foreground tnum">({filteredStockAddons.length})</span>
                </h2>
                <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                  {filteredStockAddons.map(({ addon, parent }) => (
                    <Card key={addon.id}>
                      <CardContent className="flex items-center justify-between gap-4 p-4">
                        <div className="min-w-0">
                          <p className={`truncate font-medium ${addon.is_available ? "" : "line-through text-muted-foreground"}`}>{addon.name}</p>
                          <p className="truncate text-xs text-muted-foreground">on {parent.name} · {money(addon.price)}</p>
                        </div>
                        <Switch
                          checked={addon.is_available}
                          onCheckedChange={(checked) => setAddonAvailability(addon, checked)}
                          disabled={updatingId === addon.id}
                          aria-label={`${addon.is_available ? "Switch off" : "Switch on"} ${addon.name} for ${parent.name}`}
                        />
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </section>
            )}
          </TabsContent>

          <TabsContent value="payments" className="space-y-4">
            <div className="relative max-w-md"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input className="pl-9" placeholder="Search customer, mobile or UTR…" value={paymentSearch} onChange={(event) => setPaymentSearch(event.target.value)} /></div>
            <div className="space-y-3">
              {filteredPayments.map((order) => (
                <Card key={order.id}><CardContent className="p-4"><div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center"><div><div className="flex flex-wrap items-center gap-2"><strong>#{foodCode(order.id)}</strong><Badge className={statusTone[order.payment_status]}>{order.payment_status.replace("_", " ")}</Badge><Badge variant="outline">{order.payment_method}</Badge></div><p className="mt-1 text-sm">{order.customer_name} · {order.customer_mobile}</p><p className="mt-1 text-xs text-muted-foreground">{format(parseISO(order.created_at), "dd MMM yyyy, HH:mm")} · Ref: {order.payment_ref || "Not supplied"}</p></div><div className="flex flex-wrap items-center gap-2"><span className="mr-2 text-xl font-bold">{money(order.total_amount)}</span><Button size="sm" onClick={() => updatePaymentStatus(order.id, "paid")} disabled={updatingId === order.id}>Verified paid</Button><Button size="sm" variant="outline" onClick={() => updatePaymentStatus(order.id, "failed")} disabled={updatingId === order.id}>Failed</Button><Button size="sm" variant="outline" onClick={() => updatePaymentStatus(order.id, "refunded")} disabled={updatingId === order.id}>Refunded</Button></div></div></CardContent></Card>
              ))}
            </div>
          </TabsContent>

          <TabsContent value="analytics" className="space-y-6">
            <div className="grid max-w-lg grid-cols-2 gap-3"><div><Label>From</Label><Input type="date" value={analyticsFrom} onChange={(event) => setAnalyticsFrom(event.target.value)} /></div><div><Label>To</Label><Input type="date" value={analyticsTo} onChange={(event) => setAnalyticsTo(event.target.value)} /></div></div>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {[{ label: "Revenue", value: money(analytics.revenue), icon: IndianRupee }, { label: "Orders", value: analyticsOrders.length, icon: ShoppingBag }, { label: "Customers", value: analytics.customers, icon: Users }, { label: "Average order", value: money(analytics.average), icon: BarChart3 }].map((stat) => <Card key={stat.label}><CardContent className="flex items-center justify-between p-5"><div><p className="text-sm text-muted-foreground">{stat.label}</p><p className="mt-1 text-2xl font-bold">{stat.value}</p></div><stat.icon className="h-8 w-8 text-primary/25" /></CardContent></Card>)}
            </div>
            <Card><CardHeader><CardTitle>Top products</CardTitle></CardHeader><CardContent className="space-y-3">{analytics.products.map(([name, data], index) => <div key={name} className="flex items-center gap-3"><span className="grid h-7 w-7 place-items-center rounded-full bg-muted text-xs font-bold">{index + 1}</span><span className="min-w-0 flex-1 truncate">{name}</span><span className="text-sm text-muted-foreground">{data.quantity} sold</span><Badge variant="secondary">{money(data.revenue)}</Badge></div>)}</CardContent></Card>
          </TabsContent>

          {role === "admin" && (
            <TabsContent value="team" className="space-y-6">
              <Card><CardHeader><CardTitle>Pending access</CardTitle><CardDescription>Only approve people you recognise.</CardDescription></CardHeader><CardContent className="space-y-3">{pendingUsers.length === 0 ? <p className="text-sm text-muted-foreground">No pending accounts.</p> : pendingUsers.map((member) => <div key={member.user_id} className="flex flex-col justify-between gap-3 rounded-xl border p-3 sm:flex-row sm:items-center"><div><p className="font-medium">{member.email}</p><p className="text-xs text-muted-foreground">Requested {format(parseISO(member.created_at), "dd MMM yyyy")}</p></div><div className="flex gap-2"><Button size="sm" variant="outline" onClick={() => setUserRole(member.user_id, "staff")} disabled={updatingId === member.user_id}>Approve staff</Button><Button size="sm" onClick={() => setUserRole(member.user_id, "admin")} disabled={updatingId === member.user_id}>Approve admin</Button></div></div>)}</CardContent></Card>
              <Card><CardHeader><CardTitle>Active team</CardTitle></CardHeader><CardContent className="space-y-3">{teamUsers.filter((member) => member.role).map((member) => <div key={member.user_id} className="flex flex-col justify-between gap-3 rounded-xl border p-3 sm:flex-row sm:items-center"><div><p className="font-medium">{member.email}</p><Badge variant="secondary" className="mt-1">{member.role}</Badge></div><div className="flex gap-2"><Button size="sm" variant="outline" onClick={() => setUserRole(member.user_id, member.role === "staff" ? "admin" : "staff")} disabled={updatingId === member.user_id}>Make {member.role === "staff" ? "admin" : "staff"}</Button><Button size="sm" variant="destructive" onClick={() => setUserRole(member.user_id, null)} disabled={updatingId === member.user_id}>Remove</Button></div></div>)}</CardContent></Card>
            </TabsContent>
          )}

          <TabsContent value="settings" className="grid gap-4 lg:grid-cols-2">
            <Card><CardHeader><CardTitle className="flex items-center gap-2"><Store className="h-5 w-5" /> Ordering status</CardTitle><CardDescription>Changes are reflected on the customer menu in real time.</CardDescription></CardHeader><CardContent className="space-y-4"><div className="flex items-center justify-between rounded-xl border p-4"><div><p className="font-medium">Online ordering</p><p className="text-xs text-muted-foreground">Pickup and delivery checkout</p></div><Switch checked={delivery.is_open} onCheckedChange={(checked) => updateDelivery({ is_open: checked, dine_in_only: checked ? false : delivery.dine_in_only, admin_override: false })} disabled={updatingId === "delivery"} /></div><div className="flex items-center justify-between rounded-xl border p-4"><div><p className="font-medium">Dine-in only</p><p className="text-xs text-muted-foreground">Allow dine-in while online ordering is closed</p></div><Switch checked={delivery.dine_in_only} onCheckedChange={(checked) => updateDelivery({ is_open: checked ? false : delivery.is_open, dine_in_only: checked, admin_override: false })} disabled={updatingId === "delivery"} /></div></CardContent></Card>
            <Card><CardHeader><CardTitle className="flex items-center gap-2"><ShieldCheck className="h-5 w-5" /> Production readiness</CardTitle></CardHeader><CardContent className="space-y-3">{[{ label: "Database menu migrated", ok: menuDbReady }, { label: "UPI account configured", ok: IS_UPI_CONFIGURED }, { label: "Server-authoritative order RPC", ok: menuDbReady }, { label: "Owner role protection", ok: true }].map((check) => <div key={check.label} className="flex items-center justify-between rounded-xl border p-3"><span className="text-sm">{check.label}</span><Badge className={check.ok ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}>{check.ok ? "Ready" : "Action needed"}</Badge></div>)}{IS_UPI_CONFIGURED && <p className="text-xs text-muted-foreground">UPI payee: {CAFE_UPI_ID}</p>}</CardContent></Card>
          </TabsContent>
        </main>
      </Tabs>

      <AlertDialog open={deleteTarget !== null} onOpenChange={(open) => { if (!open && !saving) setDeleteTarget(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {deleteTarget?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              It disappears from the menu for good, along with its add-ons. Past orders are not affected. To hide it temporarily, set it to Archived instead.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={saving}>Keep item</AlertDialogCancel>
            <AlertDialogAction onClick={(event) => { event.preventDefault(); void deleteMenuItem(); }} disabled={saving} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              {saving ? "Deleting…" : "Delete item"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={editorOpen} onOpenChange={setEditorOpen}>
        <DialogContent className="max-h-[90vh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-3xl">
          <DialogHeader><DialogTitle>{draft.id ? "Edit menu item" : "Add menu item"}</DialogTitle><DialogDescription>Admin changes update the production menu immediately.</DialogDescription></DialogHeader>
          <div className="grid gap-4 py-2">
            <div><Label>Name</Label><Input value={draft.name} onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))} maxLength={120} /></div>
            <div><Label>Category</Label><select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={draft.category} onChange={(event) => setDraft((current) => ({ ...current, category: event.target.value }))}>{categories.filter((category) => category.id !== "all").map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></div>
            <div className="flex items-center justify-between rounded-xl border p-3"><Label>Small / Large variants</Label><Switch checked={draft.hasVariants} onCheckedChange={(checked) => setDraft((current) => ({ ...current, hasVariants: checked }))} /></div>
            {draft.hasVariants ? <div className="grid grid-cols-2 gap-3"><div><Label>Small price</Label><Input type="number" min="1" value={draft.priceSmall} onChange={(event) => setDraft((current) => ({ ...current, priceSmall: event.target.value }))} /></div><div><Label>Large price</Label><Input type="number" min="1" value={draft.priceLarge} onChange={(event) => setDraft((current) => ({ ...current, priceLarge: event.target.value }))} /></div></div> : <div><Label>Price</Label><Input type="number" min="1" value={draft.price} onChange={(event) => setDraft((current) => ({ ...current, price: event.target.value }))} /></div>}
            <div className="grid grid-cols-2 gap-3"><div className="flex items-center justify-between rounded-xl border p-3"><Label>Vegetarian</Label><Switch checked={draft.isVeg} onCheckedChange={(checked) => setDraft((current) => ({ ...current, isVeg: checked }))} /></div><div className="flex items-center justify-between rounded-xl border p-3"><Label>Active</Label><Switch checked={draft.isAvailable} onCheckedChange={(checked) => setDraft((current) => ({ ...current, isAvailable: checked }))} /></div></div>
            <AddonsEditor
              drafts={addonDrafts}
              onChange={setAddonDrafts}
              removed={removedAddons}
              onRemove={(addon) => setRemovedAddons((current) => [...current, addon])}
              onUndoRemove={(addon) => {
                setRemovedAddons((current) => current.filter((item) => item.key !== addon.key));
                setAddonDrafts((current) => [...current, addon]);
              }}
              copySources={menuItems
                .filter((item) => item.id !== draft.id && (addonsByItem.get(item.id)?.length ?? 0) > 0)
                .map((item) => ({ id: item.id, name: item.name, count: addonsByItem.get(item.id)?.length ?? 0 }))}
              onCopyFrom={(sourceId) => {
                const copies = copyDrafts(addonsByItem.get(sourceId) ?? []);
                // Skip names this item already has, so a copy never creates duplicates.
                setAddonDrafts((current) => {
                  const have = new Set(current.map((addon) => addon.name.trim().toLowerCase()));
                  return [...current, ...copies.filter((addon) => !have.has(addon.name.trim().toLowerCase()))].slice(0, 10);
                });
              }}
            />
            <Button onClick={saveMenuItem} disabled={saving}>{saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Check className="mr-2 h-4 w-4" />}{draft.id ? "Save changes" : "Add item"}</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default OwnerConsole;
