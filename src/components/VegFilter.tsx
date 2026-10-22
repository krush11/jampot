import React from 'react';
import { Leaf, Drumstick } from 'lucide-react';
import { cn } from '@/lib/utils';

export type VegFilterType = 'all' | 'veg' | 'non-veg';

interface VegFilterProps {
  value: VegFilterType;
  onChange: (value: VegFilterType) => void;
  /** Fits beside the category pills: natural width, tighter padding, icons only from tablet up. */
  compact?: boolean;
}

const VegFilter: React.FC<VegFilterProps> = ({ value, onChange, compact = false }) => {
  const button = compact ? "px-2.5 sm:px-3.5" : "flex-1 px-3.5 sm:flex-none";
  const icon = compact ? "hidden sm:block" : "";
  return (
    <div className={cn("flex items-center gap-0.5 bg-muted/80 backdrop-blur-sm rounded-xl p-1 shadow-inner", compact ? "shrink-0" : "w-full sm:w-auto")}
      role="group"
      aria-label="Veg or non-veg">
      <button
        aria-pressed={value === 'all'}
        onClick={() => onChange('all')}
        className={cn(
          "min-h-10 justify-center py-2 rounded-lg text-xs font-semibold transition-all duration-200", button,
          value === 'all'
            ? "bg-primary text-primary-foreground shadow-md"
            : "text-muted-foreground hover:text-foreground hover:bg-muted"
        )}
      >
        All
      </button>
      <button
        aria-pressed={value === 'veg'}
        onClick={() => onChange('veg')}
        className={cn(
          "flex items-center gap-1.5 min-h-10 justify-center py-2 rounded-lg text-xs font-semibold transition-all duration-200", button,
          value === 'veg'
            ? "bg-emerald-600 text-white shadow-md"
            : "text-muted-foreground hover:text-foreground hover:bg-muted"
        )}
      >
        <Leaf className={cn("w-3.5 h-3.5", icon)} aria-hidden />
        <span>Veg</span>
      </button>
      <button
        aria-pressed={value === 'non-veg'}
        onClick={() => onChange('non-veg')}
        className={cn(
          "flex items-center gap-1.5 min-h-10 justify-center py-2 rounded-lg text-xs font-semibold transition-all duration-200", button,
          value === 'non-veg'
            ? "bg-red-600 text-white shadow-md"
            : "text-muted-foreground hover:text-foreground hover:bg-muted"
        )}
      >
        <Drumstick className={cn("w-3.5 h-3.5", icon)} aria-hidden />
        <span>Non-Veg</span>
      </button>
    </div>
  );
};

export default VegFilter;
