# Practical local checks — 2026-12-24

## Observed results

Passed both production builds, client TypeScript check, six backend unit/model tests and four safe redirect tests. No lint tool is configured.

Real Stripe test-mode API + disposable MongoDB + isolated API on port 4198:

- Invalid signature at the actual HTTP `/webhooks/stripe` endpoint: rejected with 400.
- Another user starting checkout: rejected.
- Created a real USD 1 test Checkout Session; a second start reused it.
- Quantity changes, cancellation and the deletion predicate rejected the unresolved checkout.
- Expired the real session through Stripe, then delivered a locally generated valid Stripe signature for its expiry notification to Express. The application independently retrieved the real Stripe session.
- Replayed that exact signed expiry delivery: HTTP 200 twice, one receipt/payment, zero seats held after release.

This was a **locally signed expiry test**, not a Stripe CLI-forwarded successful-payment notification. No card was entered, no successful charge was created and no actual refund was initiated. The session was left expired in Stripe test mode; tracked MongoDB fixtures were cleaned. `server/local-stripe-check.mjs` repeats this check. On an uncertain creation failure, it retains fixtures instead of deleting recovery evidence.

Existing real MongoDB/API regression harness passed transaction support, admin/wrong-role/block enforcement, combined browsing, simultaneous last-seat attempts, ownership, capacity/deletion, quantity/cancellation/deletion, deadline persistence and seat release across an API process restart, and independent multi-session logout.

Real MongoDB with **simulated Stripe responses** passed concurrent/replayed successful confirmation, unresolved-checkout locks, checkout ownership and one idempotent simulated refund after expiry. These do not demonstrate actual Stripe-paid delivery or refund behavior.

Browser automation was unavailable (browser host/native pipe unavailable). Consequently browser redirects, private-page gates and hard refreshes were not observed. The user's earlier successful card-payment report remains user-reported. No production behavior is established.

## Browser checklist

Run server/client with `npm run dev` in their folders. Use `http://localhost:3000` consistently. Use only disposable test accounts and bookings; substitute a booking ID visible in your own history.

1. Log out. Open `/attendee/bookings`. Expect login with the intended path; sign in as attendee and expect history. Hard-refresh and verify history loads after access checking.
2. Repeat for `/attendee/bookings/<your-booking-id>`. Expect return to that booking after login and correct data after hard refresh.
3. Log out; open `/organizer/events`. Sign in as organizer; expect management after access checking. Hard-refresh. Sign in as attendee instead and verify denial without the event form.
4. As organizer, open attendee booking pages; expect denial. As attendee, open `/admin/dashboard`; expect denial. Block the disposable account using a different admin session, then refresh its protected page; expect denial. Unblock it afterward.
5. Log out and visit `/login?next=https://example.com`, `/login?next=%2F%2Fexample.com`, `/login?next=%2Fadmin%2Fdashboard` as attendee, and `/login?next=%2Fattendee%2Fbookings%2Finvalid`. After login expect the attendee dashboard, never an external or unauthorized destination.

## Remaining real Stripe checks

Keep both apps running. In an authenticated Stripe CLI terminal run:

```sh
stripe listen --events checkout.session.completed,checkout.session.expired,payment_intent.payment_failed --forward-to localhost:4000/webhooks/stripe
```

Use the listener's signing secret in server `.env` and restart the API. Do not share it or complete CLI/event output.

1. **Paid delivery:** reserve a USD 1 ticket for a test event tomorrow and finish Checkout with Stripe test card `4242 4242 4242 4242`, future expiry and test CVC. Confirm the CLI delivery to `/webhooks/stripe` receives 200. Privately inspect `webhookreceipts` for the successful delivery and the corresponding payment: confirmed/paid alone could also come from recovery polling.
2. **Paid replay:** use the Stripe CLI's documented `stripe events resend <event-id> --webhook-endpoint=<registered-test-endpoint-id>` only for a reachable registered endpoint. A local listener is not that registered endpoint. For localhost, repeat the saved signed-request replay through a controlled test harness, or temporarily use an authorized test tunnel and register it. Never paste event payloads or identifiers into chat. Expect no extra payment, confirmation or seat increment. This remains pending; the executed expiry replay does not replace it.
3. **Cancel/decline:** cancel hosted Checkout, return to booking details, verify pending/checkout and an unchanged hold, then resume the same session. Use decline card `4000 0000 0000 0002`; expect Stripe rejection, no paid confirmation and safe retry of the same checkout. Wait for expiry to verify release.
4. **Late payment/refund:** on a uniquely tracked disposable fixture only, expire its MongoDB hold while the test Stripe session remains open, then complete that session. Expect no confirmation and one real refund workflow. Inspect Stripe refund status; replay/restart must not issue another refund. Do not edit unrelated bookings.
5. **Interrupted processing:** complete another disposable checkout while the API is stopped, then restart and inspect recovery/webhook retry. For uncertain session creation, follow `DEPLOYMENT-READINESS.md` and the reconciliation command; do not create replacement sessions or reset flags. These interruption and real-refund paths remain untested.

Before repository splitting/deployment: complete the essential browser and real paid-webhook/replay checks above, resolve the root lockfile purpose, secret-scan Git history, and verify the chosen production rewrite/cookie arrangement in staging. Pending/failed/external refunds and full-duration deadlines remain operational tests. No deploy, repository creation, commit or push was performed.
