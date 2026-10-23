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
  { id: "mojitos", name: "Mojitos", icon: "🍹", menu: "jampot", station: "A", sortOrder: 10 },
  { id: "burgers", name: "Burgers", icon: "🍔", menu: "jampot", station: "A", sortOrder: 11 },
];

const id = (number: number) =>
  `00000000-0000-4000-8000-${number.toString().padStart(12, "0")}`;

/** Offline fallback for items that were sold as Small / Large. Real variants come from the database. */
const localVariants = (itemNumber: number, small: number, large: number): MenuVariant[] => [
  { id: `local-${itemNumber}-small`, name: "Small", price: small },
  { id: `local-${itemNumber}-large`, name: "Large", price: large },
];

export const menuItems: MenuItem[] = [
  // Coffee Bar
  { id: id(1), name: "Espresso", price: 30, category: "coffee", description: "35 ml · Espresso", isVeg: true },
  { id: id(2), name: "Americano", price: 30, category: "coffee", description: "150 ml · Espresso + hot water", isVeg: true },
  { id: id(3), name: "Regular Coffee", price: 40, category: "coffee", description: "150 ml · Espresso + steamed milk", isVeg: true },
  { id: id(4), name: "Cappuccino", price: 50, category: "coffee", description: "150 ml · Espresso + steamed milk + milk foam", isVeg: true },
  { id: id(5), name: "Café Latte", price: 50, category: "coffee", description: "150 ml · Espresso + steamed milk + milk foam", isVeg: true },
  { id: id(6), name: "Iced Americano", price: 60, category: "coffee", description: "300 ml · Espresso + cold water + ice", isVeg: true },
  { id: id(7), name: "Affogato", price: 70, category: "coffee", description: "Espresso + vanilla ice cream", isVeg: true },
  { id: id(8), name: "Iced Latte", price: 80, category: "coffee", description: "300 ml · Espresso + milk foam + milk + ice", isVeg: true },
  { id: id(9), name: "Hot Coffee", price: 30, category: "coffee", isVeg: true },
  { id: id(10), name: "Cold Coffee", price: 70, category: "coffee", isVeg: true },
  { id: id(11), name: "All Nighter Coffee", price: 90, category: "coffee", isVeg: true },

  // Desserts
  { id: id(12), name: "Brownie", price: 70, category: "desserts", isVeg: true },
  { id: id(13), name: "Brownie with Ice Cream", price: 100, category: "desserts", isVeg: true },
  { id: id(14), name: "Choco Lava Cake", price: 80, category: "desserts", isVeg: true },

  // Fries & Munchies
  { id: id(15), name: "Salted Fries", price: 0, variants: localVariants(15, 70, 120), category: "fries-munchies", isVeg: true },
  { id: id(16), name: "Peri Peri Fries", price: 0, variants: localVariants(16, 90, 140), category: "fries-munchies", isVeg: true },
  { id: id(17), name: "Cheesey Fries", price: 150, category: "fries-munchies", isVeg: true },
  { id: id(18), name: "Cheesey Peri Peri Fries", price: 160, category: "fries-munchies", isVeg: true },
  { id: id(19), name: "Honey Chilli Fries", price: 150, category: "fries-munchies", isVeg: true },
  { id: id(20), name: "Masala Peanuts", price: 80, category: "fries-munchies", isVeg: true },
  { id: id(21), name: "Crispy Corn", price: 120, category: "fries-munchies", isVeg: true },

  // Maggi & Starters
  { id: id(22), name: "Plain Maggi", price: 60, category: "maggi-starters", isVeg: true },
  { id: id(23), name: "Plain Maggi with Egg", price: 80, category: "maggi-starters", isVeg: false },
  { id: id(24), name: "Vegetable Maggi", price: 80, category: "maggi-starters", isVeg: true },
  { id: id(25), name: "Cheese Maggi", price: 80, category: "maggi-starters", isVeg: true },
  { id: id(26), name: "Cheese Maggi with Egg", price: 100, category: "maggi-starters", isVeg: false },
  { id: id(27), name: "Chilli Oil Maggi", price: 80, category: "maggi-starters", isVeg: true },
  { id: id(28), name: "Chilli Oil Maggi with Egg", price: 100, category: "maggi-starters", isVeg: false },
  { id: id(30), name: "Wai Wai Bhel", price: 80, category: "maggi-starters", isVeg: true },
  { id: id(31), name: "Chilli Paneer", price: 180, category: "maggi-starters", isVeg: true },
  { id: id(32), name: "Chilli Chicken", price: 220, category: "maggi-starters", isVeg: false },

  // Eggs
  { id: id(33), name: "Boiled Eggs", price: 35, category: "eggs", isVeg: false },
  { id: id(34), name: "Omelette", price: 60, category: "eggs", isVeg: false },
  { id: id(35), name: "Bread Omelette", price: 80, category: "eggs", isVeg: false },
  { id: id(36), name: "Egg Bhurji", price: 60, category: "eggs", isVeg: false },
  { id: id(37), name: "Egg Bhurji + Toast", price: 80, category: "eggs", isVeg: false },

  // From the Grill
  { id: id(39), name: "Veg Grill Sandwich", price: 60, category: "grill", isVeg: true },
  { id: id(40), name: "Chicken Grill Sandwich", price: 80, category: "grill", isVeg: false },
  { id: id(41), name: "Veg Cheese Grill Sandwich", price: 80, category: "grill", isVeg: true },
  { id: id(42), name: "Chicken Cheese Grill Sandwich", price: 100, category: "grill", isVeg: false },
  { id: id(43), name: "Paneer Grill Sandwich", price: 100, category: "grill", isVeg: true },
  { id: id(44), name: "Egg Sandwich", price: 70, category: "grill", isVeg: false },
  { id: id(45), name: "Stuffed Garlic Bread", price: 120, category: "grill", isVeg: true },

  // Pasta
  { id: id(47), name: "Veg Red Sauce Pasta", price: 150, category: "pasta", isVeg: true },
  { id: id(48), name: "Chicken Red Sauce Pasta", price: 180, category: "pasta", isVeg: false },
  { id: id(49), name: "Veg White Sauce Pasta", price: 150, category: "pasta", isVeg: true },
  { id: id(50), name: "Chicken White Sauce Pasta", price: 180, category: "pasta", isVeg: false },
  { id: id(51), name: "Veg Pink Sauce Pasta", price: 150, category: "pasta", isVeg: true },
  { id: id(52), name: "Chicken Pink Sauce Pasta", price: 180, category: "pasta", isVeg: false },
  { id: id(53), name: "Veg Pesto Pasta", price: 180, category: "pasta", isVeg: true },
  { id: id(54), name: "Chicken Pesto Pasta", price: 210, category: "pasta", isVeg: false },

  // Chinese - Chow Mein
  { id: id(56), name: "Veg Chow Mein", price: 140, category: "chinese", isVeg: true },
  { id: id(57), name: "Egg Chow Mein", price: 150, category: "chinese", isVeg: false },
  { id: id(58), name: "Chicken Chow Mein", price: 170, category: "chinese", isVeg: false },
  { id: id(59), name: "Veg Garlic Chow Mein", price: 150, category: "chinese", isVeg: true },
  { id: id(60), name: "Egg Garlic Chow Mein", price: 160, category: "chinese", isVeg: false },
  { id: id(61), name: "Chicken Garlic Chow Mein", price: 180, category: "chinese", isVeg: false },
  { id: id(62), name: "Veg Schezwan Chow Mein", price: 150, category: "chinese", isVeg: true },
  { id: id(63), name: "Egg Schezwan Chow Mein", price: 160, category: "chinese", isVeg: false },
  { id: id(64), name: "Chicken Schezwan Chow Mein", price: 180, category: "chinese", isVeg: false },

  // Chinese - Fried Rice
  { id: id(65), name: "Veg Fried Rice", price: 140, category: "chinese", isVeg: true },
  { id: id(66), name: "Egg Fried Rice", price: 150, category: "chinese", isVeg: false },
  { id: id(67), name: "Chicken Fried Rice", price: 170, category: "chinese", isVeg: false },
  { id: id(68), name: "Veg Garlic Fried Rice", price: 150, category: "chinese", isVeg: true },
  { id: id(69), name: "Egg Garlic Fried Rice", price: 160, category: "chinese", isVeg: false },
  { id: id(70), name: "Chicken Garlic Fried Rice", price: 180, category: "chinese", isVeg: false },
  { id: id(71), name: "Veg Schezwan Fried Rice", price: 150, category: "chinese", isVeg: true },
  { id: id(72), name: "Egg Schezwan Fried Rice", price: 160, category: "chinese", isVeg: false },
  { id: id(73), name: "Chicken Schezwan Fried Rice", price: 180, category: "chinese", isVeg: false },

  // Momos
  { id: id(74), name: "Veg Steamed Momos", price: 0, variants: localVariants(74, 70, 100), category: "momos", isVeg: true },
  { id: id(75), name: "Chicken Steamed Momos", price: 0, variants: localVariants(75, 90, 130), category: "momos", isVeg: false },
  { id: id(76), name: "Veg Fried Momos", price: 0, variants: localVariants(76, 90, 120), category: "momos", isVeg: true },
  { id: id(77), name: "Chicken Fried Momos", price: 0, variants: localVariants(77, 110, 150), category: "momos", isVeg: false },
  { id: id(78), name: "Veg Kurkure Momos", price: 110, category: "momos", isVeg: true },
  { id: id(79), name: "Chicken Kurkure Momos", price: 130, category: "momos", isVeg: false },
  { id: id(80), name: "Veg Chilli Pan Fried Momos", price: 110, category: "momos", isVeg: true },
  { id: id(81), name: "Chicken Chilli Pan Fried Momos", price: 130, category: "momos", isVeg: false },
  { id: id(82), name: "Veg HRSC Special Momos", price: 110, category: "momos", isVeg: true },
  { id: id(83), name: "Chicken HRSC Special Momos", price: 130, category: "momos", isVeg: false },

  // Hot Beverages
  { id: id(84), name: "Ginger Tea", price: 25, category: "hot-beverages", isVeg: true },
  { id: id(85), name: "Bournvita", price: 40, category: "hot-beverages", isVeg: true },
  { id: id(86), name: "Haldi Doodh", price: 40, category: "hot-beverages", isVeg: true },
  { id: id(87), name: "Hot Chocolate", price: 80, category: "hot-beverages", isVeg: true },

  // Cold Beverages
  { id: id(88), name: "Cold Bournvita", price: 50, category: "cold-beverages", isVeg: true },
  { id: id(89), name: "Oreo Shake", price: 80, category: "cold-beverages", isVeg: true },

  // Mojitos
  { id: id(90), name: "Nimbu Pani", price: 30, category: "mojitos", isVeg: true },
  { id: id(91), name: "Nimbu Soda", price: 50, category: "mojitos", isVeg: true },
  { id: id(92), name: "Virgin Mojito", price: 70, category: "mojitos", isVeg: true },
  { id: id(93), name: "Blue Lagoon", price: 70, category: "mojitos", isVeg: true },
  { id: id(94), name: "Green Apple", price: 70, category: "mojitos", isVeg: true },
  { id: id(95), name: "Peach Iced Tea", price: 70, category: "mojitos", isVeg: true },
  { id: id(96), name: "Masala Coke", price: 40, category: "mojitos", isVeg: true },
  { id: id(97), name: "Cold Drink", price: 0, category: "mojitos", isVeg: true, priceLabel: "MRP", orderable: false },

  // Burgers
  { id: id(98), name: "Veg Burger", price: 120, category: "burgers", isVeg: true },
  { id: id(99), name: "Chicken Burger", price: 150, category: "burgers", isVeg: false },
  { id: id(100), name: "Veg Cheese Burger", price: 140, category: "burgers", isVeg: true },
  { id: id(101), name: "Chicken Cheese Burger", price: 170, category: "burgers", isVeg: false },
];

export const currentMenuSentinelIds = [id(1), id(12), id(101)];

export const isCurrentMenu = (items: Pick<MenuItem, "id">[]) =>
  currentMenuSentinelIds.every((sentinel) => items.some((item) => item.id === sentinel));
