import React, { useState, useMemo, useEffect, useCallback } from "react";
import { CartProvider, useCart } from "@/context/CartContext";
import Header from "@/components/Header";
import Hero from "@/components/Hero";
import ChefsPicks from "@/components/ChefsPicks";
import CategoryGrid from "@/components/CategoryGrid";
import AboutStory from "@/components/AboutStory";
import CategoryFilter from "@/components/CategoryFilter";
import MenuExperienceToggle from "@/components/MenuExperienceToggle";
import jampotLogo from '@/assets/jampot-logo.png';
import MenuSection from "@/components/MenuSection";
import SearchBar from "@/components/SearchBar";
import type { VegFilterType } from "@/components/VegFilter";
import FloatingCart from "@/components/FloatingCart";
import CartSheet from "@/components/CartSheet";
import Footer from "@/components/Footer";
import {
  fallbackCategories,
  menuItems,
  MenuCategory,
  MenuItem,
  MenuAddon,
  MenuVariant,
  MenuExperience,
} from "@/data/menuData";

import { filterByDiet, toDiet } from "@/lib/diet";
import { fuzzyMatch } from "@/lib/fuzzySearch";
import { categoriesForMenu, categoryFromRow, menuOfCategory, resolveCategoryId, stationFor } from "@/lib/menuCategories";
import { isWithinDeliveryWindow } from "@/lib/deliveryWindow";
import { supabase } from "@/integrations/supabase/client";

