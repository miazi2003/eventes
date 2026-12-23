# Production arrangement and operator runbook

This is a plan, not a deployment. Stripe remains test-mode-only.

## One public origin, two separately hosted applications

Use an HTTPS ingress/reverse proxy at `https://tickets.example.com` (replace with your domain). Run Next.js and Express as separate services behind it, with Express always running. Route:

- `/api/auth/callback/*`, `/api/auth/jwks`, and `/webhooks/stripe` directly to Express, preserving paths and raw webhook bytes.
- All other browser traffic to Next.js. Its existing API proxy forwards to Express over a private service URL.

This keeps Google's callback and frontend cookie on the **same public hostname**. It does not depend on unrelated domains sharing cookies. Keep the backend service private except through these routes. Do not redirect callbacks through a different domain. Default host-only HttpOnly cookies are appropriate; do not enable broad cross-subdomain cookies.

Set server `BETTER_AUTH_URL` and `CLIENT_URL` to the HTTPS public origin, `NODE_ENV=production`, and client server-only `API_URL` to the private Express service origin. CORS and Better Auth trusted origins remain the one exact public origin; no wildcard. Register Google's callback at `https://tickets.example.com/api/auth/callback/google` and JavaScript origin at the public origin. Register the Stripe test webhook at `https://tickets.example.com/webhooks/stripe` with its own signing secret. Use a MongoDB replica set. The public JWKS route must be reachable from Express for JWT verification.

At the trusted ingress, overwrite forwarded host/protocol headers rather than accepting arbitrary client-supplied values. Ensure Next.js sees the public HTTPS origin: its POST Origin check must match the browser Origin. Verify this in staging; do not disable the check to solve a mismatch. Verify host-only Secure/HttpOnly/SameSite cookies, login/reload/logout, exact session binding, OAuth state and callback, and invalid-origin rejection. Existing application code needs no cross-domain cookie setting for this arrangement. A different routing/domain arrangement requires a separate security review.

## Reliable background processing

Use an always-on Express service with process restart supervision, not a sleeping/serverless instance relying on timers. Startup and the 30-second worker recover persisted booking/payment deadlines. Monitor health, uptime, worker failures, oldest unchecked payments, expired pending bookings, `needsAttention`, `manual_review`, and pending refunds. Alert an operator; API health alone does not establish worker health. During outages availability may be understated and payments may need refunds. Before production, exercise downtime/restart and capacity tests under the actual hosting model. Monitor webhook delivery failures in Stripe as well.

## Uncertain session creation

Never create a replacement session or reset checkout flags. The automatic retry only operates while Stripe still accepts the original fixed expiry. After roughly one minute it may stop in `manual_review` if no session ID was saved.

1. Privately inspect the payment's creation time, booking, amount and currency in MongoDB/admin tools.
2. In the Stripe test Dashboard or authenticated Stripe request logs, locate the existing Checkout Session using its metadata paymentId/bookingId and creation time. Do not use a customer's email alone as proof.
3. From the server folder run `npm run reconcile-payment -- <internal-payment-record-id> <existing-test-checkout-session-id>`. Do not paste identifiers or CLI output into public issues.
4. The command retrieves Stripe state and validates metadata, booking, amount/currency and any saved session ID before processing. It never creates a new session. A validated open session resumes recovery; a paid session confirms only if seats are still eligible, otherwise starts the refund workflow. Failed validation stops for inspection.
5. If no session can be established, keep the record for review and let the hold expire. Do not assume a missing local session ID proves Stripe never created one.

The reconciliation command has been compiled but not exercised against Stripe. It is an operator tool, not a public API.

## Late payment, refunds and external changes

The chosen conservative policy uses processing time and current seat ownership. A payment processed after seat expiry may be refunded **even if the customer paid earlier**. No attempt is made to silently reacquire seats. Explain this behavior before a real-money launch.

Transient refund requests retry with the same saved parameters and idempotency key. Known pending refunds are polled by ID. Terminal failures and uncertain requests older than 23 hours require operator review; do not invent a new key or reset the state. Inspect the PaymentIntent and all existing refunds in Stripe before taking any manual action.

External refunds are not automatically synchronized. Until automatic external-event reconciliation is implemented, perform refunds through the application workflow. If an external refund occurs, record an incident, pause affected fulfillment, inspect Stripe's verified refund/payment amounts and status, and reconcile the exact MongoDB payment/booking in a controlled transaction after peer review. Preserve the payment record and audit evidence; do not simply set a confirmed booking to unpaid. This is a remaining operational limitation, not a tested automatic recovery feature.

## Lockfiles and secrets

Keep `client/package-lock.json` and `server/package-lock.json`; both applications use them independently. The root package/lockfile contains `@better-auth/infra`, while no application source import was found. Its intended tool use is unknown, so it has **not** been deleted. Confirm its owner/purpose before removal; otherwise configure Next.js's workspace root explicitly for the final hosting setup.

A pattern scan of 46 currently tracked files found no suspected embedded credentials, connection-string passwords or private keys. This is not a full Git-history secret audit. Never commit local environment files. Complete a dedicated history scan before making either repository public; rotate any discovered credentials before publishing.
