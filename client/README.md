# Eventee client — Phase 1

Next.js App Router, TypeScript and Tailwind CSS. Requires Node.js 24, npm, and the running Express API (see the server repository README).

```sh
npm install
cp .env.example .env.local
npm run dev
```

PowerShell: `Copy-Item .env.example .env.local`. Visit `http://localhost:3000`.

The only environment variable is `API_URL=http://localhost:4000`, a server-only backend origin. MongoDB, Better Auth secrets and Google credentials belong exclusively in the server environment. The backend requires MongoDB and a random Better Auth secret before startup. Configure Google OAuth on the backend with callback `http://localhost:4000/api/auth/callback/google`, frontend origin `http://localhost:3000`, and consent-screen test users.

## Main files

- `app/page.tsx`: home.
- `app/auth-form.tsx`: email and Google registration/login UI, loading/errors, safe redirect selection.
- `app/login` and `app/register`: auth pages.
- `app/[role]/dashboard/page.tsx`: role dashboard; requests authorization before rendering role content, including on reload/direct navigation.
- `app/api/[...path]/route.ts`: same-origin server proxy; obtains JWTs in server memory and passes session cookies and JWTs to Express.
- `app/globals.css`: responsive styling and Tailwind import.

## Authentication decisions

Better Auth stores an HttpOnly session cookie in the browser. The Next.js server exchanges it for a short-lived Better Auth JWT while completing login and for subsequent private requests. JWTs stay in server request memory, avoiding localStorage and browser JavaScript exposure. The proxy strips session tokens from successful email responses and does not forward the JWT response header. Express verifies each JWT and the matching live session, then reads current role/blocked status from MongoDB. The backend remains the authority; frontend visibility is only presentation.

Logout calls Better Auth through the proxy, clears its cookie and invalidates the database session. JWT lifetime is five minutes, but this API rejects it immediately once its matching session is gone. Redirects allow only the user's exact role dashboard, preventing external URLs and unauthorized destinations. Unauthenticated direct visits preserve that intended path in the login query string. New users always become attendees. A trusted backend operator can create the first admin with `npm run admin -- registered-email` in the server folder; organizer changes and blocks use MongoDB until the later admin UI phase.

Run `npm run typecheck` and `npm run build` for checks. No lint tool is configured. For manual verification: register, log out, navigate directly to each dashboard, log back in, test Google, try external `next` URLs, change roles/block status in MongoDB and reload, and ensure logout prevents reuse of previous API credentials. The server README provides exact database commands and JWT verification steps. A running database and Google test credentials are required before claiming end-to-end authentication works.

Use localhost consistently. Production must use HTTPS and a reviewed same-site domain/cookie strategy; the local Google callback cookie behavior relies on the shared localhost hostname across ports.

The proxy checks the Origin header on POST requests in addition to Better Auth's trusted-origin checks. CORS allows only the configured client origin with credentials; CORS itself is not authorization. HttpOnly reduces token exposure to JavaScript, but does not make a site immune to XSS. The backend's own token endpoint remains available to session holders; the frontend proxy deliberately does not expose it.

Logout ends the current session. JWTs identify a user rather than a specific session, so another active session for that same user remains valid. Cookie-cache bypass is explicit on private Express requests so changes do not rely on cached session data.


## Phase 2

MongoDB must be a replica set: Atlas is suitable. For local development start MongoDB with `mongod --replSet rs0 --dbpath <existing-data-directory>`, run `mongosh --eval "rs.initiate()"` once, and use `mongodb://127.0.0.1:27017/eventee?replicaSet=rs0`. Standalone MongoDB cannot provide the required multi-document booking guarantees; there is no unsafe fallback. No new environment variables or packages.

Browse /events, search by title, filter by exact category, select date/price order, and paginate (10 per page). Organizer workspace: /organizer/events. Attendee history: /attendee/bookings. Details pages allow booking and quantity changes. Monetary amounts are integer USD cents; the form converts decimal text to cents, and the server accepts only bounded safe integers. Bookings keep their original unit price when event prices change.

Every private route verifies JWT, its exact session ID and live session, current role and blocked status. Event mutations filter by organizer ID. Booking access filters by attendee ID. Registration still cannot set privileges. Redirects additionally allow attendee /events/<24-character-hex-id> pages; other URLs fall back to the role dashboard. Session binding is implemented and typechecked, but multi-session logout has not been integration-tested.

A booking atomically increments the event's reservedSeats and creates a pending record in one transaction. Pending holds last 15 minutes or until the event begins, whichever is sooner. Quantity changes adjust only the difference and do not extend the deadline. Cancellation (DELETE) changes an unexpired pending booking to cancelled and releases seats, retaining history. Expiry changes pending to expired and releases seats in a transaction. Confirmed records are immutable through these APIs and count toward reservedSeats. There is no permanent booking deletion. Phase 2 never confirms bookings or collects payment.

