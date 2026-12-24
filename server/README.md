# Eventee Server

Eventee's API lets attendees reserve limited event inventory and pay in Stripe sandbox. It coordinates concurrent bookings, keeps organizer records separate, and gives admins a way to review accounts and payment outcomes.

- [Live API health check](https://eventee-server.vercel.app/health) · [Backend repository](https://github.com/miazi2003/eventee_server)
- [Live frontend](https://eventeeclient.vercel.app) · [Frontend repository](https://github.com/miazi2003/eventee_client)

## Roles and features

| Role | Access |
| --- | --- |
| Guest | Public event list, search, category filters, sorting, pagination, and event details |
| Attendee | Create and manage eligible owned reservations, start Checkout, and view payment status |
| Organizer | Manage owned events and their bookings, and mark eligible paid bookings complete after the event starts |
| Admin | Manage roles and blocked accounts, and review payment records and refunds |

Built with Node.js, Express, TypeScript, MongoDB Atlas, Mongoose, Better Auth, jose, and Stripe. The Express app is exported for Vercel and has a separate local listener.

## Backend structure

```text
server/
  src/
    index.ts                 Express app exported for Vercel
    local.ts                 Local listener
    config/                  MongoDB connection and Better Auth configuration
    middlewares/             Authentication, authorization, ID validation, errors
    routes/index.ts          API router composition and the admin prefix guard
    modules/
      user/                  Profiles, connected accounts, admin user management
      event/                 Public event browsing and organizer event management
      booking/               Reservations, expiry, cancellation, and completion
      payment/               Checkout, webhooks, refunds, and scheduled recovery
      dashboard/             Role access checks and dashboard summaries
    scripts/                 Admin promotion and payment reconciliation commands
    tests/                   Unit tests
    utils/                   Shared validation and HTTP errors
  integration-test.mjs       HTTP and MongoDB transaction checks
  payment-integration-test.mjs  MongoDB checks with simulated Stripe responses
  local-stripe-check.mjs     Optional smoke check using Stripe sandbox
```

Start in `src/index.ts` for application-wide middleware order, then follow `src/routes/index.ts` to the relevant module. Route files map URLs to middleware and controllers. Controllers parse input and send HTTP responses. Services hold business rules, coordinated database operations, and transactions. Model files hold Mongoose schemas and indexes.

- **Authentication** flows from the browser cookie through the Next.js proxy to Better Auth. Find token issuance in `config/auth.ts`, live session and profile checks in `middlewares/authenticate.ts`, and exact-role checks in `middlewares/require-role.ts`. The app mounts Better Auth before JSON parsing and authenticates private requests before the API routers.
- **Bookings** enter through `modules/booking/booking.route.ts`. The controller validates input and the booking service reserves or releases seats in the same transaction as the booking change. Organizer completion verifies the booking is paid, the event has started, and the organizer owns it.
- **Payments** enter through `modules/payment/payment.route.ts`. The webhook route uses the raw body before the app's JSON parser. The controller checks the Stripe signature and passes the event to the payment service for verification, fulfillment, and refund handling. Booking detail and the protected cleanup endpoint both reuse the recovery function.

## Run locally

Use Node.js 24, npm, and a transaction-capable MongoDB replica set or Atlas database. In this backend repository:

```sh
npm ci
cp .env.example .env
npm run dev
```

Use `Copy-Item .env.example .env` in PowerShell. The API listens at `http://localhost:4000`. Start the [frontend repository](https://github.com/miazi2003/eventee_client) on port 3000 for the browser flow.

```dotenv
MONGODB_URI=mongodb://127.0.0.1:27017/eventee?replicaSet=rs0
BETTER_AUTH_SECRET=replace-with-a-unique-secret-of-at-least-32-characters
BETTER_AUTH_URL=http://localhost:4000
CLIENT_URL=http://localhost:3000
PORT=4000
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
STRIPE_SECRET_KEY=
STRIPE_WEBHOOK_SECRET=
CRON_SECRET=
```

Set the Google values to enable OAuth. Register `http://localhost:4000/api/auth/callback/google` for local development. For Vercel Production, set `BETTER_AUTH_URL` and `CLIENT_URL` to `https://eventeeclient.vercel.app`, use a TLS Atlas URI, and set the Google redirect URI to `https://eventeeclient.vercel.app/api/auth/callback/google`. `PORT` applies to the local listener. Set `CRON_SECRET` to a separate random value for the scheduled cleanup endpoint.

## Reviewer demo

Guests can browse the live site. Register a disposable attendee account to test booking and sandbox Checkout. Request organizer and admin demo credentials privately from the project owner. For your own isolated database, register an account, run `npm run admin -- <registered-email>` from this repository, and use the admin dashboard to assign a separate test account the organizer role.

## Sessions and JWTs

Better Auth sets an HttpOnly browser session cookie after email/password or Google login. Production cookies are Secure and scoped to the frontend host. The Next.js proxy uses this cookie to obtain a short-lived JWT for private API calls. That JWT stays in server request memory, which avoids exposing it to browser JavaScript or local storage. Express verifies the signature and claims, matches the exact live session, then checks the current MongoDB role and blocked status. Each protected operation checks its required role and ownership.

## Capacity and Stripe sandbox

A MongoDB transaction updates reserved seats and creates the booking together. A conditional capacity update prevents competing requests from both taking the last seat. Expiry changes booking status and releases seats in one transaction, so repeated cleanup cannot release the same hold twice.

The API creates Stripe Checkout from the stored price and quantity in integer USD cents. Stripe posts a signed webhook, which Express verifies against the raw request body. The API then retrieves and checks the Stripe Session and PaymentIntent before updating the booking, payment, and webhook receipt in one transaction. Stable idempotency keys protect retries. Verified late payments use the refund workflow. Booking status requests and a protected daily Vercel cron reconcile outstanding attempts.

For local testing, set a Stripe test secret key and run:

```sh
stripe listen --events checkout.session.completed,checkout.session.expired,checkout.session.async_payment_succeeded,checkout.session.async_payment_failed,payment_intent.payment_failed --forward-to localhost:4000/webhooks/stripe
```

Set the listener's signing secret as `STRIPE_WEBHOOK_SECRET` and restart the server. The hosted sandbox destination is `https://eventeeclient.vercel.app/webhooks/stripe` and uses its own signing secret. Use [Stripe test cards](https://docs.stripe.com/testing).

## Checks

```sh
npm test
npm run typecheck
npm run build
```

After building, set `MONGODB_URI` to a disposable replica-set database before running `node integration-test.mjs` and `node payment-integration-test.mjs`. The latter uses simulated Stripe responses. `npm start` starts the compiled local listener.
