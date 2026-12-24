# Eventee server

See the [project README](../README.md) for installation, environment variables, and demo accounts. From this folder, copy `.env.example` to `.env`, set the database and auth values, run `npm ci`, then run `npm run dev`.

## Stripe test setup

Enable card payments in your test account and configure the test secret key. Start the Stripe CLI listener:

```sh
stripe listen --events checkout.session.completed,checkout.session.expired,checkout.session.async_payment_succeeded,checkout.session.async_payment_failed,payment_intent.payment_failed --forward-to localhost:4000/webhooks/stripe
```

Set the listener's signing secret as `STRIPE_WEBHOOK_SECRET` and restart the API. Hosted Checkout does not need a client Stripe SDK or publishable key.

## Booking and payment rules

- Bookings initially hold seats for up to 15 minutes, capped at event start. Before checkout, attendees can update or cancel their own eligible pending bookings. Permanent deletion is limited to cancelled or expired unpaid records that never started checkout. Event deletion is soft and requires zero reserved seats.
- A checkout total must be USD 0.50–999,999.99 and the event must be at least 36 minutes away to start a new attempt. Zero-price tickets can be reserved. One checkout attempt per booking is persisted. The Stripe session expires after about 31 minutes and the booking hold after about 33 minutes.
- Checkout locks quantity, cancellation, and deletion. Leaving or declining Checkout can be followed by a retry in the same open session. Once the attempt ends, a new reservation is required.
- Stripe webhook handling re-fetches the Session and PaymentIntent and checks test mode, booking and payment references, amount, currency, and payment state. Receipt uniqueness, transactional updates, and state checks prevent duplicate fulfillment. Stripe calls run outside retriable transaction callbacks.
- An expired, cancelled, or unavailable reservation cannot be confirmed by a late payment. A verified late payment is routed to a full refund. Stable per-payment idempotency keys support safe retries. Booking status requests and a daily Vercel cron reconcile persisted payment attempts. Uncertain old attempts and terminal refund failures require review.
- An organizer can complete an owned, confirmed, paid booking after the event starts. Admins cannot demote or block themselves. The admin role update transaction also writes the acting admin record to protect against concurrent mutual demotion.

For Vercel settings and OAuth, see [Deployment setup](../DEPLOYMENT-SETUP.md). For uncertain checkout creation and refunds, see the [operator runbook](../DEPLOYMENT-READINESS.md). For isolated integration and Stripe test procedures, see [Verification](../VERIFICATION.md).
