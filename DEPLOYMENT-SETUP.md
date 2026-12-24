# Deploy Eventee as two Vercel projects

Use `https://YOUR-FRONTEND.vercel.app` as the canonical public site and `https://YOUR-BACKEND.vercel.app` as the Express origin. Substitute the exact production domains Vercel assigns. Keep URL settings as HTTPS origins without paths.

Next.js rewrites the Google callback, JWKS, and Stripe webhook paths to Express. Browser auth uses the frontend hostname, so the OAuth state and session cookies are host-only on that hostname. The Next.js API proxy still exchanges the session for a JWT server-side. Express verifies the configured public issuer, loads Better Auth's keys in process, and checks the live session and database role. [Next.js rewrites](https://nextjs.org/docs/app/api-reference/config/next-config-js/rewrites) · [Better Auth options](https://better-auth.com/docs/reference/options)

## Vercel backend

| Setting | Value |
| --- | --- |
| Framework Preset | Express |
| Root Directory | `server` in the current repo, or blank in the split backend repo |
| Node.js Version | `24.x` |
| Install Command | `npm ci --include=dev` |
| Build Command / Output Directory | Leave at framework defaults. Vercel bundles `src/index.ts` into a Node.js Function |
| Start Command / PORT | Leave unset. `npm start` and `PORT` apply to the standalone local listener |

