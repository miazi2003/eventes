# Eventee UI redesign

## Current direction

The latest pass follows the supplied concert-and-sports reference: midnight backgrounds, violet surfaces, bright purple actions, lilac headings, a large concert-photo hero, category tiles, image-led event cards, and a compact footer. It replaces the earlier cream theme and abstract gathering artwork. Forms, bookings, and role dashboards share the new dark tokens.

Colors live at the top of `app/globals.css`: background `#070913`, foreground `#F7F4FC`, purple `#8628DD`, accent `#C48AFF`, violet surface `#171026`, muted text `#B9AFCB`. Trebuchet headings and system body text use local font fallbacks. The hero deliberately follows the reference's centered white/lilac headline; content and forms remain left aligned.

The reference's invented statistics, membership subscription, discounts, and Discord features were not added. Authentication, ownership, capacity, expiration, cancellation, deletion, Stripe verification, API contracts, and backend source retain their existing behavior.

## Simple implementation

- `app/page.tsx`: photo hero, two category links, real upcoming events, three booking steps, and account invitation. Plain JSX; no animation library or new state manager.
- `app/event-card.tsx`: shared card for home and browsing, with title, category, date, location, seats, price, and a full-card event link.
- `app/event-images.ts`: one small category-to-photo function. No image uploads or event-schema changes. Photos are explicitly labeled illustrative.
- `app/upcoming-events.tsx`: existing API-driven event loading and loading/empty/error states, with updated headings.
- `app/events/page.tsx`: reads supported filters from the URL so homepage category links work. Search, sorting, and pagination remain server-driven. Category matching is exact, including case; the tiles use Music and Sports. If no matching records exist, the normal empty state appears.
- `app/events/[id]/page.tsx`: category photo above the existing event facts and reservation form. Quantity validation and payment/reservation actions retain their existing logic.
- `app/globals.css`: one shared stylesheet, organized by shell, controls, home, cards, booking, dashboards, and responsive rules. The old cream theme and obsolete illustration CSS were replaced rather than layered beneath overrides.
- `app/layout.tsx` and `app/navigation.tsx`: footer, photo credit, Home link, role navigation, and existing mobile menu.

The existing locally owned shadcn-style Button, Input, Card, CardContent, and Badge remain. Button uses actual Radix Slot and class-variance-authority; the helper uses clsx/tailwind-merge. No dependencies were added. Fields remain native inputs, selects, checkboxes, and textarea.

## Images

Five curated Pexels photographs are stored in `public/images`, so image delivery does not depend on third-party URLs. `next/image` supplies responsive sizing, optimization, lazy loading, and priority loading for the hero. These are stock category illustrations, never claimed to depict the actual database events. See `public/images/README.md` for photographers, original source links, and the license link.

## Real data

`app/upcoming-events.tsx` requests `/api/events?sort=date&page=...` through the existing API helper and Next.js proxy. It walks pages until it has six future events or reaches the end, then passes the actual records to EventCard. There are no hardcoded event records or fallback dashboard statistics. With a small database, fewer cards appear; featured concert/sports lists are not fabricated to fill the reference layout.

## Verification

Passed in this pass:

- Next.js production build, including TypeScript validation.
- All four existing redirect tests.
- HTTP 200 for home, category-filter page shell, login, attendee booking page shell, all five local JPEG files, and the live public events endpoint.
- Image optimization endpoint checked for local card and hero assets.

The existing multiple-lockfile and Node test module-type warnings are non-blocking. The system Node launcher is misconfigured, so checks use the already installed Node 24 executable directly. No backend source changed, and data-mutating integration scripts were not run. No database records were manually edited. Existing event API reads retain their normal server-side expiration housekeeping. No commits, pushes, or deployment.

Both browser and native computer connections are unavailable. Page-shell HTTP checks do not execute client hydration. No screenshots, viewport measurements, or keyboard interactions could be verified. Email/Google login, account linking, authenticated booking/admin/organizer actions, Stripe Checkout, and webhooks were not retested.

## Manual checklist

1. Inspect home, filters, cards, event details, forms, bookings, and dashboards at 375px, 768px, and 1440px. Check image crops, text contrast, mobile menu, and horizontal overflow.
2. Tab through the skip link, navigation, category tiles, event cards, controls, and actions. Check visible focus and error/status announcements.
3. Verify homepage category links prefill the listing filter. Test search, exact category, sort, pagination, empty results, and backend errors using real records.
4. Log in as each role and verify actual statistics, history, event management, admin controls, and Google connection/linking.
5. In a disposable test workflow, reserve/update/cancel, verify expiration/deletion rules, complete Stripe test Checkout, and check server-verified payment state. Test cancelled Checkout and delayed webhooks separately.

## Shared skeleton loading

`app/loading-skeleton.tsx` now supplies lightweight card-grid, detail, list, dashboard, form, and account placeholders. Page fetches show these while pending and retain their existing error/empty messages after completion. Protected pages show no private content until their existing access checks succeed. Dashboard data remains behind its skeleton until the initial overview/admin requests settle. Action buttons retain their disabled/progress feedback during saves and checkout rather than hiding an in-progress form.

The shared component has one accessible loading message, hides decorative blocks from assistive technology, uses existing responsive layouts, and disables pulsing with reduced-motion preferences. Route-specific `loading.tsx` files cover navigation fallbacks; client loading state covers subsequent API requests. No dependency was added.

Validation: TypeScript, production build, four redirect tests, and page-shell HTTP checks for the expected card/detail/list/dashboard skeleton variants passed. Browser hydration, slow-network transitions, authenticated flows, keyboard behavior, and screenshots remain unverified because browser access is unavailable.

## Optional event image links

The create/edit form now has an optional Event image link field. The additive `imageUrl` property is included in the frontend event type, request validation, and MongoDB event schema. Existing routes automatically save and return it through their existing event input and model logic. No migration is needed for events without the field. Omitted API fields preserve an existing image on update; an empty string clears it.

The server trims input, accepts only absolute HTTPS URLs without embedded credentials, and limits links to 2048 characters. The API does not fetch or verify the remote image. `app/event-image.tsx` renders organizer links directly in the browser with no referrer, and falls back to the existing local category image when missing or when loading fails. Only fallback photos carry the illustrative-photo label. Local stock photos retain Next.js optimization; organizer URLs skip server image optimization. No remote-host wildcard or upload feature was added.

Validation: backend TypeScript build and all eight backend unit tests passed, including image-link validation, omission/clearing, and schema retention. Frontend production build (including TypeScript) and four redirect tests also passed. No database records were created or edited during verification. Browser create/edit submission and remote-image failure behavior still need manual testing.
