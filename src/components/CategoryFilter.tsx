import React from 'react';
import type { MenuCategory } from '@/data/menuData';
import VegFilter, { type VegFilterType } from '@/components/VegFilter';

interface CategoryFilterProps {
  categories: MenuCategory[];
  selectedCategory: string;
  onCategoryChange: (categoryId: string) => void;
  /** The veg / non-veg toggle lives in this sticky bar so it stays reachable while scrolling. */
  vegFilter: VegFilterType;
  onVegFilterChange: (value: VegFilterType) => void;
}

const CategoryFilter: React.FC<CategoryFilterProps> = ({
  categories,
  selectedCategory,
  onCategoryChange,
  vegFilter,
  onVegFilterChange,
}) => {
  const handleCategoryClick = (categoryId: string) => {
    onCategoryChange(categoryId);
  };

  return (
    <div className="sticky top-[65px] z-30 bg-background/95 backdrop-blur-md border-b border-border py-2 sm:py-3 px-4 shadow-sm">
      <div className="mx-auto flex max-w-7xl items-center gap-3">
        <div className="category-scroll flex min-w-0 flex-1 flex-nowrap justify-start gap-2 overflow-x-auto sm:flex-wrap sm:justify-center sm:overflow-visible">
          {categories.map((category) => (
            <button
              key={category.id}
              onClick={() => handleCategoryClick(category.id)}
              className={`category-pill flex shrink-0 items-center gap-2 ${
                selectedCategory === category.id
                  ? 'category-pill-active'
                  : 'category-pill-inactive'
              }`}
            >
              <span>{category.icon}</span>
              <span>{category.name}</span>
            </button>
          ))}
        </div>
        <VegFilter value={vegFilter} onChange={onVegFilterChange} compact />
      </div>
    </div>
  );
};

export default CategoryFilter;
