# AWS EC2 Deployment

This deployment keeps Supabase as the managed backend and runs the compiled web application on the AWS server. Caddy serves the application and automatically provisions and renews HTTPS certificates.

## 1. Prepare Supabase

The whole database is defined by one migration, `supabase/migrations/20261024100000_baseline.sql` (tables, row level security, functions, triggers, privileges, realtime, the merch photo bucket and the scheduled job), plus `supabase/seed.sql` with the starting menu and merch catalogue.

**New project** (empty Supabase project):

```sh
npx supabase login
npx supabase link --project-ref YOUR_PROJECT_ID
npx supabase db push --include-seed
```

`--include-seed` loads the menu (categories, items, variants, add-ons, stock switches, store settings) and the merch products and sizes. Merch photos are files, not rows: re-upload them in the owner console (Merch → Products → Edit). Orders, customers and team roles are never copied.

**Merch catalogue:** `supabase/merch_catalogue.sql` loads the final XLRI merch range (Sipper, Ceramic Mug in white or black, Diary, Diary + Pen Combo, Pen, Keychain) into an existing database and removes other merch products. Run `npx supabase db query --remote -f supabase/merch_catalogue.sql`; re-running it updates names, prices and photos without touching stock. Its photos are in `public/merch/` and ship with the site.

**Existing project** (already on the baseline): back up first, then run `npx supabase db push` without `--include-seed`; it applies only migrations added after the baseline. Never run `seed.sql` against a project that already has data.

**Changing the schema later:** add a new file in `supabase/migrations/` (for example `npx supabase migration new add_something`) and keep the baseline untouched.

In Supabase Authentication settings:

- Keep email verification enabled for production.
- Set the Site URL to `https://YOUR_DOMAIN`.
- Add `https://YOUR_DOMAIN/**` to allowed redirect URLs (email links return to `/`, `/auth` and `/reset-password`).
- Connect custom SMTP: the built-in sender allows only a few confirmation and reset emails an hour.
- Use the platform's strongest available password and rate-limit settings.
- Never expose or place the service-role key in Vite environment variables.

The baseline also sets up the merch shop, so `db push` creates:

- the `merch_*` tables, their row level security, and the order functions (`place_merch_order`, `submit_merch_payment`, `receive_merch_stock`, `set_merch_arrival`);
- a public `merch` storage bucket for product photos (5 MB, JPEG/PNG/WebP, writable only by admins);
- a **`pg_cron` job** (`expire-merch-holds`, every minute) that releases unpaid payment holds after 30 minutes. If `db push` stops on `create extension pg_cron`, enable **pg_cron** under Supabase **Database → Extensions** and run it again. Without the job, expired holds are only released when someone places an order or opens the owner console.

Bootstrap the first administrator once, from the Supabase SQL editor, after that person has registered through `/auth`:

```sql
insert into public.user_roles (user_id, role)
select id, 'admin'::public.app_role
from auth.users
where email = 'OWNER_EMAIL_HERE'
on conflict (user_id, role) do nothing;
```

All later role changes should be made in the Owner Console.

## 2. Prepare AWS

Use an Ubuntu EC2 instance with an Elastic IP. Configure the AWS security group as follows:

- TCP 22: only the owner's fixed IP, never the whole internet.
- TCP 80: public.
- TCP 443: public.
- UDP 443: public for HTTP/3 (optional but supported by this deployment).
- Do not expose Docker, database or Supabase ports.

Connect over SSH, copy or clone the repository, then harden the host:

```sh
sudo ./deploy/ec2-bootstrap.sh
```

Reconnect so Docker group membership takes effect.

## 3. Point the Hostinger domain

In Hostinger DNS:

- Add an `A` record for the chosen host (`@`, `www`, or `order`) pointing to the EC2 Elastic IP.
- Remove conflicting A or AAAA records for that same host.
- Keep DNS-only mode while the first TLS certificate is issued.

Wait until the domain resolves to the Elastic IP before deploying.

## 4. Configure production

```sh
cp .env.production.example .env.production
chmod 600 .env.production
```

Fill every value. `VITE_SUPABASE_PUBLISHABLE_KEY` must be the publishable/anon key, never the service-role key. The UPI ID and WhatsApp number are public business identifiers embedded in the customer app.

The merch checkout pays the same `VITE_CAFE_UPI_ID` as food orders, so set a real UPI ID before launch; the `test@upi` placeholder used in development would send customers' money nowhere. Product photos load from your Supabase project, which the Caddy Content-Security-Policy already allows (`img-src ... https:`).

## 5. Deploy

```sh
./deploy/deploy.sh
```

The script builds an immutable image, starts it with a read-only filesystem, and checks `https://YOUR_DOMAIN/healthz`.

Useful operations:

```sh
docker compose --env-file .env.production ps
docker compose --env-file .env.production logs --tail=200 web
docker compose --env-file .env.production restart web
```

For updates, pull or copy the new code and run `./deploy/deploy.sh` again.

## 6. Production acceptance checks

- `/healthz` returns `ok` over HTTPS.
- HTTP redirects to HTTPS.
- `/`, `/auth`, and `/owner` survive a direct refresh.
- Unauthenticated visitors are redirected away from `/owner`.
- Guest and signed-in orders appear in Live Orders.
- Item variants (owner-defined name and price, up to 8 per item) retain the chosen variant and the server-calculated price; an item with variants cannot be ordered without choosing one.
- UPI orders enter `paid_unverified` and require owner verification.
- Out-of-stock toggles hide products from checkout.
- Jampot and Bistro menu management stay separated.
- Add-ons: a dish with add-ons shows Customise, ticking an add-on raises the price shown, and the order stores the add-on names and the server-calculated price. Marking an add-on unavailable in the item editor removes it from the public menu.
- Merch: `/merch` lists products, a product page opens by its address, and the cart survives a refresh.
- Merch: reserving an order drops the stock immediately, the pay screen counts down from 30 minutes, and "I've paid" moves the order to `paid_unverified` in **Merch Orders**.
- Merch: an unpaid hold's stock returns within about a minute of expiring (confirms the `pg_cron` job is running).
- Merch: a sold-out size shows a "Show interest" form instead of Add to cart; submitting it raises the interest count shown in the admin Merch tab, and receiving stock puts the size back on sale.
- Merch: an admin can upload photos and delete a variant; deleting one with open orders is refused with a clear message.
- Supabase database backups and billing alerts are enabled.
