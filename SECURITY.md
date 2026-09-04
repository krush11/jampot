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
- Loyalty balances cannot be edited through the customer profile API.
- Payment claims remain `paid_unverified` until staff verification.
- Payment and order status changes record timestamps and the verifying user.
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

UPI Intent and QR payments do not provide an automatic bank webhook. A customer clicking “I've paid” is a claim, not proof. The Owner Console deliberately treats it as `paid_unverified`. Automatic confirmation requires a payment-gateway integration with signed server-to-server webhooks.
