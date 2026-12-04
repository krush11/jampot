import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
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
  ListOrdered,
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
  fallbackCategories,
  type MenuCategory,
  type Diet,
} from "@/data/menuData";
import { STATION_LABEL, isReleasedToKitchen, type Station } from "@/lib/kitchen";
import { categoriesForMenu, categoryFromRow, menuOfCategory, resolveCategoryId, sortCategories, stationFor } from "@/lib/menuCategories";
import CategoriesDialog from "@/pages/owner/CategoriesDialog";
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
import VariantsEditor from "@/pages/owner/VariantsEditor";
import { summariseVariants } from "@/lib/variants";
import { validateVariantDrafts, variantDraftFromRow, variantDraftsToRows, type VariantDraft, type VariantRow } from "@/lib/variantsAdmin";
import { copyDrafts, draftFromRow, draftsToRows, validateAddonDrafts, type AddonDraft, type AddonRow } from "@/lib/addonsAdmin";
import { useMerchData } from "@/pages/owner/merch/useMerchData";
import { foodCode } from "@/lib/orderCode";
import { itemDiets, toDiet } from "@/lib/diet";
import VegMark from "@/components/VegMark";

type OwnerRole = "admin" | "staff";
type OwnerTab = "live" | "jampot" | "bistro" | "merch" | "merchOrders" | "payments" | "analytics" | "team" | "settings";
type OrderStatus = "pending" | "preparing" | "ready" | "completed" | "cancelled";
type PaymentStatus = "unpaid" | "paid_unverified" | "paid" | "failed" | "refunded";

interface OwnerMenuItem {
  id: string;
  name: string;
  price: number;
  /** Null (or an unknown id) means the item is listed under Others. */
  category: string | null;
  is_veg: boolean;
  diet: string;
  is_recommended: boolean;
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
  diet: Diet;
  recommended: boolean;
  isAvailable: boolean;
}

const emptyDraft: MenuDraft = {
  name: "",
  category: "",
  price: "",
  diet: "veg",
  recommended: false,
  isAvailable: true,
};

type OwnerSection = "food" | "merch" | "general";

const navItems: Array<{ id: OwnerTab; label: string; icon: React.ElementType; section: OwnerSection; adminOnly?: boolean }> = [
  { id: "live", label: "Live Orders", icon: BellRing, section: "food" },
  { id: "jampot", label: "Jampot Menu", icon: UtensilsCrossed, section: "food" },
  { id: "bistro", label: "Bistro Menu", icon: Coffee, section: "food" },
  { id: "payments", label: "Payments", icon: CreditCard, section: "food" },
  { id: "analytics", label: "Analytics", icon: BarChart3, section: "food" },
  { id: "merch", label: "Products", icon: Shirt, section: "merch" },
  { id: "merchOrders", label: "Orders", icon: ShoppingBag, section: "merch" },
  { id: "team", label: "Team", icon: Users, section: "general", adminOnly: true },
  { id: "settings", label: "Settings", icon: Settings, section: "general" },
];

const sectionOf = (tab: OwnerTab): OwnerSection => navItems.find((item) => item.id === tab)?.section ?? "food";

/** Each tab's address inside its section: /owner/<section>/<slug>. */
const tabSlug: Record<OwnerTab, string> = {
  live: "live",
  jampot: "jampot-menu",
  bistro: "bistro-menu",
  payments: "payments",
  analytics: "analytics",
  merch: "products",
  merchOrders: "orders",
  team: "team",
  settings: "settings",
};

const isSection = (value: string | undefined): value is OwnerSection => value === "food" || value === "merch" || value === "general";

const ownerPath = (tab: OwnerTab) => `/owner/${sectionOf(tab)}/${tabSlug[tab]}`;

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


const money = (amount: number | string | null | undefined) => `₹${Number(amount || 0).toFixed(0)}`;