A 30-second worker and public/booking reads clean expired records in batches of 200, using persisted deadlines. Startup also triggers cleanup. Delayed cleanup can temporarily understate availability but cannot oversell. Multiple workers safely compete using conditional status updates and transactions. Competing requests for the last seat write the same event document; MongoDB retries write conflicts, and the losing request gets a capacity conflict once no seat remains. Capacity updates use an atomic reservedSeats <= proposed capacity filter. Soft event deletion requires zero reserved seats and retains historical references. Concurrent deletion/capacity changes and booking writes serialize on the event document.

For Phase 3, a verified, idempotent Stripe webhook must transactionally change an eligible pending booking to confirmed without incrementing reservedSeats again. Late payment after expiry needs an explicit refund/re-reservation policy; no webhook exists yet.

Manual test (requires replica set): create an organizer with the Phase 1 database instructions, create a future one-seat event, then log in as two attendees in separate browser profiles. Submit one ticket simultaneously: exactly one booking should succeed, reservedSeats must be 1. Attempt quantity 2 and capacity reduction below 1: both fail. Try another organizer's edit/delete and another attendee's booking ID: neither may access it. Cancel the successful hold: count returns to 0. Reserve again, restart the API and wait 15 minutes: booking becomes expired and count returns to 0. Repeat simultaneous quantity increase/cancel/expiry operations and verify counts match active bookings. Confirm a test booking manually in MongoDB and verify update/cancel and event deletion fail. Check search + category + sort across pages, invalid IDs and inputs, blocked accounts, login return to event details, and logout across two sessions (token A with session B must fail). Google still requires test credentials. No database or credential-based end-to-end results are claimed.


## Phase 2 review: cancellation and deletion (current rules)

This section replaces the earlier statement that DELETE means cancellation. POST /api/private/bookings/:id/cancel cancels only the owner's unexpired pending unpaid booking and releases its seats transactionally. PATCH updates quantity under the same eligibility rules. DELETE /api/private/bookings/:id permanently deletes only the owner's cancelled or expired booking whose stored paymentStatus is explicitly unpaid. It never releases seats: cancellation/expiry must have done that already. Confirmed, paid and refunded records cannot be deleted. The details page offers cancellation and permanent deletion separately.

The paymentStatus field is a protective foundation, not payment integration. Existing pre-review records may lack it in MongoDB; permanent deletion safely refuses those records. Only after verifying a legacy booking has never had a payment should an operator explicitly mark its paymentStatus unpaid. Do not bulk-mark production records unpaid.

Before Stripe: use a verified webhook and unique payment/provider event IDs for idempotency. Serialize confirmation and expiration in transactions against the same booking/event. If a successful payment arrives after the reservation deadline or after seats have been released, do not confirm or silently reacquire seats: retain payment history and issue an idempotent refund (or a recorded refund-required state for retry/manual resolution). Record late payment even if the booking was deleted, using a separate durable payment/checkout record. Before creating any future checkout, mark the booking payment-in-progress and forbid permanent deletion until payment is definitively resolved. Never rely only on a browser success redirect. These payment records, states, refunds and webhooks are design requirements for Phase 3, not implemented functionality.

Review checks: both builds and TypeScript checks passed; two backend validation tests and two redirect tests passed. Run server tests after building with node --test dist/validation.test.js. Run client redirect tests on Node 24 with node --experimental-strip-types --test app/redirect.test.ts. The redirect helper is tested, but a real login round trip is not. No lint is configured. No MongoDB URI or local MongoDB/Docker executable was available, so database and session integration tests remain unrun.


## Google account linking

Automatic merging of existing accounts is disabled. Better Auth requires a signed-in sensitive session for POST /api/auth/link-social, a verified provider email (no trusted-provider bypass), and the same email as the signed-in user. Existing email/password users should log in with their password, open their role dashboard, select Link Google, and complete Google consent using the same email. Log out and use Continue with Google afterward. No users or booking records are merged or deleted. Errors return to /login with a readable linking instruction.

Manual tests: (1) With a Google email not already in the database, use Continue with Google and expect a new attendee. (2) For an existing password user, direct Google sign-in should show the linking instruction. Log in by password, link via dashboard, log out, and sign in with Google; expect the same user, role and bookings. (3) Choose a different Google email during linking: it must fail without changing existing accounts. (4) Try linking while logged out or with an old session: it must fail or require fresh login. (5) Reject Google consent and verify the error message. OAuth callback completion and Google identities were not tested automatically; both production builds passed.
