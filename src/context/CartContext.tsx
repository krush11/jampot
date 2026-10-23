import React, { createContext, useContext, useState, ReactNode } from 'react';
import { MenuAddon, MenuItem, MenuVariant } from '@/data/menuData';
import { addonsTotal, cartLineKey } from '@/lib/addons';

export interface CartItem extends MenuItem {
  quantity: number;
  /** Unique per item + variant + add-ons. `id` is always the menu item id the order function expects. */
  lineId: string;
  /** The variant chosen for this line, when the item has variants. */
  variant?: Pick<MenuVariant, 'id' | 'name'>;
  /** Price of the item (variant included) before any add-ons. */
  basePrice: number;
  selectedAddons: MenuAddon[];
}

interface CartContextType {
  items: CartItem[];
  /** `item.price` is the price of the chosen variant; add-ons are added on top. */
  addItem: (item: MenuItem, options?: { addons?: MenuAddon[]; variant?: Pick<MenuVariant, 'id' | 'name'> }) => void;
  removeItem: (lineId: string) => void;
  updateQuantity: (lineId: string, quantity: number) => void;
  clearCart: () => void;
  totalItems: number;
  totalPrice: number;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

export const CartProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [items, setItems] = useState<CartItem[]>([]);

  const addItem: CartContextType['addItem'] = (item, options) => {
    const addons = options?.addons ?? [];
    const variant = options?.variant;
    const lineId = cartLineKey(item.id, addons.map((addon) => addon.id), variant?.id);

    setItems(prev => {
      const existing = prev.find(line => line.lineId === lineId);
      if (existing) {
        return prev.map(line =>
          line.lineId === lineId ? { ...line, quantity: line.quantity + 1 } : line
        );
      }
      return [
        ...prev,
        {
          ...item,
          // The unit price includes the add-ons, so totals just multiply by quantity.
          price: item.price + addonsTotal(addons),
          basePrice: item.price,
          selectedAddons: addons,
          variant,
          lineId,
          quantity: 1,
        },
      ];
    });
  };

  const removeItem = (lineId: string) => {
    setItems(prev => prev.filter(line => line.lineId !== lineId));
  };

  const updateQuantity = (lineId: string, quantity: number) => {
    if (quantity <= 0) {
      removeItem(lineId);
      return;
    }
    setItems(prev =>
      prev.map(line => (line.lineId === lineId ? { ...line, quantity } : line))
    );
  };

  const clearCart = () => {
    setItems([]);
  };

  const totalItems = items.reduce((sum, line) => sum + line.quantity, 0);
  const totalPrice = items.reduce((sum, line) => sum + line.price * line.quantity, 0);

  return (
    <CartContext.Provider
      value={{
        items,
        addItem,
        removeItem,
        updateQuantity,
        clearCart,
        totalItems,
        totalPrice,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => {
  const context = useContext(CartContext);
  if (context === undefined) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
};