const OwnerConsole: React.FC = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [user, setUser] = useState<User | null>(null);
  // The URL decides what is shown: /owner/food/live, /owner/merch/orders, /owner/general/team ...
  const params = useParams<{ section?: string; tab?: string }>();
  const [role, setRole] = useState<OwnerRole | null>(null);

  const requestedSection: OwnerSection = isSection(params.section) ? params.section : "food";
  const firstTabOf = (target: OwnerSection): OwnerTab =>
    target === "merch" ? "merch" : target === "general" ? (role === "admin" ? "team" : "settings") : "live";
  const requestedTab = navItems.find((item) => item.section === requestedSection && tabSlug[item.id] === params.tab)?.id;
  // Staff cannot open the admin-only Team tab.
  const activeTab: OwnerTab =
    requestedTab && !(requestedTab === "team" && role !== "admin") ? requestedTab : firstTabOf(requestedSection);
  const section = sectionOf(activeTab);
  const switchTab = (tab: OwnerTab) => navigate(ownerPath(tab));

  // Tidy the address (e.g. /owner or /owner/merch) to the tab actually shown, once the role is known.
  useEffect(() => {
    if (!role) return;
    if (params.section !== section || params.tab !== tabSlug[activeTab]) navigate(ownerPath(activeTab), { replace: true });
  }, [activeTab, navigate, params.section, params.tab, role, section]);
  const [authLoading, setAuthLoading] = useState(true);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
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
  const [variants, setVariants] = useState<VariantRow[]>([]);
  const [menuCategoryList, setMenuCategoryList] = useState<MenuCategory[]>(fallbackCategories);
  const [categoriesOpen, setCategoriesOpen] = useState<"jampot" | "bistro" | null>(null);
  const [variantDrafts, setVariantDrafts] = useState<VariantDraft[]>([]);
  const [removedVariants, setRemovedVariants] = useState<VariantDraft[]>([]);
  const [menuCategory, setMenuCategory] = useState("all");
  const [menuStatus, setMenuStatus] = useState<"all" | "available" | "out">("all");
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
    setMenuDbReady(true);
    setMenuItems(rows);
  }, []);

  const loadAddons = useCallback(async () => {
    const { data, error } = await supabase.from("menu_item_addons").select("*").order("sort_order").order("name");
    if (error) throw error;
    setAddons((data || []).map((row) => ({ ...row, price: Number(row.price) })));
  }, []);

  const loadCategories = useCallback(async () => {
    const { data, error } = await supabase.from("menu_categories").select("id, name, icon, menu, station, sort_order");
    if (error) throw error;
    if (data && data.length > 0) setMenuCategoryList(data.map(categoryFromRow));
  }, []);

  const loadVariants = useCallback(async () => {
    const { data, error } = await supabase.from("menu_item_variants").select("*").order("sort_order").order("name");
    if (error) throw error;
    setVariants((data || []).map((row) => ({ ...row, price: Number(row.price) })));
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
      await Promise.all([loadOrders(), loadMenu(), loadCategories(), loadAddons(), loadVariants(), loadStock(), loadDelivery(), ...(role === "admin" ? [loadTeam()] : [])]);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not load owner data";
      toast({ title: "Owner console unavailable", description: message, variant: "destructive" });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [loadAddons, loadCategories, loadDelivery, loadMenu, loadOrders, loadStock, loadTeam, loadVariants, role, toast]);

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

  const variantsByItem = useMemo(() => {
    const map = new Map<string, VariantRow[]>();
    variants.forEach((variant) => map.set(variant.menu_item_id, [...(map.get(variant.menu_item_id) ?? []), variant]));
    return map;
  }, [variants]);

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
    setDraft({ ...emptyDraft, category: sortCategories(menuCategoryList.filter((category) => category.menu === (bistro ? "bistro" : "jampot")))[0]?.id ?? "" });
    setAddonDrafts([]);
    setRemovedAddons([]);
    setVariantDrafts([]);
    setRemovedVariants([]);
    setEditorOpen(true);
  };

  const openEditItem = (item: OwnerMenuItem) => {
    setDraft({
      id: item.id,
      name: item.name,
      category: item.category && menuCategoryList.some((category) => category.id === item.category) ? item.category : "",
      price: item.price ? String(item.price) : "",
      diet: toDiet(item.diet, item.is_veg),
      recommended: item.is_recommended,
      isAvailable: item.is_available,
    });
    setAddonDrafts((addonsByItem.get(item.id) ?? []).map(draftFromRow));
    setRemovedAddons([]);
    setVariantDrafts((variantsByItem.get(item.id) ?? []).map(variantDraftFromRow));
    setRemovedVariants([]);
    setEditorOpen(true);
  };

  const saveMenuItem = async () => {
    if (role !== "admin" || !menuDbReady) return;
    if (draft.name.trim().length < 2) {
      toast({ title: "Missing menu details", variant: "destructive" });
      return;
    }
    const price = Number(draft.price || 0);
    const hasVariants = variantDrafts.length > 0;
    if (!hasVariants && price <= 0) {
      toast({ title: "Enter valid prices", variant: "destructive" });
      return;
    }
    const variantProblem = validateVariantDrafts(variantDrafts);
    if (variantProblem) {
      toast({ title: "Check the variants", description: variantProblem, variant: "destructive" });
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
      // No category means the item is listed under Others.
      category: draft.category || null,
      // With variants the chosen variant sets the price, so the item's own price is unused.
      price: hasVariants ? 0 : price,
      is_veg: draft.diet === "veg",
      diet: draft.diet,
      is_recommended: draft.recommended,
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

    // Variants are saved with the item the same way: removed ones deleted, the rest upserted in list order.
    if (!saveError && itemId) {
      const removedIds = removedVariants.flatMap((variant) => (variant.id ? [variant.id] : []));
      if (removedIds.length) {
        saveError = (await supabase.from("menu_item_variants").delete().in("id", removedIds)).error;
      }
      if (!saveError && variantDrafts.length) {
        saveError = (await supabase.from("menu_item_variants").upsert(variantDraftsToRows(variantDrafts, itemId), { onConflict: "id" })).error;
      }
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
      await Promise.all([loadMenu(), loadAddons(), loadVariants()]);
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
      await Promise.all([loadMenu(), loadAddons(), loadVariants()]);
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
    const query = menuSearch.trim().toLowerCase();
    const menu = bistro ? "bistro" : "jampot";
    const categoryOf = (item: OwnerMenuItem) => resolveCategoryId(item.category, menuCategoryList);
    const inMenu = menuItems.filter((item) => menuOfCategory(categoryOf(item), menuCategoryList) === menu);
    // The menu's categories in order, Others last (only when something is in it).
    const menuCategories = categoriesForMenu(menuCategoryList, menu, inMenu.map(categoryOf));
    const position = new Map(menuCategories.map((category, index) => [category.id, index]));
    const categoryName = (item: OwnerMenuItem) => menuCategories.find((category) => category.id === categoryOf(item))?.name ?? "Others";
    const marksOf = (item: OwnerMenuItem) =>
      itemDiets({
        isVeg: item.is_veg,
        diet: toDiet(item.diet, item.is_veg),
        variants: (variantsByItem.get(item.id) ?? []).map((row) => ({ ...row, diet: row.diet ? toDiet(row.diet, true) : undefined })),
      });
    const isInStock = (item: OwnerMenuItem) => stock[item.id] !== false;
    const outCount = inMenu.filter((item) => !isInStock(item)).length;
    const filtered = inMenu.filter((item) => {
      if (menuStatus === "available" && !isInStock(item)) return false;
      if (menuStatus === "out" && isInStock(item)) return false;
      if (menuCategory !== "all" && categoryOf(item) !== menuCategory) return false;
      if (!query) return true;
      return item.name.toLowerCase().includes(query) || categoryName(item).toLowerCase().includes(query);
    }).sort((a, b) => (position.get(categoryOf(a)) ?? 0) - (position.get(categoryOf(b)) ?? 0) || a.name.localeCompare(b.name));
    const filtersActive = query !== "" || menuCategory !== "all" || menuStatus !== "all";

    return (
      <div className="space-y-5">
        {!menuDbReady && (
          <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
            <strong>Database menu migration pending.</strong> The approved menu is shown for review, but editing is locked until production migrations are applied.
          </div>
        )}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative w-full lg:max-w-sm">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input
              type="search"
              value={menuSearch}
              onChange={(event) => setMenuSearch(event.target.value)}
              placeholder="Search items or categories…"
              aria-label="Search this menu"
              className="pl-9"
            />
          </div>
          <select
            value={menuCategory}
            onChange={(event) => setMenuCategory(event.target.value)}
            aria-label="Filter by category"
            className="h-10 w-full rounded-md border border-input bg-background px-3 text-base ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 md:text-sm lg:w-56"
          >
            <option value="all">All categories</option>
            {menuCategories.map((category) => (
              <option key={category.id} value={category.id}>{category.name}</option>
            ))}
          </select>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by availability">
            {([
              { id: "all", label: "All", count: inMenu.length },
              { id: "available", label: "In stock", count: inMenu.length - outCount },
              { id: "out", label: "Out of stock", count: outCount },
            ] as const).map((option) => (
              <button
                key={option.id}
                type="button"
                aria-pressed={menuStatus === option.id}
                onClick={() => setMenuStatus(option.id)}
                className={`min-h-10 rounded-full border px-4 text-sm font-medium transition-colors ${
                  menuStatus === option.id ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:border-primary/40"
                }`}
              >
                {option.label} <span className="tnum font-semibold">{option.count}</span>
              </button>
            ))}
          </div>
          {role === "admin" && (
            <div className="flex gap-2 lg:ml-auto">
              <Button variant="outline" onClick={() => setCategoriesOpen(menu)} disabled={!menuDbReady} className="gap-2">
                <ListOrdered className="h-4 w-4" /> Manage categories
              </Button>
              <Button onClick={() => openNewItem(bistro)} disabled={!menuDbReady} className="gap-2">
                <Plus className="h-4 w-4" /> Add item
              </Button>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 text-sm text-muted-foreground" role="status" aria-live="polite">
          <span>Showing {filtered.length} of {inMenu.length} {inMenu.length === 1 ? "item" : "items"}</span>
          {filtersActive && (
            <Button variant="ghost" size="sm" onClick={() => { setMenuSearch(""); setMenuCategory("all"); setMenuStatus("all"); }}>
              Clear filters
            </Button>
          )}
        </div>

        {filtered.length === 0 ? (
          <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">No items match these filters.</p>
        ) : (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {filtered.map((item) => {
              const available = isInStock(item);
              const itemAddons = addonsByItem.get(item.id) ?? [];
              return (
                <Card key={item.id} className="overflow-hidden">
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          {marksOf(item).map((diet) => <VegMark key={diet} diet={diet} size={13} />)}
                          <h3 className={`truncate font-semibold ${available ? "" : "text-muted-foreground line-through"}`}>{item.name}</h3>
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {categoryName(item)}
                          {item.is_recommended ? " · Certified banger" : ""}
                          {itemAddons.length ? ` · ${itemAddons.length} ${itemAddons.length === 1 ? "add-on" : "add-ons"}` : ""}
                        </p>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1">
                        <Badge variant={item.is_available ? "default" : "secondary"}>{item.is_available ? "Active" : "Archived"}</Badge>
                        {!available && <Badge variant="outline" className="border-red-200 text-red-700">Out of stock</Badge>}
                      </div>
                    </div>

                    <div className="mt-4 flex items-center justify-between gap-3 border-t pt-3">
                      <div className="font-bold tnum">
                        {(variantsByItem.get(item.id)?.length ?? 0) > 0 ? summariseVariants(variantsByItem.get(item.id) ?? []) : money(item.price)}
                      </div>
                      <label className="flex items-center gap-2 text-sm font-medium">
                        In stock
                        <Switch
                          checked={available}
                          onCheckedChange={(checked) => updateStock(item, checked)}
                          disabled={updatingId === item.id || !menuDbReady}
                          aria-label={`${item.name} in stock`}
                        />
                      </label>
                    </div>

                    {role === "admin" && (
                      <div className="mt-3 flex gap-2">
                        <Button size="sm" variant="outline" onClick={() => openEditItem(item)} disabled={!menuDbReady} className="flex-1 gap-1.5">
                          <Pencil className="h-3.5 w-3.5" /> Edit
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => setDeleteTarget(item)} disabled={!menuDbReady} className="flex-1 gap-1.5 text-destructive hover:text-destructive">
                          <Trash2 className="h-3.5 w-3.5" /> Delete
                        </Button>
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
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
                            const stationLines = lines.filter((line) => stationFor(line.category, menuCategoryList) === station);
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

      <CategoriesDialog
        open={categoriesOpen !== null}
        onOpenChange={(open) => { if (!open) setCategoriesOpen(null); }}
        menu={categoriesOpen ?? "jampot"}
        categories={menuCategoryList}
        itemCounts={menuItems.reduce((counts, item) => {
          const id = resolveCategoryId(item.category, menuCategoryList);
          return counts.set(id, (counts.get(id) ?? 0) + 1);
        }, new Map<string, number>())}
        onSaved={() => Promise.all([loadCategories(), loadMenu()]).then(() => undefined)}
      />

      <Dialog open={editorOpen} onOpenChange={setEditorOpen}>
        <DialogContent className="max-h-[90vh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-3xl">
          <DialogHeader><DialogTitle>{draft.id ? "Edit menu item" : "Add menu item"}</DialogTitle><DialogDescription>Admin changes update the production menu immediately.</DialogDescription></DialogHeader>
          <div className="grid gap-4 py-2">
            <div><Label>Name</Label><Input value={draft.name} onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))} maxLength={120} /></div>
            <div>
              <Label htmlFor="item-category">Category</Label>
              <select id="item-category" className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={draft.category} onChange={(event) => setDraft((current) => ({ ...current, category: event.target.value }))}>
                {(["jampot", "bistro"] as const).map((menu) => (
                  <optgroup key={menu} label={menu === "bistro" ? "Bistro menu" : "Jampot menu"}>
                    {sortCategories(menuCategoryList.filter((category) => category.menu === menu)).map((category) => (
                      <option key={category.id} value={category.id}>{category.icon} {category.name}</option>
                    ))}
                  </optgroup>
                ))}
                <option value="">No category (shown under Others)</option>
              </select>
            </div>
            {variantDrafts.length === 0 && <div><Label>Price</Label><Input type="number" min="1" value={draft.price} onChange={(event) => setDraft((current) => ({ ...current, price: event.target.value }))} /></div>}
            <div className="grid grid-cols-2 gap-3"><div className="flex items-center justify-between rounded-xl border p-3"><Label htmlFor="item-diet">Mark</Label><select id="item-diet" value={draft.diet} onChange={(event) => setDraft((current) => ({ ...current, diet: event.target.value as Diet }))} className="h-9 rounded-md border border-input bg-background px-2 text-sm"><option value="veg">Veg</option><option value="egg">Egg</option><option value="nonveg">Non-veg</option></select></div><div className="flex items-center justify-between rounded-xl border p-3"><Label>Active</Label><Switch checked={draft.isAvailable} onCheckedChange={(checked) => setDraft((current) => ({ ...current, isAvailable: checked }))} /></div></div>
            <div className="flex items-center justify-between rounded-xl border p-3"><Label htmlFor="item-recommended">Certified banger (highly recommended)</Label><Switch id="item-recommended" checked={draft.recommended} onCheckedChange={(checked) => setDraft((current) => ({ ...current, recommended: checked }))} /></div>
            <VariantsEditor
              drafts={variantDrafts}
              onChange={setVariantDrafts}
              onRemove={(variant) => setRemovedVariants((current) => [...current, variant])}
            />
            <AddonsEditor
              drafts={addonDrafts}
              onChange={setAddonDrafts}
              onRemove={(addon) => setRemovedAddons((current) => [...current, addon])}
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
