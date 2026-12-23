# Eventee client

Eventee helps attendees discover events, reserve limited seats and pay through test-mode Checkout. Organizers manage their own events; admins manage users and inspect payments.

Features: email/password and Google authentication, role dashboards, event search/filter/sort/pagination, owned event/booking CRUD, transaction-backed seat holds, verified payments and durable refunds.

Design decision: reserve seats and write bookings in the same MongoDB transaction so two attendees cannot both obtain the last seat. Money uses integer USD cents to avoid floating-point rounding.

Next.js App Router, TypeScript, Tailwind. Requires Node.js 24/npm and the running server with a MongoDB replica set.

Copy .env.example to .env.local (PowerShell: Copy-Item .env.example .env.local). Set API_URL=http://localhost:4000, then npm install and npm run dev. Visit http://localhost:3000. Restart after environment changes. Optional AUTH_ORIGIN_DEBUG=true traces local method/path/origin/status only. Never put Stripe or Google secrets in NEXT_PUBLIC variables.

The frontend uses a same-origin Next.js API proxy. Better Auth's HttpOnly cookie stays in the browser; JWTs stay in server request memory. Private Express routes verify the JWT, exact live session and current database role/blocked status. Login returns only to safe role destinations or attendee event details. Google linking requires password login first for an existing account, then Link Google on the dashboard using the same verified Google email; already linked accounts show Google connected.

Browse /events, /events/:id, organizer /organizer/events, attendee /attendee/bookings and each /<role>/dashboard. app/navigation.tsx shows authenticated dashboard/logout links. app/dashboard-data.tsx loads role-specific stats/history/admin tools. app/attendee/bookings/[id]/page.tsx starts hosted Stripe Checkout and reads actual status afterward. app/api/[...path]/route.ts is the server-only token proxy. Loading and error states do not grant authorization.

Stripe setup is entirely in the server .env: STRIPE_SECRET_KEY (test key), STRIPE_WEBHOOK_SECRET, CLIENT_URL, plus the existing MongoDB/Better Auth settings. No client Stripe SDK or publishable key is needed. Follow the server README for the Stripe CLI listener and Google credentials. First admin: register, then a trusted database operator runs npm run admin -- registered-email in the server folder. No public admin creation endpoint exists.

## Phase 3: payment and status rules

Currency is USD; all database amounts are integer cents. The server owns quantity, unit price, amount and identity. Only the booking owner in attendee role can start checkout. Checkout totals must be at least 50 cents and at most 99,999,999 cents. Zero-price events can still be browsed/reserved but are not payable in this phase.

An ordinary pending booking holds seats for 15 minutes. Starting checkout requires an event at least 36 minutes away and extends the hold once: Stripe expires after 31 minutes, MongoDB after 33 minutes. Stripe requires at least 30 minutes at creation. The extra minute permits immediate creation retries; if the fixed session deadline is now less than 30 minutes away and the session ID was never saved, recovery stops for operator review instead of risking a second session. There is deliberately one checkout attempt per booking. After an ended attempt, create a new booking, after the previous hold is released.

Starting checkout sets paymentStatus=checkout and permanently sets checkoutStarted. Quantity edits/cancellation are then blocked; permanent deletion is forbidden for every booking that ever started checkout. Returning through Stripe's Cancel link does not cancel or release the reservation; the same session can be resumed until expiry. A card decline is recorded, and Stripe allows another attempt in that same session. Delayed methods are not enabled: Checkout uses the current SDK's allowed_payment_method_types=['card'] filter. Enable card payments in your Stripe test account.

Payment states: creating -> open -> paid, or expired. A late paid session goes to refund_required -> refund_pending -> refunded. Uncertain or terminal failures go to manual_review with needsAttention=true. Booking states: pending -> confirmed only after server verification, pending -> cancelled before checkout, pending -> expired on deadline, and confirmed -> completed by the owning organizer after the event starts. Completion keeps paid status and seats counted. Pending checkout records cannot be edited even after a browser redirect. Paid/confirmed/completed/refunded history cannot be deleted through attendee APIs.

The raw-body POST /webhooks/stripe route is registered before JSON parsing. Stripe's SDK verifies the signature. Relevant Checkout notifications trigger a fresh server-side retrieval of the Session and expanded PaymentIntent; session IDs, metadata, booking ID, amount, USD currency, test mode and successful payment are checked. A browser success URL only displays database state. A periodic recovery poll uses the same server-side verification when webhook delivery was interrupted; it does not trust the browser.

MongoDB transactions commit booking, payment and receipt changes together. A unique payment bookingId permits one attempt; unique event receipts and state checks make duplicate/concurrent deliveries safe. Confirmation never increments reservedSeats again. Expiration and confirmation write the same booking, so transaction retries resolve races. No Stripe calls occur inside retriable transaction callbacks.

