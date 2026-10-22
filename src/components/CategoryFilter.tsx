import React from 'react';
import type { MenuCategory } from '@/data/menuData';

interface CategoryFilterProps {
  categories: MenuCategory[];
  selectedCategory: string;
  onCategoryChange: (categoryId: string) => void;
}

const CategoryFilter: React.FC<CategoryFilterProps> = ({
  categories,
  selectedCategory,
  onCategoryChange,
}) => {
  const handleCategoryClick = (categoryId: string) => {
    onCategoryChange(categoryId);
  };

  return (
    <div className="sticky top-[65px] z-30 bg-background/95 backdrop-blur-md border-b border-border py-2 sm:py-3 px-4 shadow-sm">
      <div className="category-scroll mx-auto flex max-w-7xl flex-nowrap justify-start gap-2 overflow-x-auto sm:flex-wrap sm:justify-center sm:overflow-visible">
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
    </div>
  );
};

export default CategoryFilter;
