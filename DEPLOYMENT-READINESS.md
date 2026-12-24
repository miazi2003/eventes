# Eventee payment operations

For hosting settings, environment variables, and Git split instructions, see [Deployment setup](DEPLOYMENT-SETUP.md).

## Reliable background processing

Booking and event requests release expired holds when relevant. Verified Stripe webhooks and booking status requests drive payment reconciliation. The protected daily cron sweeps idle records in bounded batches. Monitor missed cron runs, webhook failures, old pending bookings, and records flagged needsAttention or manual_review. The daily timer cannot guarantee a refund retry within the idempotency window. Use booking status refresh, an admin refund check, or the reconciliation command when an attempt needs prompt attention.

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

Keep each application's own lockfile and environment example. Keep local environment files and credentials out of Git. Review Git history for secrets before publishing and rotate any exposed credentials.
