# Phase 2 review and remaining integration tests

## Latest database run — supersedes the pending status below

Using the configured disposable database, `server/integration-test.mjs` passed:

- MongoDB connectivity and a committed transaction.
- Two simultaneous last-seat API requests: one 201, one 409, reservedSeats exactly 1.
- Other-attendee booking read/update/cancel/delete denial and other-organizer event update/delete denial.
- Capacity reduction below held seats and event deletion with active bookings rejected.
- Quantity increase, over-capacity rejection, pending deletion rejection, cancellation, repeated-cancel rejection, terminal unpaid deletion, and event deletion after release.
- Expiration persisted while the API was stopped; restarting a real child API process released the seat. A second restart did not release twice. This used an accelerated persisted deadline, not a full 15-minute wait.
- Two sessions for one user: token A with cookie B rejected; logout A invalidated A while session B remained valid.

Both production builds, client typecheck, two backend validation tests and two redirect-helper tests passed. Redirect-helper tests verify event destinations and unsafe URL rejection; an actual browser login-to-event round trip remains untested. Google credentials were absent, so Google OAuth was skipped. Confirmed/paid/refunded mutation rejection was not included in this database run and remains a manual case. No application fix was required by the executed tests.

Run the harness from `server` with `npm run build` followed by `node integration-test.mjs`. It uses port 4199, creates uniquely named fixtures and deletes only its tracked fixtures afterward. It does call the application's normal expiration cleanup, which can process other expired reservations in this disposable database. Do not run against production. Credentials, cookies, JWTs and connection errors are suppressed. The initial sandboxed attempt stalled; the network-enabled run completed successfully.

Passed: server build (TypeScript), client typecheck and production build, two input-validation tests, and two safe-redirect tests. No lint configuration exists. Cancellation and permanent deletion now use separate endpoints, and deletion requires a terminal unpaid booking owned by the caller. No commits or pushes.

No `server/.env` or process `MONGODB_URI` was available. `mongod`, `mongosh` and `docker` were not found on PATH. The tests below were **not run**. Static review of transactions is not proof of database concurrency correctness.

## Setup

Use Atlas, or install MongoDB Community Server and mongosh. For a local test-only replica set, in PowerShell:

```powershell
New-Item -ItemType Directory -Force .mongo-test
mongod --replSet rs0 --bind_ip 127.0.0.1 --dbpath "$PWD/.mongo-test"
# In another terminal:
mongosh --eval 'rs.initiate()'
```

Use a disposable test database. Copy `server/.env.example` to `server/.env` and provide:

```text
MONGODB_URI=mongodb://127.0.0.1:27017/eventee_review?replicaSet=rs0
BETTER_AUTH_SECRET=<random-secret-at-least-32-characters>
BETTER_AUTH_URL=http://localhost:4000
CLIENT_URL=http://localhost:3000
PORT=4000
GOOGLE_CLIENT_ID=<only-required-for-Google-tests>
GOOGLE_CLIENT_SECRET=<only-required-for-Google-tests>
```

Copy `client/.env.example` to `client/.env.local`, with `API_URL=http://localhost:4000`. Run `npm run dev` in each application folder. Google callback: `http://localhost:4000/api/auth/callback/google`. Use localhost consistently. Credentials are not needed for email/password tests beyond the local app secret and database access.

## Database/browser checklist — all pending

Register an organizer and two attendees. Promote the organizer through Compass/mongosh using the profile userId and set role to organizer. Create a future one-seat event. Use separate browser profiles for attendees A and B.

1. **Last-seat race:** in both profiles submit `fetch('/api/private/bookings',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({eventId:'EVENT_ID',quantity:1})}).then(async r=>console.log(r.status,await r.json()))` at the same time. Expect one 201, one 409, exactly one pending booking, event reservedSeats 1. Repeat several times after cancellation.
2. **Quantity/cancel:** use a three-seat event, reserve one, PATCH `/api/private/bookings/BOOKING_ID` with `{quantity:2}`; expect reservedSeats 2. Try quantity 4; expect 409 and unchanged count. POST `/api/private/bookings/BOOKING_ID/cancel` with `{}`; expect cancelled and count 0. Repeating cancellation must not decrement again.
3. **Expiry/restart:** reserve, stop the API, set that booking's expiresAt to a past Date using Compass, restart. Within cleanup completion expect expired and count 0. Restart again: count remains 0. Also test an actual 15-minute hold without editing its timestamp.
4. **Capacity/deletion:** reserve two seats. Organizer updates capacity to one: expect 409; deletion with active hold: 409. Capacity two or larger succeeds. Cancel/expire the hold; deletion succeeds and event is hidden publicly while booking history can still resolve the retained event record.
5. **Ownership:** as attendee B, GET/PATCH/cancel attendee A's booking ID must fail without changes; DELETE also fails. A second organizer's PUT/DELETE of the first organizer's event must fail. Attendee requests to organizer APIs must return 403.
6. **CRUD/history:** DELETE a pending booking: 409. Cancel it, then DELETE: success and record removed. Delete an expired unpaid booking: success. In the disposable database set a record confirmed, paid or refunded: PATCH/cancel/DELETE must fail. Never use real payment records for this test.
7. **Multiple sessions:** sign into the same user in profiles A/B. Through direct backend `/api/auth/token`, obtain token A using cookie A and token B using cookie B (keep these only in your local test tools). Call backend `/api/private/me` with cookie A + Bearer A: success. Cookie B + Bearer A: 401. Log out A; cookie A + Bearer A: 401. Cookie B + Bearer B remains valid. Never paste tokens into chat or commits.
8. **Login redirect:** logged out, open `/events/EVENT_ID`, reserve, log in, expect return to that event without automatic booking submission. Submit again to book. Repeat with Google credentials. `/login?next=https://example.com`, `//example.com`, another role dashboard and malformed event IDs must fall back safely.

Until these pass, concurrency, expiration after restart, API ownership enforcement, real login redirects and multi-session logout remain unverified integration behavior. The transaction strategy requires a replica set and may temporarily understate availability while expired-booking cleanup catches up.
