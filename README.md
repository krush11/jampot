# Café Jampot Online

Production-oriented Café Jampot ordering site with separate Jampot and Bistro menus, secure guest checkout, a responsive owner console, Supabase authentication/database/realtime, and an AWS EC2 deployment path.

## Applications

- `/` - customer ordering experience
- `/auth` - staff/admin access request and login
- `/owner` - role-protected owner console
- `/admin` and `/dashboard` - redirect to `/owner`

The owner console contains Live Orders, Jampot Menu, Bistro Menu, Stock, Payments, Analytics, Team and Settings. Staff can operate orders, stock, payments and store status. Only admins can edit menus and manage team roles.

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
