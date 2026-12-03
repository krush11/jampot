# Café Jampot Online

Production-oriented Café Jampot ordering site with separate Jampot and Bistro menus, secure guest checkout, a responsive owner console, Supabase authentication/database/realtime, and an AWS EC2 deployment path.

## Applications

- `/` - customer ordering experience
- `/auth` - staff/admin access request and login
- `/track` - track an order by its code and mobile number; `F-` codes show the food status view, `M-` codes the merch one
- `/merch` and `/merch/:slug` - merch shop: product grid, product pages and a reserve-then-pay UPI checkout (pickup at the café; sold-out sizes collect "show interest" instead)
- `/owner` - role-protected owner console
- `/admin` and `/dashboard` - redirect to `/owner`

The owner console contains Live Orders, Jampot Menu, Bistro Menu, Merch, Merch Orders, Stock, Payments, Analytics, Team and Settings. Staff can operate orders, stock, payments, merch orders and store status. Only admins can edit menus, add or edit merch and manage team roles.

**Categories.** Categories live in the database, not in code. To add, rename, reorder or delete one, open the owner console → Food → Jampot Menu or Bistro Menu → **Manage categories** (admins only). Each category has a name, an emoji and its menu (Jampot or Bistro). Deleting a category never deletes items: they move to **Others**, which is shown last on the Jampot menu (customer side and owner side) whenever it has items. To move an item to another category or menu, pick the category in the item editor.

**Menu.** The food and bistro menu comes from the printed menu: one product per printed row, with its price columns as options. Items and options carry a veg, egg or non-veg mark (`diet`), and the veg filter shows a mixed dish with only its matching options (egg counts as non-veg). `supabase/menu_catalogue.sql` deletes the whole food menu and loads it again, so only run it to start over.

**Variants.** Instead of a fixed Small/Large pair, owners define any number of variants per item (up to 8, each with a name and price) in the item editor. Customers choose one; the server prices the line from the variant. Add-ons then apply on top.

**Add-ons.** Extras like Egg or Extra cheese are optional add-ons attached to a menu item, not separate dishes. Customers tick them in a Customise dialog (together with the size), and each combination is its own cart line. Admins add, price, copy, switch on or off, and delete add-ons in the item editor of the Jampot and Bistro Menu tabs. The kitchen ticket lists the ticked add-ons under the dish.

**Merch.** The Merch tab has one row per product (SKU) with its variants rolled up, a single optional expected-arrival date, a Receive stock action and the product editor (photos, sizes, per-size stock). Merch Orders is a payment-verification queue plus fulfilment (placed, ready, collected). There are no pre-orders: when a size is sold out, customers can leave their mobile number to show interest, and the Merch tab shows how many people are interested per product and per size, with their contact details.

## Local development

```sh
cp .env.production.example .env
# Fill the VITE_* values for the development Supabase project.
npm ci
npm run dev
```

```sh
npm test
npm run build
```

## Production deployment

Follow [DEPLOYMENT.md](DEPLOYMENT.md). Production uses a multi-stage Docker build and Caddy for automatic HTTPS, security headers, compression, immutable asset caching and SPA routing.

## Security model

See [SECURITY.md](SECURITY.md). The browser never receives a Supabase service-role key. Order pricing is recalculated by the `place_order` database function, direct public order inserts are revoked, and all owner actions remain protected by Supabase Row Level Security.