const IndexContent: React.FC = () => {
  const { totalItems: cartCount } = useCart();
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [vegFilter, setVegFilter] = useState<VegFilterType>("all");
  const [menuExperience, setMenuExperience] = useState<MenuExperience>("jampot");
  const [stockStatus, setStockStatus] = useState<{ [key: string]: boolean }>({});

  // Delivery state
  const [dbDeliveryOpen, setDbDeliveryOpen] = useState<boolean | null>(null);
  const [adminOverride, setAdminOverride] = useState(false);
  const [dineInOnly, setDineInOnly] = useState(false);
  const [clock, setClock] = useState(() => new Date());
  const [isDeliveryLoading, setIsDeliveryLoading] = useState(true);
  const [dbMenuItems, setDbMenuItems] = useState<MenuItem[]>([]);
  const [isMenuLoading, setIsMenuLoading] = useState(true);
  const [menuCategories, setMenuCategories] = useState<MenuCategory[]>(fallbackCategories);

  /* ---------------- Fetch delivery flag ---------------- */
  useEffect(() => {
    const fetchDeliveryStatus = async () => {
      try {
        const { data, error } = await supabase
          .from("delivery_settings")
          .select("is_open, admin_override, dine_in_only")
          .limit(1)
          .maybeSingle();

        if (error) {
          console.error("Failed to fetch delivery status:", error);
          setDbDeliveryOpen(false);
          setAdminOverride(false);
          setDineInOnly(false);
        } else {
          setDbDeliveryOpen(data?.is_open ?? false);
          setAdminOverride(data?.admin_override ?? false);
          setDineInOnly(data?.dine_in_only ?? false);
        }
      } finally {
        setIsDeliveryLoading(false);
      }
    };

    fetchDeliveryStatus();

    const channel = supabase
      .channel("delivery-status")
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "delivery_settings" },
        (payload) => {
          const newData = payload.new as {
            is_open: boolean;
            admin_override: boolean;
            dine_in_only: boolean;
          };
          setDbDeliveryOpen(newData?.is_open ?? false);
          setAdminOverride(newData?.admin_override ?? false);
          setDineInOnly(newData?.dine_in_only ?? false);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  /* ---------------- Honour /#menu links arriving from other pages ---------------- */
  useEffect(() => {
    // Wait for both fetches: Chef's Picks and the category grid mount after the
    // menu loads and would otherwise push #menu down after we've scrolled.
    if (isDeliveryLoading || isMenuLoading || window.location.hash !== "#menu") return;
    document.getElementById("menu")?.scrollIntoView();
  }, [isDeliveryLoading, isMenuLoading]);

  /* ---------------- Keep time-based opening status current ---------------- */
  useEffect(() => {
    const timer = window.setInterval(() => setClock(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const isDeliveryOpen = useMemo(() => {
    if (dbDeliveryOpen === null) return false;
    const params = new URLSearchParams(window.location.search);
    // Dev-only: ?closed previews the closed state, which DEV otherwise bypasses.
    if (import.meta.env.DEV && params.has("closed")) return false;
    const bypassCheck = import.meta.env.DEV || params.has("delivery");
    return bypassCheck || (dbDeliveryOpen && (adminOverride || isWithinDeliveryWindow(clock)));
  }, [adminOverride, clock, dbDeliveryOpen]);

  useEffect(() => {
    const fetchMenu = async () => {
      try {
        const [{ data, error }, addonResult, variantResult, categoryResult] = await Promise.all([
          // Ids of the printed menu run in its order; items added later come after it.
          supabase.from("menu_items").select("*").eq("is_available", true).order("id"),
          supabase
            .from("menu_item_addons")
            .select("id, menu_item_id, name, price, is_veg")
            .order("sort_order")
            .order("name"),
          supabase
            .from("menu_item_variants")
            .select("id, menu_item_id, name, price, diet")
            .order("sort_order")
            .order("name"),
          supabase.from("menu_categories").select("id, name, icon, menu, station, sort_order"),
        ]);

        if (error) throw error;

        // Add-ons are optional extras: if they fail to load, the menu still works without them.
        if (addonResult.error) console.error("Error fetching add-ons:", addonResult.error);
        const addonsByItem = new Map<string, MenuAddon[]>();
        (addonResult.data ?? []).forEach((addon) => {
          const list = addonsByItem.get(addon.menu_item_id) ?? [];
          list.push({ id: addon.id, name: addon.name, price: Number(addon.price), isVeg: addon.is_veg });
          addonsByItem.set(addon.menu_item_id, list);
        });

        // Variants decide an item's price, so unlike add-ons a failed load is an error.
        if (variantResult.error) throw variantResult.error;
        const variantsByItem = new Map<string, MenuVariant[]>();
        (variantResult.data ?? []).forEach((variant) => {
          const list = variantsByItem.get(variant.menu_item_id) ?? [];
          list.push({ id: variant.id, name: variant.name, price: Number(variant.price), diet: variant.diet ? toDiet(variant.diet, true) : undefined });
          variantsByItem.set(variant.menu_item_id, list);
        });

        // Categories fall back to the built-in list if they fail to load.
        if (categoryResult.error) console.error("Error fetching categories:", categoryResult.error);
        const loadedCategories =
          categoryResult.data && categoryResult.data.length > 0 ? categoryResult.data.map(categoryFromRow) : fallbackCategories;
        setMenuCategories(loadedCategories);

        // Map database naming to the local menu shape. The checked-in item only adds
        // what the database doesn't hold (the coffee descriptions).
        const mappedItems: MenuItem[] = (data || []).map(item => ({
          description: menuItems.find((localItem) => localItem.id === item.id)?.description,
          id: item.id,
          name: item.name,
          price: item.price,
          // Unknown or missing categories are listed under Others.
          category: resolveCategoryId(item.category, loadedCategories),
          station: stationFor(item.category, loadedCategories),
          isVeg: item.is_veg,
          diet: toDiet(item.diet, item.is_veg),
          recommended: item.is_recommended,
          // No price of its own and no options: sold at the printed price, at the counter.
          ...(Number(item.price) <= 0 && !variantsByItem.has(item.id) ? { priceLabel: "MRP", orderable: false } : {}),
          variants: variantsByItem.get(item.id),
          addons: addonsByItem.get(item.id),
        }));

        setDbMenuItems(
          mappedItems.length > 0
            ? mappedItems
            : menuItems.map((item) => ({ ...item, station: stationFor(item.category, fallbackCategories) })),
        );
      } catch (err) {
        console.error("Error fetching menu:", err);
        setDbMenuItems(menuItems);
      } finally {
        setIsMenuLoading(false);
      }
    };

    fetchMenu();
  }, []);

  /* ---------------- Fetch stock status ---------------- */
  useEffect(() => {
    const fetchStockStatus = async () => {
      const { data } = await supabase
        .from("stock_status")
        .select("item_id, is_available");

      if (data) {
        const status: { [key: string]: boolean } = {};
        data.forEach((item: { item_id: string; is_available: boolean }) => {
          status[item.item_id] = item.is_available;
        });
        setStockStatus(status);
      }
    };

    fetchStockStatus();

    const channel = supabase
      .channel("stock-status")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "stock_status" },
        (payload) => {
          if (
            payload.eventType === "INSERT" ||
            payload.eventType === "UPDATE"
          ) {
            const newData = payload.new as {
              item_id: string;
              is_available: boolean;
            };
            setStockStatus((prev) => ({
              ...prev,
              [newData.item_id]: newData.is_available,
            }));
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  /* ---------------- Menu filtering logic ---------------- */
  const availableItems = useMemo(() => {
    return dbMenuItems.filter((item) => stockStatus[item.id] !== false);
  }, [dbMenuItems, stockStatus]);

  const experienceItems = useMemo(
    () => availableItems.filter((item) => menuOfCategory(item.category, menuCategories) === menuExperience),
    [availableItems, menuCategories, menuExperience],
  );

  // "All Items" first, then the menu's categories in the owner's order, Others last.
  const experienceCategories = useMemo<MenuCategory[]>(
    () => [
      { id: "all", name: "All Items", icon: "📋", menu: menuExperience },
      ...categoriesForMenu(menuCategories, menuExperience, experienceItems.map((item) => item.category)),
    ],
    [experienceItems, menuCategories, menuExperience],
  );

  const categoryById = useMemo(
    () => new Map(experienceCategories.map((category) => [category.id, category])),
    [experienceCategories],
  );

  // A few crowd-pleasers for the "Chef's picks" row.
  const featuredItems = useMemo(() => {
    // The printed menu's recommended dishes, one per category; the Bistro has none, so it uses favourites below.
    const recommended: MenuItem[] = [];
    for (const item of experienceItems) {
      if (item.recommended && !recommended.some((other) => other.category === item.category)) recommended.push(item);
      if (recommended.length === 4) return recommended;
    }
    const prefs = ["affogato", "brownie with ice cream", "momo", "pasta", "maggi", "fries", "burger", "sandwich"];
    const picked: MenuItem[] = [...recommended];
    for (const kw of prefs) {
      const m = experienceItems.find((i) => i.name.toLowerCase().includes(kw) && !picked.includes(i));
      if (m) picked.push(m);
      if (picked.length >= 4) break;
    }
    for (const i of experienceItems) {
      if (picked.length >= 4) break;
      if (!picked.includes(i)) picked.push(i);
    }
    return picked.slice(0, 4);
  }, [experienceItems]);

  // Category cards with live counts for "Everything we make".
  const categoryCards = useMemo(
    () =>
      experienceCategories
        .filter((c) => c.id !== "all")
        .map((c) => ({ id: c.id, name: c.name, count: experienceItems.filter((i) => i.category === c.id).length }))
        .filter((c) => c.count > 0),
    [experienceCategories, experienceItems],
  );

  const handleExperienceChange = (experience: MenuExperience) => {
    setMenuExperience(experience);
    setSelectedCategory("all");
    setSearchQuery("");
    setVegFilter("all");
  };

  const handleCategoryJump = (id: string) => {
    setSelectedCategory(id);
    setTimeout(() => document.getElementById("menu")?.scrollIntoView({ behavior: "smooth" }), 50);
  };

  const applyVegFilter = useCallback((items: MenuItem[]) => filterByDiet(items, vegFilter), [vegFilter]);

  const cachedCategoryItems = useMemo(() => {
    const cache: { [key: string]: MenuItem[] } = {};
    experienceCategories.forEach((category) => {
      if (category.id !== "all") {
        const categoryItems = experienceItems.filter(
          (item) => item.category === category.id
        );
        cache[category.id] = applyVegFilter(categoryItems);
      }
    });
    return cache;
  }, [applyVegFilter, experienceCategories, experienceItems]);

  const filteredItems = useMemo(() => {
    const query = searchQuery.toLowerCase().trim();
    let items =
      selectedCategory === "all"
        ? experienceItems
        : experienceItems.filter((item) => item.category === selectedCategory);

    if (query) {
      items = items.filter((item) => fuzzyMatch(item.name, query));
    }

    return applyVegFilter(items);
  }, [applyVegFilter, searchQuery, selectedCategory, experienceItems]);

  const allCategoryItems = useMemo(() => {
    if (!searchQuery.trim()) return null;

    const grouped: { [key: string]: MenuItem[] } = {};
    const query = searchQuery.toLowerCase().trim();

    // Insert keys in menu order so search results follow the category order, Others last.
    experienceCategories.forEach((category) => {
      if (category.id !== "all") grouped[category.id] = [];
    });

    experienceItems.forEach((item) => {
      if (fuzzyMatch(item.name, query)) {
        if (!grouped[item.category]) {
          grouped[item.category] = [];
        }
        grouped[item.category].push(item);
      }
    });

    Object.keys(grouped).forEach((category) => {
      grouped[category] = applyVegFilter(grouped[category]);
      if (grouped[category].length === 0) {
        delete grouped[category];
      }
    });

    return grouped;
  }, [applyVegFilter, experienceCategories, searchQuery, experienceItems]);

  const showAllResults =
    searchQuery.trim() && Object.keys(allCategoryItems || {}).length > 0;

  /* ---------------- Render ---------------- */
  return (
    <div className="min-h-screen bg-background flex flex-col">

      <a
        href="#menu"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[60] focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground"
      >
        Skip to menu
      </a>

      {/* Jampot pulsing loader */}
      {isDeliveryLoading && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center"
          style={{ backgroundColor: "#faf7f2" }}
        >
          <div
            style={{
              width: 120,
              height: 120,
              borderRadius: 28,
              background: "#1a0d05",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              animation: "jampot-pulse 1.4s ease-in-out infinite",
              boxShadow: "0 8px 32px rgba(0,0,0,0.25)",
            }}
          >
            <img
              src={jampotLogo}
              alt="Loading"
              style={{ width: "100%", height: "100%", objectFit: "contain", borderRadius: 16 }}
            />
          </div>
          <style>{`@keyframes jampot-pulse { 0%,100%{opacity:1;transform:scale(1)} 50%{opacity:0.28;transform:scale(0.84)} }`}</style>
        </div>
      )}

      <Header isOpen={isDeliveryOpen} dineInOnly={dineInOnly} onOpenCart={() => setIsCartOpen(true)} cartCount={cartCount} />

      {!isDeliveryLoading && <Hero isOpen={isDeliveryOpen} dineInOnly={dineInOnly} />}

      {!isDeliveryLoading && (
        <MenuExperienceToggle value={menuExperience} onChange={handleExperienceChange} />
      )}

      {!isDeliveryLoading && !searchQuery.trim() && selectedCategory === "all" && (
        <>
          <ChefsPicks
            items={featuredItems}
            canOrder={isDeliveryOpen}
            eyebrow={menuExperience === "bistro" ? "Bistro favourites" : "Chef's picks"}
            title={menuExperience === "bistro" ? "A perfect little pick-me-up." : "What we'd order first."}
          />
          <CategoryGrid
            categories={categoryCards}
            onSelect={handleCategoryJump}
            eyebrow={menuExperience === "bistro" ? "The bistro counter" : "The Jampot menu"}
            title={menuExperience === "bistro" ? "Coffee, then something sweet." : "Everything we make."}
          />
        </>
      )}

      {!isDeliveryLoading && (
        <>
          {/* Not sticky: it used to stick at top-0 beneath the header and category bar, hiding it. */}
          <div className="bg-background border-b border-border px-4 py-3">
            <div className="max-w-7xl mx-auto">
              <SearchBar
                value={searchQuery}
                onChange={setSearchQuery}
                placeholder="Search menu items..."
              />
            </div>
          </div>

          <CategoryFilter
            categories={experienceCategories}
            selectedCategory={selectedCategory}
            onCategoryChange={setSelectedCategory}
            vegFilter={vegFilter}
            onVegFilterChange={setVegFilter}
          />
        </>
      )}

      <main id="menu" className="flex-1 pb-24 scroll-mt-20">
        {!isDeliveryLoading && !isDeliveryOpen && (
          <div className="px-4 pt-6" role="status">
            <div className="mx-auto flex max-w-6xl items-start gap-4 rounded-2xl border border-border/60 bg-card p-5 shadow-[var(--shadow-card)] sm:items-center">
              <div className="flex h-12 w-12 flex-none items-center justify-center rounded-xl bg-secondary/50 text-2xl">
                {dineInOnly ? "🍽️" : "🌙"}
              </div>
              <div>
                <h2 className="font-display text-lg font-semibold text-foreground">
                  {dineInOnly ? "Dine-in is open — online ordering is paused" : "We're closed for now"}
                </h2>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                  {dineInOnly
                    ? "We're not delivering right now, but the café is buzzing. Browse the menu below and come visit us on campus."
                    : "Have a look at the menu below. Online ordering opens again when we're back."}
                </p>
              </div>
            </div>
          </div>
        )}
        {!isDeliveryLoading ? (
          showAllResults && allCategoryItems ? (
            Object.entries(allCategoryItems).map(([categoryId, items]) => (
              <MenuSection
                key={categoryId}
                categoryId={categoryId}
                category={categoryById.get(categoryId)}
                items={items}
                searchQuery={searchQuery}
                canOrder={isDeliveryOpen}
              />
            ))
          ) : !searchQuery.trim() ? (
            selectedCategory === "all" ? (
              experienceCategories
                .filter((cat) => cat.id !== "all")
                .map((category) => {
                  const items = cachedCategoryItems[category.id] || [];
                  return items.length > 0 ? (
                    <MenuSection
                      key={category.id}
                      categoryId={category.id}
                      category={category}
                      items={items}
                      canOrder={isDeliveryOpen}
                    />
                  ) : null;
                })
            ) : (
              (() => {
                const items = cachedCategoryItems[selectedCategory] || [];
                return items.length > 0 ? (
                  <MenuSection
                    categoryId={selectedCategory}
                    category={categoryById.get(selectedCategory)}
                    items={items}
                    canOrder={isDeliveryOpen}
                  />
                ) : null;
              })()
            )
          ) : (
            <MenuSection
              categoryId={selectedCategory}
              category={categoryById.get(selectedCategory)}
              items={filteredItems}
              searchQuery={searchQuery}
              canOrder={isDeliveryOpen}
            />
          )
        ) : null}
      </main>

      {!isDeliveryLoading && <AboutStory />}
      <Footer />

      {!isDeliveryLoading && isDeliveryOpen && (
        <FloatingCart onViewCart={() => setIsCartOpen(true)} />
      )}
      <CartSheet isOpen={isCartOpen} onClose={() => setIsCartOpen(false)} orderingOpen={isDeliveryOpen} />
    </div>
  );
};

const Index: React.FC = () => {
  return (
    <CartProvider>
      <IndexContent />
    </CartProvider>
  );
};

export default Index;
