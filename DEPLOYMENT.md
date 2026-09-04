# AWS EC2 Deployment

This deployment keeps Supabase as the managed backend and runs the compiled web application on the AWS server. Caddy serves the application and automatically provisions and renews HTTPS certificates.

## 1. Prepare Supabase

Back up the production database before applying migrations. The menu migration replaces the existing menu and clears legacy stock flags.

```sh
npx supabase login
npx supabase link --project-ref YOUR_PROJECT_ID
npx supabase db push
```

In Supabase Authentication settings:

- Keep email verification enabled for production.
- Set the Site URL to `https://YOUR_DOMAIN`.
- Add `https://YOUR_DOMAIN/auth` to allowed redirect URLs.
- Use the platform's strongest available password and rate-limit settings.
- Never expose or place the service-role key in Vite environment variables.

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
- Small/Large choices retain the correct variant and server-calculated price.
- UPI orders enter `paid_unverified` and require owner verification.
- Out-of-stock toggles hide products from checkout.
- Jampot and Bistro menu management stay separated.
- Supabase database backups and billing alerts are enabled.
