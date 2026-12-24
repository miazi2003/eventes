# Eventee client

See the [project README](../README.md) for setup, environment variables, roles, and verification. From this folder, copy `.env.example` to `.env.local`, set the Express `API_URL`, run `npm ci`, then run `npm run dev`.

`app/api/[...path]/route.ts` forwards same-origin browser requests to Express and keeps JWTs in server request memory. Public pages are under `app/events`. Protected booking and organizer layouts use `app/protected-page.tsx`. Shared controls, dialogs and skeletons live in `components/ui` and `app/loading-skeleton.tsx`.

The Events toolbar uses the same paginated API for all applied filters. Category suggestions use the first API page, and exact categories can also be entered directly. The homepage selects future events from the API. Organizer image links load directly in the browser, with an illustrative local photo as the fallback. See the [photo credits](public/images/README.md) and the [Google Sans license](app/fonts/google-sans-OFL.txt).

Checks from this folder are `npm run typecheck`, `npm run build`, and `npm test`.

For the Vercel origin and API rewrite settings, see [Deployment setup](../DEPLOYMENT-SETUP.md).
