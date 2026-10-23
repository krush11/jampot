import React from "react";
import { Link } from "react-router-dom";
import { Shirt } from "lucide-react";
import { merchImageUrl, money, toneClass, type ProductWithVariants } from "@/lib/merch";
import { productSummary } from "@/lib/merchShop";

const MerchCard: React.FC<{ product: ProductWithVariants }> = ({ product }) => {
  const summary = productSummary(product);
  // Out-of-stock products are tagged "Pre-order" on the shop grid instead of "Sold out".
  const badge = summary.purchasable ? summary.badge : { label: "Pre-order", tone: "warn" as const };
  const [cover, hover] = product.image_paths;

  return (
    <Link
      to={`/merch/${product.slug}`}
      className="group block rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
    >
      <div className="relative aspect-[4/5] overflow-hidden rounded-2xl border border-border bg-muted">
        {cover ? (
          <>
            <img
              src={merchImageUrl(cover)}
              alt={product.name}
              loading="lazy"
              className={`absolute inset-0 h-full w-full object-cover transition-all duration-500 group-hover:scale-[1.03] ${
                summary.purchasable ? "" : "opacity-60"
              } ${hover ? "group-hover:opacity-0" : ""}`}
            />
            {hover && (
              <img
                src={merchImageUrl(hover)}
                alt=""
                loading="lazy"
                className={`absolute inset-0 h-full w-full object-cover opacity-0 transition-opacity duration-500 group-hover:opacity-100 ${
                  summary.purchasable ? "" : "grayscale"
                }`}
              />
            )}
          </>
        ) : (
          <div className="grid h-full w-full place-items-center text-muted-foreground" aria-hidden>
            <Shirt className="h-12 w-12" />
          </div>
        )}

        {badge && (
          <span
            className={`absolute left-2.5 top-2.5 rounded-full border px-2.5 py-1 text-xs font-semibold shadow-sm ${toneClass[badge.tone]}`}
          >
            {badge.label}
          </span>
        )}
      </div>

      <div className="mt-3 flex items-start justify-between gap-3">
        <h3 className="font-display text-lg font-bold leading-tight tracking-tight transition-colors group-hover:text-primary">
          {product.name}
        </h3>
        <p className="shrink-0 font-semibold tnum">
          {summary.hasRange && <span className="mr-1 text-xs font-normal text-muted-foreground">from</span>}
          {money(summary.fromPrice)}
        </p>
      </div>
    </Link>
  );
};

export default MerchCard;
