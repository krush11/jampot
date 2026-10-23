# Security Notes

## Implemented controls

- Supabase publishable key only; no service-role credential in the frontend or container.
- PKCE authentication sessions with automatic token refresh.
- Owner routes require a server-verified `admin` or `staff` role.
- Team role changes use a guarded security-definer function and protect the last administrator.
- Customer accounts are excluded from the staff approval queue.
- Public menu reads expose only active items; admin-only policies protect menu writes.
- Direct public order inserts are revoked.
- `place_order` validates names, contact fields, schedule, order mode, quantities, availability and stock.
- Prices, GST and delivery fees are recalculated from database menu records.
- Repeated orders from the same mobile number are rate-limited.
- Customers can edit only their saved name, mobile and hostel; order totals on their profile are written by a database trigger.
- Payment claims remain `paid_unverified` until staff verification.
- Payment and order status changes record timestamps and the verifying user.
- Add-ons are priced on the server: the browser sends add-on ids only, `place_order` accepts at most 10 per line, every id must be an available add-on of that same item, and the line price is base price plus the add-ons' database prices, so a customer can't choose, reprice or borrow another dish's add-on. Add-ons are readable by customers only while available and attached to an available item; only admins can create, edit or delete them, and staff can switch availability through a function that cannot change names or prices.
- Merch orders follow the same model as food orders: direct inserts, updates and deletes on `merch_orders` and `merch_order_items` are revoked, and `place_merch_order` is the only way in. It validates input, rate-limits per mobile number (3 orders per 5 minutes, at most 2 unpaid holds), locks the variant rows (`FOR UPDATE`, in a fixed order to avoid deadlocks) and recalculates every price and quantity on the server, so the browser can never set a price or oversell stock.
- Staff may change only `status` and `payment_status` on a merch order (a column-level grant); totals, customer details and references are written by the functions. Only admins can create, edit or delete merch products and variants.
- Merch stock is held for 30 minutes while a customer pays and is returned automatically (a scheduled job plus the cancel trigger), including when a payment is marked failed or refunded. A cancelled order can never be reopened, which prevents counting its stock twice.
- Variants cannot be deleted while an open order depends on them, so an unpaid hold can never lose its stock link.
- Showing interest is a security-definer function (`show_merch_interest`): visitors never touch the table. It accepts only sold-out, visible sizes, needs a valid mobile number (normalised to the last 10 digits so a person counts once however they type it), and allows at most 10 interests per number per day. Only staff can read the interest list and only admins can delete from it.
- Merch photos live in a public bucket restricted to JPEG, PNG and WebP up to 5 MB; only admins can upload, replace or delete them, and the browser resizes images before upload.
- Menu variants are priced on the server by id inside `place_order`: the browser sends the item id and variant id only, the variant must belong to that item, and an item that has variants cannot be ordered without one. Only admins can write variants.
- Menu categories are readable by everyone and writable only by admins. Items reference them with a foreign key that sets the item's category to null when a category is deleted, so no item is ever lost; the app lists those items under Others.
- Order tracking (`/track`) goes through the security-definer function `track_order`, the only anonymous read path to orders. It needs the order code (`F-xxxxxxxx` food, `M-xxxxxxxx` merch) AND the mobile number on the order, returns the same empty result for any miss (so codes can't be probed), limits lookups to 10 per mobile per minute, and returns only a customer-safe snapshot (no mobile, email or notes).
- The merch SKU overview view runs with `security_invoker` and returns rows only to staff and admins.
- AWS container uses a read-only filesystem, dropped Linux capabilities, resource limits and log rotation.
- Caddy provides automatic TLS, HSTS, CSP, clickjacking protection, MIME protection and a restrictive permissions policy.
- EC2 bootstrap enables a deny-by-default firewall, SSH rate limiting, Fail2ban, unattended upgrades and kernel hardening.

## Operational requirements

- Restrict AWS SSH access to known IPs and use key authentication.
- Enable MFA on AWS, Hostinger and Supabase owner accounts.
- Keep Supabase email verification enabled.
- Store `.env.production` only on the server with mode `600`; never commit it.
- Enable Supabase backups and AWS billing alerts.
- Review pending staff accounts before approval.
- Verify UPI references in the banking app before marking payments paid.
- Apply operating system, Docker image and npm dependency updates regularly.
- Rotate credentials immediately if a private key or service-role token is exposed.

## Remaining trust boundary

UPI Intent and QR payments do not provide an automatic bank webhook. A customer clicking “I've paid” is a claim, not proof. The Owner Console deliberately treats it as `paid_unverified`, for food and merch orders alike. For merch, the order code is added to the UPI payment note and the optional 12-digit reference is stored, so staff can match the credit in the bank app before marking the order paid and handing anything over. Refunds are manual: record them with “Mark refunded”, which also returns the stock. Automatic confirmation requires a payment-gateway integration with signed server-to-server webhooks.
