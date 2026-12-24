# Eventee Client

Eventee gives attendees one place to find events, reserve limited seats, and pay for tickets. It gives organizers a way to manage capacity and bookings, with an admin dashboard for account access and payment follow-up.

- [Live frontend](https://eventeeclient.vercel.app) · [Frontend repository](https://github.com/miazi2003/eventee_client)
- [Live API](https://eventee-server.vercel.app/health) · [Backend repository](https://github.com/miazi2003/eventee_server)

## Roles and features

| Role | Access |
| --- | --- |
| Guest | Browse, search, filter, sort, and view public events |
| Attendee | Reserve seats, change or cancel eligible bookings, pay in Stripe sandbox, and check booking history |
| Organizer | Manage owned events and capacity, see event bookings, and complete eligible paid bookings after the event starts |
| Admin | Manage roles and account access, and review payment and refund status |

Built with Next.js App Router, React, TypeScript, Tailwind CSS, and shadcn/ui-style components. The API uses Express, Better Auth, MongoDB/Mongoose, and Stripe. Both apps run on Vercel.

## Run locally

Use Node.js 24 and npm. Start the [backend](https://github.com/miazi2003/eventee_server) on port 4000 with a transaction-capable MongoDB database. In this frontend repository:

```sh
npm ci
cp .env.example .env.local
npm run dev
```

Use `Copy-Item .env.example .env.local` in PowerShell. Open `http://localhost:3000` and use that exact origin as the backend's `CLIENT_URL`.

```dotenv
API_URL=http://localhost:4000
# Optional locally. Set in Vercel Production to the exact frontend origin.
# APP_ORIGIN=https://eventeeclient.vercel.app
```

`API_URL` is server-only. In Vercel Production set it to `https://eventee-server.vercel.app` and set `APP_ORIGIN` to `https://eventeeclient.vercel.app`. The Next.js configuration forwards the Google callback, JWKS, and Stripe webhook paths to Express.

## Reviewer demo

Open the live frontend and browse events without signing in. To try attendee actions, register a disposable account, choose an upcoming event with tickets available, reserve a seat, and use a [Stripe sandbox card](https://docs.stripe.com/testing) at Checkout. Check the result in **My bookings**. For organizer or admin review, use role-specific demo credentials supplied privately by the project owner. Self-registration creates an attendee account.

## Authentication and booking flow

Better Auth handles email/password and Google sign-in and stores the session in an HttpOnly cookie. Production cookies are Secure and scoped to the frontend hostname. The Next.js API proxy uses the session cookie to obtain a short-lived JWT and sends it to Express as a bearer token. The JWT stays in server request memory, keeping it out of browser JavaScript and local storage. Express verifies the token and live session, then checks the current database role, account status, and record ownership.

The backend updates seat inventory and creates the booking in one MongoDB transaction. Concurrent requests contend on the same event record, and the capacity predicate prevents overselling. Stripe Checkout uses amounts stored by the backend. A signed webhook triggers a fresh check of Stripe's payment data before confirmation, and the booking page reads the resulting server state. Repeated webhook events and retries are handled with a durable payment record and idempotency keys.

## Checks

```sh
npm test
npm run typecheck
npm run build
```

See the [photo credits](public/images/README.md) and [Google Sans license](app/fonts/google-sans-OFL.txt).
