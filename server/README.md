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
