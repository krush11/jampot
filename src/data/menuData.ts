/** The three marks on the printed menu: green, orange and red. */
export type Diet = "veg" | "egg" | "nonveg";

/** An optional customisation of a menu item, e.g. "Egg" for +₹20. */
export interface MenuAddon {
  id: string;
  name: string;
  price: number;
  isVeg: boolean;
}

/** One way to buy an item, e.g. "Regular" for 80 or "Family pack" for 150. */
export interface MenuVariant {
  id: string;
  name: string;
  price: number;
  /** Veg, egg or non-veg for this option; when missing it is the same as the item. */
  diet?: Diet;
}

export interface MenuItem {
  id: string;
  name: string;
  /** Unused (0) when the item has variants; the chosen variant sets the price. */
  price: number;
  /** Category id; an empty or unknown id is shown under "Others". */
  category: string;
  /** Kitchen station, filled in from the item's category when the menu loads. */
  station?: "A" | "B";
  description?: string;
  isVeg: boolean;
  /** Veg, egg or non-veg. For items with typed options, the first option's. */
  diet?: Diet;
  /** "Certified Bangers ~ Highly Recommended" on the printed menu. */
  recommended?: boolean;
  /** When present, the customer must pick one; each has its own price. */
  variants?: MenuVariant[];
  priceLabel?: string;
  orderable?: boolean;
  /** Add-ons customers can choose for this item (loaded from the database). */
  addons?: MenuAddon[];
}

export type MenuExperience = "jampot" | "bistro";

export interface MenuCategory {
  id: string;
  name: string;
  icon: string;
  /** Which menu the category is shown on. */
  menu: MenuExperience;
  /** Kitchen station that prepares it (A: grill & cold, B: wok & fryer). */
  station?: "A" | "B";
  sortOrder?: number;
}

/**
 * The categories the app shipped with. The live list is in the database
 * (menu_categories, managed in the owner console); this is only the offline fallback.
 */
export const fallbackCategories: MenuCategory[] = [
  { id: "coffee", name: "Coffee Bar", icon: "☕", menu: "bistro", station: "A", sortOrder: 1 },
  { id: "desserts", name: "Desserts", icon: "🍰", menu: "bistro", station: "A", sortOrder: 2 },
  { id: "fries-munchies", name: "Fries & Munchies", icon: "🍟", menu: "jampot", station: "B", sortOrder: 1 },
  { id: "maggi-starters", name: "Maggi & Starters", icon: "🍜", menu: "jampot", station: "B", sortOrder: 2 },
  { id: "eggs", name: "Eggs", icon: "🥚", menu: "jampot", station: "A", sortOrder: 3 },
  { id: "grill", name: "From the Grill", icon: "🥪", menu: "jampot", station: "A", sortOrder: 4 },
  { id: "pasta", name: "Pasta", icon: "🍝", menu: "jampot", station: "B", sortOrder: 5 },
  { id: "chinese", name: "Chinese", icon: "🥡", menu: "jampot", station: "B", sortOrder: 6 },
  { id: "momos", name: "Momos", icon: "🥟", menu: "jampot", station: "B", sortOrder: 7 },
  { id: "hot-beverages", name: "Hot Beverages", icon: "🫖", menu: "jampot", station: "A", sortOrder: 8 },
  { id: "cold-beverages", name: "Cold Beverages", icon: "🧊", menu: "jampot", station: "A", sortOrder: 9 },
  { id: "mojitos", name: "Mocktails", icon: "🍹", menu: "jampot", station: "A", sortOrder: 10 },
  { id: "burgers", name: "Burgers", icon: "🍔", menu: "jampot", station: "A", sortOrder: 11 },
];

const id = (number: number) =>
  `00000000-0000-4000-8000-${number.toString().padStart(12, "0")}`;