The recognized entry is `src/index.ts`, which imports Express and exports the app. Locally, `npm run dev` starts `src/local.ts`. For a local compiled run use `npm run build` followed by `npm start`. [Vercel Express setup](https://vercel.com/docs/frameworks/backend/express)

| Backend Production variable | Value |
| --- | --- |
| `MONGODB_URI` | Atlas TLS connection URI with an explicit database name |
| `BETTER_AUTH_SECRET` | Stable random secret of at least 32 characters |
| `BETTER_AUTH_URL` | `https://YOUR-FRONTEND.vercel.app` |
| `CLIENT_URL` | Same frontend origin as `BETTER_AUTH_URL` |
| `GOOGLE_CLIENT_ID` | Google web OAuth client ID |
| `GOOGLE_CLIENT_SECRET` | Secret for that OAuth client |
| `STRIPE_SECRET_KEY` | Stripe test-mode secret key |
| `STRIPE_WEBHOOK_SECRET` | Hosted Stripe test destination signing secret |
| `CRON_SECRET` | Separate random secret of at least 16 characters for the daily cleanup job |

Vercel supplies production Node settings. Leave the backend deployment reachable from the frontend rewrite, API proxy, and Vercel Cron. The cron endpoint checks its bearer secret regardless of platform protection.

### MongoDB Atlas

Use a transaction-capable Atlas cluster and a dedicated database user with `readWrite` on the named Eventee database. Vercel Hobby uses dynamic outbound addresses and provides no fixed range to allowlist. For a disposable assessment database, `0.0.0.0/0` is an option if your Atlas network policy permits it. This admits connection attempts from any IPv4 address. Use TLS and a strong, unique, database-scoped credential. Avoid broadening the allowlist on an Atlas project containing sensitive databases. A restricted Atlas allowlist requires an approved network path, so that setup may not fit Hobby. [Atlas access requirements](https://www.mongodb.com/docs/atlas/connect-to-database-deployment/) · [Vercel outbound IPs](https://vercel.com/docs/networking/static-ips)

### Serverless cleanup

- Event and booking requests release expired holds in bounded batches. Creation and quantity changes check the relevant event before attempting the capacity transaction. Stored deadlines and transactional checks remain authoritative when no function is running.
- Verified Stripe webhooks handle fulfillment. Booking details and **Check payment status** reconcile that attendee's known attempt when eligible. MongoDB throttles repeated Stripe polls. Admin refund checks and the operator reconciliation command remain available.
- `server/vercel.json` invokes `GET /api/cron/cleanup` daily during the **03:00–03:59 UTC** window on Hobby. One run releases up to 50 expired holds and checks up to four eligible payment records. Idle backlogs and unattended refunds may require several runs or an operator. Hobby's daily job cannot guarantee payment retry windows. Uncertain old attempts go to manual review using the existing safety rules. The app has no production interval or background task that depends on a warm function. [Vercel Cron limits](https://vercel.com/docs/schedules/cron-jobs/usage-and-pricing) · [Payment operations](DEPLOYMENT-READINESS.md)

Recovery with no traffic depends on the scheduled call. If an unattended recovery needs to run sooner than the daily Hobby window, use a trusted scheduler or invoke the backend cleanup endpoint with `Authorization: Bearer <CRON_SECRET>` from a private operator environment. Keep that secret in the backend and the scheduler.

## Vercel frontend

| Setting | Value |
| --- | --- |
| Framework Preset | Next.js |
| Root Directory | `client` in the current repo, or blank in the split frontend repo |
| Node.js Version | `24.x` |
| Install Command | `npm ci --include=dev` |
| Build Command | `npm run build` |
| Output Directory | Next.js default |

Set `API_URL=https://YOUR-BACKEND.vercel.app` and `APP_ORIGIN=https://YOUR-FRONTEND.vercel.app` in the frontend **Production** environment. Redeploy after changing the backend origin because the rewrites are built into Next.js. Authenticated previews require their own matching canonical origins and backend configuration. [Vercel build settings](https://vercel.com/docs/builds/configure-a-build)

## Google OAuth

In Google Cloud, configure a **Web application** OAuth client.

- Authorized redirect URI: `https://YOUR-PROJECT.vercel.app/api/auth/callback/google`.
- Authorized JavaScript origin: `https://YOUR-PROJECT.vercel.app`.
- If the consent screen is in testing, add your demo accounts as test users.

Keep `http://localhost:4000/api/auth/callback/google` for the existing local flow, and use `http://localhost:3000` as the local JavaScript origin. If using a custom production domain, replace the Vercel hostname everywhere, including `APP_ORIGIN`, `CLIENT_URL`, and `BETTER_AUTH_URL`. [Better Auth Google setup](https://better-auth.com/docs/authentication/google)

## Stripe test webhook

In the **same Stripe test environment** as `STRIPE_SECRET_KEY`, create an event destination for `https://YOUR-PROJECT.vercel.app/webhooks/stripe`. Choose these events:

- `checkout.session.completed`
- `checkout.session.expired`
- `checkout.session.async_payment_succeeded`
- `checkout.session.async_payment_failed`
- `payment_intent.payment_failed`

Copy that destination's signing secret to the backend project's `STRIPE_WEBHOOK_SECRET`. Use the hosted destination's secret, which differs from the local Stripe CLI listener secret. Checkout supports card payments in test mode. The webhook reaches Express's raw body handler before JSON parsing. [Stripe webhook setup](https://docs.stripe.com/webhooks)

## Split the repository with history

You can deploy directly from the current repo using the root directories above. If you prefer two repositories, first review and commit the ready changes yourself. The split uses committed files only. In Git Bash, from the existing repository:

```sh
git subtree split --prefix=client -b eventee-client-history
git subtree split --prefix=server -b eventee-server-history
git clone --no-local --single-branch --branch eventee-client-history . ../eventee-client
git clone --no-local --single-branch --branch eventee-server-history . ../eventee-server
git -C ../eventee-client branch -m main
git -C ../eventee-server branch -m main
git -C ../eventee-client remote remove origin
git -C ../eventee-server remote remove origin
```

Inspect `git log --oneline` in each clone. The subtree operation preserves relevant changes and authorship with new commit hashes. Each folder becomes its repository root. Keep the parent repository's deployment and verification docs for reference, and copy them into the split repositories if you want standalone copies. Recreate local env files from the examples and configure hosted variables through each platform. When you create the two empty remote repositories, add their URLs as the new `origin` remotes and push `main` yourself.

## Checks after deployment

1. Open the backend project's `/health`, then browse the Vercel site and open `/api/auth/jwks`. The public `/api/auth/token` URL on Vercel should return 404.
2. Register or sign in on the canonical domain. In browser devtools verify a Secure, HttpOnly, host-only session cookie. Refresh a private dashboard, then log out and verify that private access is denied.
3. Check Google sign-in and explicit account linking. The callback must visit the Vercel hostname and return to the app.
4. Make one Stripe test booking, complete Checkout with a test card, and verify a 2xx delivery in Stripe plus confirmed/paid status in Eventee. Replay the test delivery and inspect the existing payment and seat counts. See [Verification](VERIFICATION.md) for the broader checklist.
5. Check the backend cron run history, function logs, and Stripe delivery failures. Inspect old pending bookings, `manual_review`, and `needsAttention`. Verify the backend cron path returns 401 without authorization.

