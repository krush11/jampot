import React from "react";
import { Coffee, UtensilsCrossed } from "lucide-react";
import type { MenuExperience } from "@/data/menuData";

interface MenuExperienceToggleProps {
  value: MenuExperience;
  onChange: (experience: MenuExperience) => void;
}

const choices: Array<{
  id: MenuExperience;
  name: string;
  description: string;
  icon: React.ElementType;
}> = [
  {
    id: "jampot",
    name: "Jampot",
    description: "Meals & munchies",
    icon: UtensilsCrossed,
  },
  {
    id: "bistro",
    name: "Bistro",
    description: "Coffee & desserts",
    icon: Coffee,
  },
];

const MenuExperienceToggle: React.FC<MenuExperienceToggleProps> = ({ value, onChange }) => (
  <section className="border-y border-border/70 bg-card/55 px-4 py-6" aria-labelledby="menu-experience-title">
    <div className="mx-auto flex max-w-4xl flex-col items-center gap-4 sm:flex-row sm:justify-between">
      <div className="text-center sm:text-left">
        <p className="text-[11px] font-bold uppercase tracking-[0.28em] text-muted-foreground">
          Choose your menu
        </p>
        <h2 id="menu-experience-title" className="mt-1 font-display text-xl font-bold tracking-tight sm:text-2xl">
          What are you in the mood for?
        </h2>
      </div>

      <div
        className="grid w-full max-w-md grid-cols-2 gap-2 rounded-2xl border border-border bg-background p-1.5 shadow-sm"
        role="group"
        aria-label="Menu selection"
      >
        {choices.map((choice) => {
          const Icon = choice.icon;
          const selected = value === choice.id;
          return (
            <button
              key={choice.id}
              type="button"
              aria-pressed={selected}
              onClick={() => onChange(choice.id)}
              className={`flex min-h-[68px] items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-all ${
                selected
                  ? choice.id === "bistro"
                    ? "bg-accent text-accent-foreground shadow-md"
                    : "bg-primary text-primary-foreground shadow-md"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              <span className={`grid h-9 w-9 flex-none place-items-center rounded-lg ${selected ? "bg-white/15" : "bg-muted"}`}>
                <Icon className="h-4 w-4" />
              </span>
              <span className="min-w-0">
                <span className="block font-display text-base font-bold leading-tight">{choice.name}</span>
                <span className={`mt-0.5 block text-[11px] leading-tight ${selected ? "opacity-80" : "text-muted-foreground"}`}>
                  {choice.description}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  </section>
);

export default MenuExperienceToggle;
