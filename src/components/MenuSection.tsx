import React, { memo } from 'react';
import { motion } from 'framer-motion';
import { MenuItem as MenuItemType, categories } from '@/data/menuData';
import MenuItem from './MenuItem';

interface MenuSectionProps {
  categoryId: string;
  items: MenuItemType[];
  searchQuery?: string;
  canOrder?: boolean;
}

const MenuSection: React.FC<MenuSectionProps> = memo(({ categoryId, items, searchQuery, canOrder = true }) => {
  const category = categories.find(c => c.id === categoryId);
  const isCoffee = categoryId === 'coffee';
  const isDesserts = categoryId === 'desserts';
  const isSpecial = isCoffee || isDesserts;

  if (items.length === 0) return null;

  return (
    <section
      id={`section-${categoryId}`}
      className={`scroll-mt-36 px-4 ${
        isSpecial
          ? `border-y border-primary/10 py-12 sm:py-16 ${
              isCoffee
                ? 'bg-[radial-gradient(circle_at_top_left,hsl(var(--secondary)),transparent_62%)]'
                : 'bg-[radial-gradient(circle_at_top_right,hsl(var(--accent)),transparent_62%)]'
            }`
          : 'py-6'
      }`}
    >
      <div className="cafe-container">
        <div className={`flex items-end justify-between gap-6 ${isSpecial ? 'mb-8' : 'mb-5'}`}>
          <div>
            {isSpecial && (
              <p className="mb-2 text-xs font-bold uppercase tracking-[0.28em] text-primary">
                {isCoffee ? 'Freshly brewed' : 'Save room for something sweet'}
              </p>
            )}
            <h2 className={isSpecial ? 'flex items-center gap-3 font-display text-3xl font-bold tracking-tight sm:text-4xl' : 'section-header'}>
              <span className={isSpecial ? 'text-3xl sm:text-4xl' : 'text-2xl'}>{category?.icon}</span>
              <span>{category?.name}</span>
              {searchQuery && (
                <span className="rounded-full bg-muted px-2.5 py-1 text-sm font-normal text-muted-foreground">
                  {items.length} found
                </span>
              )}
            </h2>
            {isSpecial && !searchQuery && (
              <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
                {isCoffee
                  ? 'From quick espresso shots to slow, iced favourites - sip, savour, smile.'
                  : 'Warm brownies, cool ice cream and molten chocolate for the perfect finish.'}
              </p>
            )}
          </div>
          <span className="text-sm text-muted-foreground hidden sm:block">
            {items.length} {items.length === 1 ? 'item' : 'items'}
          </span>
        </div>
        <div className="grid gap-4 sm:gap-5" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))' }}>
          {items.map((item, index) => (
            <motion.div
              key={item.id}
              className="h-full"
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-40px' }}
              transition={{ duration: 0.4, delay: Math.min(index, 8) * 0.04, ease: [0.32, 0.72, 0, 1] }}
            >
              <MenuItem item={item} featured={isSpecial} canOrder={canOrder} />
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
});

MenuSection.displayName = 'MenuSection';

export default MenuSection;