/** The printed menu, shown only when the database can't be reached. Same ids as supabase/menu_catalogue.sql. */
export const menuItems: MenuItem[] = [
  // Coffee Bar
  { id: id(201), name: "Espresso", price: 30, category: "coffee", description: "35 ml · Espresso", isVeg: true, diet: "veg" },
  { id: id(202), name: "Americano", price: 30, category: "coffee", description: "150 ml · Espresso + hot water", isVeg: true, diet: "veg" },
  { id: id(203), name: "Regular Coffee", price: 40, category: "coffee", description: "150 ml · Espresso + steamed milk", isVeg: true, diet: "veg" },
  { id: id(204), name: "Cappuccino", price: 50, category: "coffee", description: "150 ml · Espresso + steamed milk + milk foam", isVeg: true, diet: "veg" },
  { id: id(205), name: "Cafe Latte", price: 50, category: "coffee", description: "150 ml · Espresso + steamed milk + milk foam", isVeg: true, diet: "veg" },
  { id: id(206), name: "Iced Americano", price: 60, category: "coffee", description: "300 ml · Espresso + cold water + ice", isVeg: true, diet: "veg" },
  { id: id(207), name: "Affogato", price: 70, category: "coffee", description: "Espresso + vanilla ice cream", isVeg: true, diet: "veg" },
  { id: id(208), name: "Iced Latte", price: 80, category: "coffee", description: "300 ml · Espresso + milk foam + milk + ice", isVeg: true, diet: "veg" },

  // Desserts
  { id: id(209), name: "Brownie", price: 70, category: "desserts", isVeg: true, diet: "veg" },
  { id: id(210), name: "Brownie with Ice Cream", price: 100, category: "desserts", isVeg: true, diet: "veg" },
  { id: id(211), name: "Choco Lava Cake", price: 80, category: "desserts", isVeg: true, diet: "veg" },

  // Fries & Munchies
  { id: id(212), name: "Salted Fries", price: 0, category: "fries-munchies", isVeg: true, diet: "veg", variants: [
    { id: "b9f9f236-fbc7-5543-838c-07818576af2b", name: "Small", price: 70, diet: "veg" },
    { id: "eef625ef-8e1c-5a87-9a60-e02f1630ae3b", name: "Large", price: 120, diet: "veg" },
  ] },
  { id: id(213), name: "Peri Peri Fries", price: 0, category: "fries-munchies", isVeg: true, diet: "veg", variants: [
    { id: "c811a31f-ace8-5b7f-8a6c-598a7e11a679", name: "Small", price: 90, diet: "veg" },
    { id: "11b5ca51-aeb4-587f-9eb2-73b56ef726a1", name: "Large", price: 140, diet: "veg" },
  ] },
  { id: id(214), name: "Cheesy Fries", price: 150, category: "fries-munchies", isVeg: true, diet: "veg" },
  { id: id(215), name: "Cheesy Peri Peri Fries", recommended: true, price: 160, category: "fries-munchies", isVeg: true, diet: "veg" },
  { id: id(216), name: "Honey Chilli Fries", recommended: true, price: 150, category: "fries-munchies", isVeg: true, diet: "veg" },
  { id: id(217), name: "Masala Peanuts", price: 80, category: "fries-munchies", isVeg: true, diet: "veg" },
  { id: id(218), name: "Crispy Corn", recommended: true, price: 120, category: "fries-munchies", isVeg: true, diet: "veg" },
  { id: id(219), name: "EV Chicken Popcorn", recommended: true, price: 0, category: "fries-munchies", isVeg: false, diet: "nonveg", variants: [
    { id: "d1a8223c-7864-541f-b5f5-c80520538815", name: "Peri Peri", price: 120, diet: "nonveg" },
    { id: "f24ec64b-805f-5284-a653-1b9ba0da72e3", name: "Cheesy", price: 120, diet: "nonveg" },
    { id: "f5f57e8d-6bf9-53d5-8a4c-6fc5e52fda54", name: "Tandoori", price: 120, diet: "nonveg" },
  ] },

  // Maggi & Starters
  { id: id(220), name: "Plain Maggi", price: 0, category: "maggi-starters", isVeg: true, diet: "veg", variants: [
    { id: "11de553d-4e04-517a-bd27-94b604945761", name: "Veg", price: 60, diet: "veg" },
    { id: "379b19ca-bbe7-5cd2-9117-f203291938b2", name: "Chicken", price: 80, diet: "nonveg" },
  ] },
  { id: id(221), name: "Vegetable Maggi", price: 80, category: "maggi-starters", isVeg: true, diet: "veg" },
  { id: id(222), name: "Cheese Maggi", price: 0, category: "maggi-starters", isVeg: true, diet: "veg", variants: [
    { id: "45fa2641-86d8-5a80-b479-3e1798b0edd9", name: "Veg", price: 80, diet: "veg" },
    { id: "6f66a309-5f69-5c67-a2ff-c475665520ba", name: "Chicken", price: 100, diet: "nonveg" },
  ] },
  { id: id(223), name: "Chilli Oil Maggi", recommended: true, price: 0, category: "maggi-starters", isVeg: true, diet: "veg", variants: [
    { id: "900f5f57-4cf1-545b-8e54-a589a52f3b88", name: "Veg", price: 80, diet: "veg" },
    { id: "bd545453-f2b4-5480-9cfb-2b5960264f23", name: "Chicken", price: 100, diet: "nonveg" },
  ] },
  { id: id(224), name: "Wai Wai Bhel", recommended: true, price: 80, category: "maggi-starters", isVeg: true, diet: "veg" },

  // Eggs
  { id: id(225), name: "Boiled Eggs", price: 35, category: "eggs", isVeg: false, diet: "egg" },
  { id: id(226), name: "Omelette", price: 60, category: "eggs", isVeg: false, diet: "egg" },
  { id: id(227), name: "Bread Omelette", price: 80, category: "eggs", isVeg: false, diet: "egg" },
  { id: id(228), name: "Egg Bhurji", price: 60, category: "eggs", isVeg: false, diet: "egg" },
  { id: id(229), name: "Egg Bhurji + Toast", recommended: true, price: 80, category: "eggs", isVeg: false, diet: "egg" },
  { id: id(230), name: "Half Fry Eggs", price: 60, category: "eggs", isVeg: false, diet: "egg" },
  { id: id(231), name: "Chilli Oil Eggs", price: 70, category: "eggs", isVeg: false, diet: "egg" },

  // From the Grill
  { id: id(232), name: "Grill Sandwich", price: 0, category: "grill", isVeg: true, diet: "veg", variants: [
    { id: "0d99ea3a-70a1-54ae-b2e3-59ba531d7e18", name: "Veg", price: 60, diet: "veg" },
    { id: "58e3dd3e-583b-5516-9a14-fc27d2057f4d", name: "Chicken", price: 80, diet: "nonveg" },
  ] },
  { id: id(233), name: "Cheese Grill Sandwich", price: 0, category: "grill", isVeg: true, diet: "veg", variants: [
    { id: "475eea2f-cbfb-5951-962c-f70de0db5ad0", name: "Veg", price: 80, diet: "veg" },
    { id: "3e4dee9b-3e55-555a-ab71-6cc01e2eaae9", name: "Chicken", price: 100, diet: "nonveg" },
  ] },
  { id: id(234), name: "Paneer Grill Sandwich", price: 100, category: "grill", isVeg: true, diet: "veg" },
  { id: id(235), name: "EV Loaded Egg Sandwich", price: 110, category: "grill", isVeg: false, diet: "nonveg" },
  { id: id(236), name: "Stuffed Garlic Bread", recommended: true, price: 120, category: "grill", isVeg: true, diet: "veg" },

  // Pasta
  { id: id(237), name: "Red Sauce Pasta", price: 0, category: "pasta", isVeg: true, diet: "veg", variants: [
    { id: "f6a81b79-7d0e-578a-b5bb-c4a130679d85", name: "Veg", price: 150, diet: "veg" },
    { id: "8b6535c0-a895-5c6d-932b-f4243f124519", name: "Chicken", price: 180, diet: "nonveg" },
  ] },
  { id: id(238), name: "White Sauce Pasta", price: 0, category: "pasta", isVeg: true, diet: "veg", variants: [
    { id: "4ad3a398-f3e0-5e65-8014-6b8521f73286", name: "Veg", price: 150, diet: "veg" },
    { id: "44ec96c1-2076-55a1-b0c2-d36ba08eb439", name: "Chicken", price: 180, diet: "nonveg" },
  ] },
  { id: id(239), name: "Pink Sauce Pasta", recommended: true, price: 0, category: "pasta", isVeg: true, diet: "veg", variants: [
    { id: "f73e8b52-d351-5291-8a40-c41be07e8c88", name: "Veg", price: 150, diet: "veg" },
    { id: "975e0f9c-dcbb-5670-82a3-6e6fc95082b2", name: "Chicken", price: 180, diet: "nonveg" },
  ] },
  { id: id(240), name: "Pesto Pasta", recommended: true, price: 0, category: "pasta", isVeg: true, diet: "veg", variants: [
    { id: "92164e8f-0f67-5373-af5a-274105d1ba36", name: "Veg", price: 180, diet: "veg" },
    { id: "90e30320-4b05-5279-afb9-2ce4464e470d", name: "Chicken", price: 210, diet: "nonveg" },
  ] },

  // Chinese
  { id: id(241), name: "Chow Mein", price: 0, category: "chinese", isVeg: true, diet: "veg", variants: [
    { id: "18519fa2-b4a0-5f93-b749-b05da6872138", name: "Veg", price: 140, diet: "veg" },
    { id: "9e09e2b0-0df2-5d52-a13d-5ae32d1f15ad", name: "Egg", price: 150, diet: "egg" },
    { id: "035acb10-06a1-572c-9707-a8478be55674", name: "Chicken", price: 170, diet: "nonveg" },
  ] },
  { id: id(242), name: "Garlic Chow Mein", price: 0, category: "chinese", isVeg: true, diet: "veg", variants: [
    { id: "ccb0b01c-c89d-5348-b8a6-e080c6072648", name: "Veg", price: 150, diet: "veg" },
    { id: "44c2086c-a6ba-5932-8dd0-c8cf6f753944", name: "Egg", price: 160, diet: "egg" },
    { id: "ade1df6e-0bd0-5375-87ad-b5e8a5f9ca24", name: "Chicken", price: 180, diet: "nonveg" },
  ] },
  { id: id(243), name: "Schezwan Chow Mein", recommended: true, price: 0, category: "chinese", isVeg: true, diet: "veg", variants: [
    { id: "f588f2a5-d2fa-5da0-8a42-e897076aad7c", name: "Veg", price: 150, diet: "veg" },
    { id: "0f21005e-b97e-5eaf-8bc9-7b8bf9d7a9d7", name: "Egg", price: 160, diet: "egg" },
    { id: "e86c861b-9d66-5e99-968d-4abbbb1ed008", name: "Chicken", price: 180, diet: "nonveg" },
  ] },
  { id: id(244), name: "Fried Rice", price: 0, category: "chinese", isVeg: true, diet: "veg", variants: [
    { id: "bf8aae7f-b9be-5a83-a396-6e78c0e5adc1", name: "Veg", price: 140, diet: "veg" },
    { id: "c260e37e-afa1-51d2-b929-d79566650ce5", name: "Egg", price: 150, diet: "egg" },
    { id: "bfe402bb-99bc-5862-b7bc-8b647bf33204", name: "Chicken", price: 170, diet: "nonveg" },
  ] },
  { id: id(245), name: "Garlic Fried Rice", recommended: true, price: 0, category: "chinese", isVeg: true, diet: "veg", variants: [
    { id: "6251db8a-9e5b-5f0e-a3e9-386b4c41d96e", name: "Veg", price: 150, diet: "veg" },
    { id: "6e6d00e3-7683-5858-b12a-afdbc6257ee5", name: "Egg", price: 160, diet: "egg" },
    { id: "3b106194-3583-59b5-8e2d-93478195c219", name: "Chicken", price: 180, diet: "nonveg" },
  ] },
  { id: id(246), name: "Schezwan Fried Rice", price: 0, category: "chinese", isVeg: true, diet: "veg", variants: [
    { id: "9f35c4b4-5f37-5382-93c4-dfdecbcb5a06", name: "Veg", price: 150, diet: "veg" },
    { id: "5d3c7bad-7a9b-5878-8342-205dfb57c97a", name: "Egg", price: 160, diet: "egg" },
    { id: "bc15461e-75ad-5661-a887-ddde2337c5f9", name: "Chicken", price: 180, diet: "nonveg" },
  ] },
  { id: id(247), name: "Chilli Paneer", recommended: true, price: 180, category: "chinese", isVeg: true, diet: "veg" },
  { id: id(248), name: "Chilli Chicken", recommended: true, price: 220, category: "chinese", isVeg: false, diet: "nonveg" },

  // Momos
  { id: id(249), name: "Steamed Momos", price: 0, category: "momos", isVeg: true, diet: "veg", variants: [
    { id: "e270ae35-ff68-52c6-a057-69a5ee3baee7", name: "Veg · Small", price: 70, diet: "veg" },
    { id: "3d0f089c-a38d-50bb-8e23-6d66753941cb", name: "Veg · Large", price: 100, diet: "veg" },
    { id: "7f0a194d-c87b-512a-ba73-ed1bddc28710", name: "Chicken · Small", price: 90, diet: "nonveg" },
    { id: "42fc40da-bb34-599b-8214-bca80301e3a4", name: "Chicken · Large", price: 130, diet: "nonveg" },
  ] },
  { id: id(250), name: "Chilli Oil Momos", price: 0, category: "momos", isVeg: true, diet: "veg", variants: [
    { id: "73f8230c-898f-533e-98ab-3411bdb00001", name: "Veg · Small", price: 80, diet: "veg" },
    { id: "60e36a48-5ce1-5b48-8a45-3cc224a700bd", name: "Veg · Large", price: 110, diet: "veg" },
    { id: "b4e3ffca-502a-54c8-b25e-a85b70376a4e", name: "Chicken · Small", price: 100, diet: "nonveg" },
    { id: "119bde6d-8015-541b-9f50-e3e39782d23c", name: "Chicken · Large", price: 140, diet: "nonveg" },
  ] },
  { id: id(251), name: "Fried Momos", price: 0, category: "momos", isVeg: true, diet: "veg", variants: [
    { id: "072e4bef-50eb-5a49-865a-dfd178f6d047", name: "Veg · Small", price: 90, diet: "veg" },
    { id: "39cd5b46-232a-5337-b022-0e407a70b12c", name: "Veg · Large", price: 120, diet: "veg" },
    { id: "e62906d9-b270-5570-9e8d-ed56b49f82ab", name: "Chicken · Small", price: 110, diet: "nonveg" },
    { id: "5ca6d343-41d3-5774-8106-4685f300052b", name: "Chicken · Large", price: 150, diet: "nonveg" },
  ] },
  { id: id(252), name: "Kurkure Momos", recommended: true, price: 0, category: "momos", isVeg: true, diet: "veg", variants: [
    { id: "d9ceb41b-16df-537f-a5f4-76152e162390", name: "Veg", price: 110, diet: "veg" },
    { id: "88ddb3e3-a987-56a2-986c-fa4ba411487b", name: "Chicken", price: 130, diet: "nonveg" },
  ] },
  { id: id(253), name: "Chilli Pan Fried Momos", recommended: true, price: 0, category: "momos", isVeg: true, diet: "veg", variants: [
    { id: "3dda7b25-c388-5b11-beb5-991c2a7dd3de", name: "Veg", price: 110, diet: "veg" },
    { id: "a6b46cb6-6dad-50bd-beb2-e82985583a86", name: "Chicken", price: 130, diet: "nonveg" },
  ] },
  { id: id(254), name: "HRSC Special Momos", recommended: true, price: 0, category: "momos", isVeg: true, diet: "veg", variants: [
    { id: "8b2e24d6-390d-5dc5-8e71-81707cd7cd80", name: "Veg", price: 110, diet: "veg" },
    { id: "bcf51f15-78f6-52ca-9fb3-30086b31c304", name: "Chicken", price: 130, diet: "nonveg" },
  ] },

  // Hot Beverages
  { id: id(255), name: "Ginger Tea", price: 25, category: "hot-beverages", isVeg: true, diet: "veg" },
  { id: id(256), name: "Bournvita", price: 40, category: "hot-beverages", isVeg: true, diet: "veg" },
  { id: id(257), name: "Haldi Doodh", recommended: true, price: 40, category: "hot-beverages", isVeg: true, diet: "veg" },
  { id: id(258), name: "Hot Chocolate", price: 80, category: "hot-beverages", isVeg: true, diet: "veg" },

  // Cold Beverages
  { id: id(259), name: "Cold Coffee", price: 70, category: "cold-beverages", isVeg: true, diet: "veg" },
  { id: id(260), name: "All-Nighter Coffee", recommended: true, price: 90, category: "cold-beverages", isVeg: true, diet: "veg" },
  { id: id(261), name: "Cold Bournvita", price: 50, category: "cold-beverages", isVeg: true, diet: "veg" },
  { id: id(262), name: "Cold Chocolate", price: 80, category: "cold-beverages", isVeg: true, diet: "veg" },
  { id: id(263), name: "Oreo Shake", price: 80, category: "cold-beverages", isVeg: true, diet: "veg" },
  { id: id(264), name: "Brownie Shake", price: 120, category: "cold-beverages", isVeg: true, diet: "veg" },

  // Mocktails
  { id: id(265), name: "Nimbu Pani/Soda", recommended: true, price: 0, category: "mojitos", isVeg: true, diet: "veg", variants: [
    { id: "a3daca52-6943-5003-a410-13e039edc0fd", name: "Nimbu Pani", price: 30, diet: "veg" },
    { id: "2fd10747-55ab-50a2-a6c1-9421fe84328f", name: "Nimbu Soda", price: 50, diet: "veg" },
  ] },
  { id: id(266), name: "Virgin Mojito", price: 70, category: "mojitos", isVeg: true, diet: "veg" },
  { id: id(267), name: "Blue Lagoon", price: 70, category: "mojitos", isVeg: true, diet: "veg" },
  { id: id(268), name: "Green Apple", price: 70, category: "mojitos", isVeg: true, diet: "veg" },
  { id: id(269), name: "Peach Iced Tea", recommended: true, price: 70, category: "mojitos", isVeg: true, diet: "veg" },
  { id: id(270), name: "Masala Coke", recommended: true, price: 40, category: "mojitos", isVeg: true, diet: "veg" },
  { id: id(271), name: "Coke Float", price: 70, category: "mojitos", isVeg: true, diet: "veg" },
  { id: id(272), name: "Cold Drink", price: 0, category: "mojitos", isVeg: true, diet: "veg", priceLabel: "MRP", orderable: false },

  // Burgers
  { id: id(273), name: "Burger", price: 0, category: "burgers", isVeg: true, diet: "veg", variants: [
    { id: "60083941-c8a9-5286-bf4f-bffc83ab6a46", name: "Veg", price: 120, diet: "veg" },
    { id: "370a42c7-5acb-562d-b23a-5c3de42266f0", name: "Chicken", price: 150, diet: "nonveg" },
  ] },
  { id: id(274), name: "Cheese Burger", recommended: true, price: 0, category: "burgers", isVeg: true, diet: "veg", variants: [
    { id: "c3c96d96-5933-5ee1-bc0b-2918a0f0765c", name: "Veg", price: 140, diet: "veg" },
    { id: "64f0bd0a-d691-5c49-96d4-8673c7aa7c53", name: "Chicken", price: 170, diet: "nonveg" },
  ] },
];
