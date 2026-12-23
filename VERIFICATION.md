# Verification

## Cleanup checks

Both production builds and both TypeScript checks passed. The client passed five tests for event role actions and redirect allowlists. The server passed eight tests for input validation, model constraints, payment rules, and webhook signature verification.

The Express integration harness passed against a newly named disposable MongoDB replica-set database. It checked role and block enforcement, title/category/price filtering with pagination, concurrent last-seat reservation, ownership and capacity, quantity changes, cancellation and deletion, expiry and seat release across an API restart, and exact-session logout.

The payment integration harness also passed against that disposable database with simulated Stripe responses. It checked checkout ownership, unresolved-checkout locks, concurrent and replayed fulfillment, and one idempotent refund for a late payment.

Chrome was unavailable during the cleanup. Browser interactions, Google OAuth, and real Stripe Checkout were not rerun. There is no lint command configured.

## Prior results and limitations

- The earlier Stripe test-mode API run created and reused a real Checkout Session, rejected an invalid HTTP webhook signature, expired the session, and accepted a replay of the same locally signed expiry delivery. That run did not enter a card or use a forwarded paid webhook.
- Prior disposable database runs passed concurrent/replayed paid fulfillment and a single late-payment refund with a simulated Stripe transport. Those runs did not exercise Stripe's real refund service.
- The project owner previously reported a confirmed and paid test Checkout and a matching paid admin record. This was user-reported. It did not isolate webhook delivery from recovery polling.
- OAuth and explicit account linking, real paid delivery and replay, interrupted Checkout, pending or failed real refunds, full checkout deadlines, and production ingress/cookie behavior still need end-to-end checks. The operator reconciliation command has been compiled but has not been exercised against Stripe.

## Repeat the checks

In each app, run `npm run typecheck`, `npm run build`, and `npm test`. To run integration scripts from `server`, build first and point `MONGODB_URI` at a dedicated disposable database on a replica set. The scripts remove their tracked fixtures, but the normal expiry worker can affect other records in the same database.

| Command | What it checks |
| --- | --- |
| `node integration-test.mjs` | Isolated Express API on port 4199, email sessions, roles, event and booking operations, and restart recovery |
| `node payment-integration-test.mjs` | Real MongoDB transactions with simulated Stripe responses for verification, replay, and refunds |
| `node local-stripe-check.mjs` | Express on port 4198 and real test-mode session creation, reuse, and locally signed expiry/replay. Requires test Stripe credentials and retains evidence after uncertain session creation |

## Browser and Stripe checklist

- At phone, tablet, and desktop widths, check navigation, event filters, dialogs, and the three dashboards. Check keyboard focus, loading states and errors. Filter links should keep the selected exact category, and search/filter changes should return to page one.
- Verify guest login returns to the intended event or eligible private destination. Verify organizer and admin visits to attendee booking pages are denied. Check refresh, logout revocation, blocked-user access and explicit Google linking with disposable accounts.
- Use the [Stripe test setup](server/README.md#stripe-test-setup). Complete a USD 1 booking for a test event tomorrow using Stripe test card `4242 4242 4242 4242`, a future expiry, and a test CVC. Check the listener and stored webhook receipt, because recovery polling can also confirm a payment.
- Replay a paid webhook through an authorized test endpoint or saved signed test request. Check that seats and payment counts do not increase. Leave Checkout or decline payment using `4000 0000 0000 0002`, then verify the same open session can resume.
- In a disposable fixture, finish a payment after the reservation has expired, and verify one refund workflow with no confirmation. Replay the webhook and restart the API. Follow the [operator runbook](DEPLOYMENT-READINESS.md) for uncertain sessions and manual refund handling.
