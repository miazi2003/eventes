# Eventee API — Phase 1

Requires Node.js 24, npm, and MongoDB (local standalone or Atlas).

```sh
npm install
cp .env.example .env
npm run dev
```

On PowerShell use `Copy-Item .env.example .env`. Start a local MongoDB service or create an Atlas database user and allow your development IP. Supply its connection string in `MONGODB_URI`. Never commit `.env`.

## Environment

- `MONGODB_URI`: MongoDB connection string including database name.
- `BETTER_AUTH_SECRET`: generate a random secret of at least 32 characters; never use the example placeholder.
- `BETTER_AUTH_URL`: backend origin, locally `http://localhost:4000`.
- `CLIENT_URL`: trusted frontend origin, locally `http://localhost:3000`.
- `PORT`: API port (4000).
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`: optional until Google login is tested.

Create a Google Cloud OAuth web application, configure its consent screen and test users, and register exactly `http://localhost:4000/api/auth/callback/google` as a redirect URI. Use `http://localhost:3000` as the JavaScript origin. Google login remains unavailable until credentials are supplied.

## Authentication flow

1. The browser posts email credentials or a Google sign-in request to the Next.js proxy.
2. Better Auth handles password hashing, OAuth and database sessions. Its HttpOnly session cookie reaches the browser through the proxy (Google callbacks use the backend origin; localhost cookies share the hostname across ports).
3. Immediately after login the client calls `/api/private/me`. Next.js requests a five-minute JWT from Better Auth's supported `/api/auth/token` endpoint using the session cookie.
4. Next.js keeps that JWT only in server request memory and sends it as a Bearer token to Express. Nothing is stored in localStorage. Email response tokens and JWT response headers are removed by the proxy.
5. Express verifies the JWT signature through Better Auth's JWKS, expiration, subject, issuer and audience. It also checks the live database session and matches its user to the JWT subject.
6. A Mongoose profile stores current role and blocked status. New profiles always default to attendee; public request fields cannot set privileges. Every private request rereads this profile. Exact-role middleware protects each dashboard endpoint (admins do not implicitly inherit organizer or attendee access).
7. Logout deletes the Better Auth session. Even an otherwise unexpired JWT cannot access this API without its matching live session. JWTs expire after five minutes; a valid session can obtain another. Session lifetime uses Better Auth defaults; no cookie session cache is enabled.

The JWT is issued during login completion rather than embedded in the credential response. It supplements the Better Auth session; it does not replace it. Keeping a session check makes logout take effect on subsequent requests, at the cost of database lookups. The JWT is bound to a user, not a particular session: another valid session for that same user can still use it until expiry. Logout ends the current session, not all of the user's sessions or requests already in progress.

The admin script normalizes the email, closes its database connection on success or failure, and preserves existing blocked status. Promotion and unblocking are separate decisions.

## Files and routes

- `src/auth.ts`: Mongo connection, Better Auth, JWT plugin, application profile model.
- `src/index.ts`: Express setup, CORS and private routes.
- `src/middleware.ts`: JWT verification, live session check, current profile lookup and reusable role middleware.
- `src/admin.ts`: local admin bootstrap, never an HTTP endpoint.
- `GET /health`: readiness after database startup.
- `/api/auth/*`: Better Auth endpoints.
- `GET /api/private/me`: current authorized user.
- `GET /api/private/attendee`, `/organizer`, `/admin`: exact-role demonstrations.

Register your account, then run `npm run admin -- your-email@example.com` from this folder with the same `.env`. Only a trusted operator with database access should run this command. Profiles are created on first private request or by this script. To change a role or block a user, use mongosh/Compass in the same database:

```js
db.profiles.updateOne({userId: 'COPY_USER_ID_FROM_ME'}, {$set: {role: 'organizer'}})
db.profiles.updateOne({userId: 'COPY_USER_ID_FROM_ME'}, {$set: {blocked: true}})
```

Use `role: 'attendee'` or `blocked: false` to reverse these changes. Deleting a profile resets it to attendee on next access; manage access through role and blocked fields instead.

## Verification

Run `npm run build` for TypeScript checking and compilation. Start both applications using their READMEs, then:

1. Register with email/password; verify attendee dashboard. Inspect browser storage: session cookie must be HttpOnly; no JWT in localStorage or browser JSON responses.
2. Log out; open `/attendee/dashboard` directly and reload. Expect login with `next=/attendee/dashboard`. Log in and verify return.
3. Try a wrong password, duplicate email, and invalid email; expect errors without a dashboard.
4. Sign in with Google using a configured test account; verify login completion and attendee role.
5. Visit `/organizer/dashboard` as attendee; expect denial and no organizer content. Change role in MongoDB, reload, and verify access changes immediately. Repeat for admin using the bootstrap script.
6. Set blocked true while logged in; private APIs must return 403. Unblock and retry.
7. `curl http://localhost:4000/api/private/me` must return 401. With an authenticated test session cookie, obtain a test JWT directly from backend `/api/auth/token`; send both cookie and Bearer token to a private endpoint. Valid credentials should pass; missing JWT, malformed JWT, expired JWT, or a token with a different issuer/audience must fail. Use established JWT libraries and separate test configuration for issuer/audience cases.
8. Log out, then retry the previous JWT and cookie; expect 401 even before JWT expiry.
9. Try `/login?next=https://example.com` and another role's dashboard as next; login must go only to the current role's dashboard.

No external database or Google credentials are included. End-to-end authentication needs those services and manual verification. Production requires HTTPS, a same-site frontend/backend domain strategy (or reverse proxy), and deployment-specific cookie settings. This development setup uses localhost on both ports; do not mix localhost and 127.0.0.1 in browser URLs. Email verification, password reset, event CRUD, payments and admin UI are outside Phase 1.

Official integration references reviewed before implementation: [Express](https://better-auth.com/docs/integrations/express), [MongoDB](https://better-auth.com/docs/adapters/mongo), [Google](https://better-auth.com/docs/authentication/google), [JWT](https://better-auth.com/docs/plugins/jwt). Use the lockfile to reproduce the installed versions.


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
