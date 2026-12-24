# Eventee

Eventee helps people find events and buy tickets without overselling limited seats. Organizers publish and manage events, and admins manage access and inspect payments.

| Role | What they can do |
| --- | --- |
| Guest | Browse, search, filter, and view public events |
| Attendee | Reserve seats, edit or cancel eligible reservations, pay through Stripe test Checkout, and see booking history |
| Organizer | Create, edit, and delete eligible owned events, review bookings, and complete eligible paid bookings |
| Admin | Change roles, block or unblock accounts, and inspect payments and refund status |

The client uses Next.js App Router, React, TypeScript, Tailwind CSS, and shadcn/ui components. The server uses Express, TypeScript, MongoDB/Mongoose, Better Auth, and Stripe. USD amounts are stored as integer cents. The illustrated category photos and font carry their original attribution in the client.

## Run locally

Use Node.js 24, npm, and a MongoDB replica set. Atlas is supported. For a local replica set, start MongoDB with `mongod --replSet rs0 --dbpath <existing-directory>`, then initialize it with `mongosh --eval "rs.initiate()"`.

1. In `server`, copy `.env.example` to `.env`, fill in the settings below, then run `npm ci` and `npm run dev`.
2. In `client`, copy `.env.example` to `.env.local`, then run `npm ci` and `npm run dev`.
3. Open `http://localhost:3000`. Use the same hostname consistently and update the configured origins if you change ports.

Each app has its own manifest and lockfile. Run `npm run build` and `npm start` in the corresponding folder for a production build and start.

| Variable | Where | Purpose |
| --- | --- | --- |
| `API_URL` | client | Server-only Express URL, usually `http://localhost:4000` |
| `PORT` | server | Express port. Defaults to `4000` |
| `MONGODB_URI` | server | Replica-set connection string including the database name |
| `BETTER_AUTH_SECRET` | server | Random secret of at least 32 characters |
| `BETTER_AUTH_URL` | server | Public Better Auth origin, usually `http://localhost:4000` locally |
| `CLIENT_URL` | server | Exact frontend origin, usually `http://localhost:3000` |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | server | Optional Google OAuth web credentials. Register `http://localhost:4000/api/auth/callback/google` and configure consent test users |
| `STRIPE_SECRET_KEY` | server | Stripe test-mode secret key |
| `STRIPE_WEBHOOK_SECRET` | server | Signing secret for the Stripe endpoint or local listener |

For demo access, register the accounts you need. New accounts start as attendees. From `server`, a trusted operator can promote one registered account using `npm run admin -- <registered-email>`. Sign in as that account and use the admin page to assign the organizer role to a separate demo account. Use disposable accounts when sharing a demo.

## How authentication works

1. Better Auth handles login and sets an HttpOnly session cookie.
2. For a private request, the Next.js proxy exchanges that cookie for a short-lived JWT and forwards it to Express.
3. Express verifies the JWT and matches it to the exact live session. It reads the current role and blocked status from MongoDB. Route handlers then check the required role and record ownership.
4. The client uses the current user to choose which controls to render. The server decides access. After sign-in, redirects are limited to public event details and approved destinations for the account's role.

To link Google to an existing password account, sign in with the password, open Account connections, and choose **Link Google** using the same verified email. Matching email addresses alone do not link accounts.

## How booking and payment work

1. Reserving tickets updates seat inventory and creates the booking in one MongoDB transaction. Concurrent attempts for the last seat compete on the same event document, so a booking cannot commit past capacity.
2. An ordinary reservation holds seats for up to 15 minutes. Starting Stripe Checkout creates one durable payment attempt and extends the hold. See the [server guide](server/README.md) for deadlines, cancellation and retry rules.
3. The webhook verifies the signature, then the server retrieves and validates Stripe's Checkout Session and payment details. A transaction updates the booking, payment, and webhook receipt. The return URL only takes the attendee to the booking status page.
4. Booking and event requests release expired holds. Verified webhooks, booking status requests, and a protected daily cron reconcile persisted attempts using stable Stripe idempotency keys.

Enable card payments in a Stripe test account. Run the listener from the [server guide](server/README.md), put its signing secret in `server/.env`, and restart Express. See [Deployment setup](DEPLOYMENT-SETUP.md) for both Vercel projects, Atlas, and repository splitting. See the [operator runbook](DEPLOYMENT-READINESS.md) for payment recovery.

## Files to study before the interview

| File | Responsibility |
| --- | --- |
| [server/src/index.ts](server/src/index.ts) | Express setup, raw webhook ordering, common private middleware, and recovery timer |
| [server/src/auth.ts](server/src/auth.ts), [middleware.ts](server/src/middleware.ts) | Better Auth, identity linking, JWT and session checks, database roles |
| [server/src/routes.ts](server/src/routes.ts), [bookings.ts](server/src/bookings.ts) | Event queries, CRUD, capacity and ownership checks, and seat transactions |
| [server/src/payment-routes.ts](server/src/payment-routes.ts), [payments.ts](server/src/payments.ts), [payment-model.ts](server/src/payment-model.ts) | Stripe entry points, verification, persisted payment state and recovery |
| [server/src/dashboard-routes.ts](server/src/dashboard-routes.ts) | Role dashboards and admin management |
| [client/app/api/[...path]/route.ts](client/app/api/%5B...path%5D/route.ts), [current-user.tsx](client/app/current-user.tsx), [redirect.ts](client/app/redirect.ts) | Same-origin proxy, shared session state, and safe redirects |
| [client/app/events/page.tsx](client/app/events/page.tsx), [event details](client/app/events/%5Bid%5D/page.tsx), [booking details](client/app/attendee/bookings/%5Bid%5D/page.tsx) | Browse, reserve, and see verified payment status |

## Verification

Run `npm run typecheck`, `npm run build`, and `npm test` in each app. The server build compiles TypeScript, and its test command also builds before running tests. The cleanup passed both builds, both TypeScript checks, five client tests, eight server tests, and both disposable MongoDB integration harnesses. See [Verification](VERIFICATION.md) for coverage and limitations.
