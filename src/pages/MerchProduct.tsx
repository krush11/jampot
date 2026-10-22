import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import * as RadioGroup from "@radix-ui/react-radio-group";
import { ArrowLeft, CalendarClock, Minus, Plus, Shirt, Store } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious, type CarouselApi } from "@/components/ui/carousel";
import { useMerchCart } from "@/context/MerchCartContext";
import { useMerchProducts } from "@/hooks/useMerchProducts";
import { formatArrival, merchImageUrl, money, toneClass, type ProductWithVariants } from "@/lib/merch";
import {
  activeVariants,
  defaultVariant,
  productSummary,
  variantAvailability,
  variantChipHint,
  variantPrice,
} from "@/lib/merchShop";

const Gallery: React.FC<{ product: ProductWithVariants }> = ({ product }) => {
  const [api, setApi] = useState<CarouselApi>();
  const [selected, setSelected] = useState(0);
  const images = product.image_paths;

  useEffect(() => {
    if (!api) return;
    const onSelect = () => setSelected(api.selectedScrollSnap());
    api.on("select", onSelect);
    api.on("reInit", onSelect);
    return () => {
      api.off("select", onSelect);
      api.off("reInit", onSelect);
    };
  }, [api]);

  if (images.length === 0) {
    return (
      <div className="grid aspect-[4/5] w-full place-items-center rounded-3xl border border-border bg-muted text-muted-foreground" role="img" aria-label="No photo yet">
        <Shirt className="h-16 w-16" />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <Carousel setApi={setApi} opts={{ loop: images.length > 1 }} className="w-full">
        <CarouselContent className="ml-0">
          {images.map((path, index) => (
            <CarouselItem key={path} className="pl-0">
              <img
                src={merchImageUrl(path)}
                alt={`${product.name}, photo ${index + 1} of ${images.length}`}
                className="aspect-[4/5] w-full rounded-3xl border border-border object-cover"
                loading={index === 0 ? "eager" : "lazy"}
              />
            </CarouselItem>
          ))}
        </CarouselContent>
        {images.length > 1 && (
          <>
            <CarouselPrevious className="left-3 hidden sm:flex" />
            <CarouselNext className="right-3 hidden sm:flex" />
          </>
        )}
      </Carousel>

      {images.length > 1 && (
        <ul className="flex gap-2 overflow-x-auto pb-1" aria-label="Product photos">
          {images.map((path, index) => (
            <li key={path} className="shrink-0">
              <button
                type="button"
                onClick={() => api?.scrollTo(index)}
                aria-label={`Show photo ${index + 1}`}
                aria-current={selected === index}
                className={`block h-16 w-14 overflow-hidden rounded-lg border-2 transition-colors sm:h-20 sm:w-16 ${
                  selected === index ? "border-primary" : "border-transparent opacity-70 hover:opacity-100"
                }`}
              >
                <img src={merchImageUrl(path)} alt="" className="h-full w-full object-cover" loading="lazy" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

const ProductView: React.FC<{ product: ProductWithVariants }> = ({ product }) => {
  const cart = useMerchCart();
  const variants = activeVariants(product);
  const summary = productSummary(product);

  const [selectedId, setSelectedId] = useState<string | null>(() => defaultVariant(product)?.id ?? null);
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    const previous = document.title;
    document.title = `${product.name} | Jampot merch`;
    window.scrollTo(0, 0);
    return () => {
      document.title = previous;
    };
  }, [product.name]);

  // Fall back if the chosen variant disappeared after a refresh of the product data.
  const variant = variants.find((item) => item.id === selectedId) ?? defaultVariant(product);
  const availability = variant ? variantAvailability(product, variant) : null;
  const price = variant ? variantPrice(product, variant) : Number(product.base_price);
  const inCart = variant ? cart.items.find((line) => line.variantId === variant.id)?.quantity ?? 0 : 0;
  const maxQuantity = availability?.available ?? 0;
  const canBuy = Boolean(variant && availability && availability.mode !== "sold_out");
  const isPreorder = availability?.mode === "preorder";
  const shownQuantity = Math.min(Math.max(quantity, 1), Math.max(maxQuantity, 1));

  const addToCart = () => {
    if (!variant || !availability || !canBuy) return;
    cart.addItem(
      {
        variantId: variant.id,
        productId: product.id,
        slug: product.slug,
        productName: product.name,
        variantLabel: variant.label,
        unitPrice: price,
        maxQuantity,
        isPreorder,
        expectedArrival: isPreorder ? product.expected_arrival : null,
        imagePath: product.image_paths[0] ?? null,
      },
      shownQuantity,
    );
    setQuantity(1);
    cart.setOpen(true);
  };

  const ctaLabel = !canBuy ? "Sold out" : isPreorder ? `Pre-order · ${money(price * shownQuantity)}` : `Add to cart · ${money(price * shownQuantity)}`;

  const stepper = (
    <div className="inline-flex items-center rounded-full border border-border" role="group" aria-label="Quantity">
      <Button type="button" variant="ghost" size="icon" className="h-11 w-11 rounded-full" onClick={() => setQuantity(shownQuantity - 1)} disabled={!canBuy || shownQuantity <= 1} aria-label="Decrease quantity">
        <Minus className="h-4 w-4" />
      </Button>
      <span className="w-8 text-center font-semibold tnum" aria-live="polite">
        {shownQuantity}
      </span>
      <Button type="button" variant="ghost" size="icon" className="h-11 w-11 rounded-full" onClick={() => setQuantity(shownQuantity + 1)} disabled={!canBuy || shownQuantity >= maxQuantity} aria-label="Increase quantity">
        <Plus className="h-4 w-4" />
      </Button>
    </div>
  );

  return (
    <div className="mx-auto w-full max-w-6xl px-6 pb-32 pt-6 lg:pb-16">
      <Link to="/merch" className="mb-5 inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> All merch
      </Link>

      <div className="grid gap-8 lg:grid-cols-2 lg:gap-14">
        <Gallery product={product} />

        <div className="lg:pt-4">
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.26em] text-muted-foreground">Jampot merch</p>
          <h1 className="font-display text-[clamp(30px,5vw,48px)] font-extrabold leading-[1.05] tracking-tight">{product.name}</h1>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <p className="text-2xl font-bold tnum">{money(price)}</p>
            {summary.badge && (
              <span className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${toneClass[summary.badge.tone]}`}>{summary.badge.label}</span>
            )}
          </div>
          <p className="mt-1 text-xs text-muted-foreground">Price includes GST.</p>

          {product.description && <p className="mt-5 whitespace-pre-line text-base leading-relaxed text-muted-foreground">{product.description}</p>}

          {/* Variants */}
          <div className="mt-7">
            <p id="variant-label" className="mb-2 text-sm font-semibold">
              Size / option{variant ? <span className="font-normal text-muted-foreground"> · {variant.label}</span> : null}
            </p>
            {/* Radix gives the group one tab stop and arrow-key movement between sizes. */}
            <RadioGroup.Root
              value={variant?.id ?? ""}
              onValueChange={(id) => {
                setSelectedId(id);
                setQuantity(1);
              }}
              aria-labelledby="variant-label"
              className="flex flex-wrap gap-2"
            >
              {variants.map((item) => {
                const itemAvailability = variantAvailability(product, item);
                const hint = variantChipHint(itemAvailability);
                const soldOut = itemAvailability.mode === "sold_out";
                return (
                  <RadioGroup.Item
                    key={item.id}
                    value={item.id}
                    disabled={soldOut}
                    className={`min-h-11 min-w-12 rounded-xl border px-4 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${
                      soldOut
                        ? "cursor-not-allowed border-dashed border-border bg-transparent text-muted-foreground line-through"
                        : "border-border bg-card hover:border-primary/50 data-[state=checked]:border-primary data-[state=checked]:bg-primary data-[state=checked]:text-primary-foreground"
                    }`}
                  >
                    {item.label}
                    {hint && !soldOut && <span className="ml-1.5 text-xs font-normal">· {hint}</span>}
                    {soldOut && <span className="sr-only"> (sold out)</span>}
                  </RadioGroup.Item>
                );
              })}
            </RadioGroup.Root>
            {variants.length === 0 && <p className="text-sm text-muted-foreground">Nothing available right now.</p>}
          </div>

          {/* Availability note */}
          <div className="mt-6 rounded-2xl border border-border bg-card p-4 text-sm">
            {isPreorder ? (
              <p className="flex gap-2.5">
                <CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <span>
                  <strong>Pre-order.</strong>{" "}
                  {product.expected_arrival ? (
                    <>
                      This one isn't here yet. Pay now to claim yours; it's expected around <strong>{formatArrival(product.expected_arrival)}</strong> and we'll have it ready at the café.
                    </>
                  ) : (
                    <>Made to order. Pay now to claim yours and we'll have it ready for pickup at the café as soon as it's here.</>
                  )}
                </span>
              </p>
            ) : canBuy ? (
              <p className="flex gap-2.5">
                <Store className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <span>
                  <strong>Pickup at Café Jampot.</strong> Reserve it now and pay by UPI within 30 minutes.
                  {availability && availability.available <= 3 && variant ? ` Only ${variant.stock} left in this size.` : ""}
                </span>
              </p>
            ) : (
              <p className="flex gap-2.5">
                <CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                <span>{product.expected_arrival ? `Sold out for now. Expected back around ${formatArrival(product.expected_arrival)}.` : "Sold out for now."}</span>
              </p>
            )}
            {inCart > 0 && <p className="mt-2 text-xs text-muted-foreground">You already have {inCart} in your cart.</p>}
          </div>

          {/* Desktop add to cart */}
          <div className="mt-6 hidden items-center gap-4 lg:flex">
            {stepper}
            <Button size="lg" className="h-12 flex-1 rounded-full text-base font-semibold" onClick={addToCart} disabled={!canBuy}>
              {ctaLabel}
            </Button>
          </div>
        </div>
      </div>

      {/* Mobile sticky bar */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 p-3 backdrop-blur lg:hidden">
        <div className="mx-auto flex max-w-lg items-center gap-3">
          {stepper}
          <Button size="lg" className="h-12 flex-1 rounded-full text-base font-semibold" onClick={addToCart} disabled={!canBuy}>
            {ctaLabel}
          </Button>
        </div>
      </div>
    </div>
  );
};

const MerchProduct: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const { data: products, isLoading, isError, refetch } = useMerchProducts();
  const product = products?.find((item) => item.slug === slug);

  if (isLoading) {
    return (
      <div className="mx-auto grid w-full max-w-6xl gap-8 px-6 py-10 lg:grid-cols-2" aria-busy="true" aria-label="Loading product">
        <div className="aspect-[4/5] animate-pulse rounded-3xl bg-muted" />
        <div className="space-y-4">
          <div className="h-10 w-2/3 animate-pulse rounded bg-muted" />
          <div className="h-6 w-1/4 animate-pulse rounded bg-muted" />
          <div className="h-24 animate-pulse rounded bg-muted" />
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="mx-auto max-w-md px-6 py-24 text-center" role="alert">
        <h1 className="font-display text-2xl font-bold">Couldn't load this product</h1>
        <p className="mt-2 text-muted-foreground">Check your connection and try again.</p>
        <Button className="mt-6 rounded-full" onClick={() => void refetch()}>
          Try again
        </Button>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="mx-auto max-w-md px-6 py-24 text-center">
        <h1 className="font-display text-2xl font-bold">We couldn't find that</h1>
        <p className="mt-2 text-muted-foreground">It may have sold out for good or been taken down.</p>
        <Button asChild className="mt-6 rounded-full">
          <Link to="/merch">Back to merch</Link>
        </Button>
      </div>
    );
  }

  // Keyed so choosing a different product starts from a fresh selection.
  return <ProductView key={product.id} product={product} />;
};

export default MerchProduct;
