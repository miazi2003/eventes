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