Session creation and refunds use stable per-payment Stripe idempotency keys and saved parameters. Startup and a 30-second worker recover up to 50 oldest checked active records per pass. If payment arrives after seats expire or the event is unavailable, it is never confirmed: record the successful payment, release any remaining hold transactionally, and request a full refund. Transient refund errors remain refund_required and retry automatically; pending refunds are polled. Admins can also Retry/check refund. Failed/canceled refunds or uncertainty beyond 23 hours require manual review: Stripe may discard idempotency keys after 24 hours, so the application never blindly repeats an uncertain old refund. Inspect the saved session/intent/refund identifiers in the admin page and Stripe test Dashboard before a manual refund. Do not reset state, delete payment records or invent another key. Manual Stripe refunds outside this workflow are not synchronized automatically; operators must reconcile them before relying on booking status.

## Dashboards and permissions

Attendee dashboard shows own history and status counts. Organizer dashboard links to own events, lists bookings for own events, and allows completion only for own paid bookings after event start. Admin dashboard lists users and payments, counts records needing attention, and changes roles/blocks. All private APIs retain JWT signature/expiry/issuer/audience, exact live-session-ID checks and current database role/block checks. Public registration cannot grant privileges.

Admins cannot demote or block themselves. Updates also transactionally write the actor's active admin profile; two admins cannot concurrently demote each other and remove all active admins. This protects application actions, not manual database edits. First admin: register, then run npm run admin -- registered-email from the server folder. Keep database access private.

## Payment test checklist

1. Use only a disposable MongoDB replica set and Stripe test/sandbox account. Create an organizer, an event tomorrow with a USD 1 ticket, and an attendee booking. Open booking details, Pay with Stripe, and use test card 4242 4242 4242 4242, any future expiry and test CVC. Never use a real card. Forward webhooks locally. Expect confirmed/paid from the database; the return URL itself changes nothing.
2. Replay the same checkout.session.completed notification in Stripe Dashboard/CLI, including concurrent deliveries. Expect one Payment, one confirmation and unchanged seat count. Restart the API between payment and delivery and check recovery.
3. Send unsigned JSON to /webhooks/stripe: expect 400. Try someone else's booking checkout: denied. While checkout is open, try quantity/cancel/delete: denied. Cancel at Stripe and resume from booking details: same session.
4. Use decline test card 4000 0000 0000 0002. Expect an error in Stripe and an unresolved open checkout (retry same session), then failed/expired booking after the deadline without double-release.
5. For a late-payment test in a disposable fixture only, move the reservation deadline into the past, allow cleanup to release it, then finish the still-open test Checkout. Expect expired booking and one full refund workflow, never confirmation. Replay webhook and restart: no second refund. Simulate network loss after refund submission; replay within key window recovers the same refund. Inspect pending/failed/manual_review records in admin.
6. Try admin APIs as attendee/organizer: 403. Try self-demotion/block as admin: 409. Block another user and verify their next protected request is denied. Try completing another organizer's booking: denied.

Automated checks: server npm run build then node --test dist/validation.test.js dist/payment-rules.test.js; client npm run typecheck, npm run build, and node --experimental-strip-types --test app/redirect.test.ts. Server node integration-test.mjs uses the disposable database and starts its own API on port 4199. Server node payment-integration-test.mjs uses real MongoDB transactions with a simulated Stripe transport; it is not an end-to-end Stripe test. These scripts delete only their tracked fixtures; normal expiry cleanup can process expired reservations elsewhere in the same test database. Never point them at production.

No lint tool is configured. Real Stripe Checkout, forwarding, browser redirect and refunds need credentials and manual verification. There is no deployment, live mode, tax, discount, multi-currency, customer dispute handling or post-event refund UI. Boundless admin lists suit this small assessment; add pagination and monitoring before production.


## Readiness updates

Protected attendee/organizer layouts wait for role authorization before showing management content. Login preserves exact allowed booking-history/details and organizer-event destinations; arbitrary query strings, external links and malformed paths are rejected. Event forms reject past dates, and models enforce whole-number price/capacity/quantity bounds alongside route validation. Mongoose casts input types, so HTTP validation remains the authority for rejecting numeric strings. Atomic capacity updates retain their database predicates because ordinary update validators do not validate $inc.

The workspace DEPLOYMENT-READINESS.md contains the concrete same-origin gateway/hosting plan, environment settings, worker monitoring requirements, payment-session reconciliation command and external-refund limitations. Keep a copy of that runbook with the server when splitting repositories later. Root and application lockfiles were left intact pending confirmation of the root tooling purpose.
