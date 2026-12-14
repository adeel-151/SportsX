# SportX Frontend

Responsive React 19 + Vite web client for the SportX sports-equipment marketplace. It talks only to the real Express REST API (see `../docs/Technical-Documentation.md` for the endpoint inventory); no mocked API responses ship in this app.

## Commands

Run from the repository root (npm workspaces):

| Command | Purpose |
|---|---|
| `npm run dev:frontend` | Start Vite dev server (proxies `/api` and `/uploads` to `http://localhost:5000`) |
| `npm run lint --workspace frontend` | Oxlint (0 errors required; advisory React warnings are tracked) |
| `npm test --workspace frontend` | Node test runner suites in `tests/` |
| `npm run build --workspace frontend` | Production build into `dist/` |

## Styling: Tailwind CSS v4 + the SportX design system

Tailwind v4 is active through `@tailwindcss/vite` in `vite.config.js`. The stylesheet entry `src/index.css`:

1. Imports the Tailwind **theme** and **utilities** layers granularly. Preflight is deliberately skipped so the existing SportX design system keeps owning element-level styling without baseline resets fighting it.
2. Declares SportX palette/animation tokens in an `@theme` block, so utilities such as `bg-sx-primary`, `text-sx-ink`, `border-sx-border`, and `animate-sx-skeleton` are first-class Tailwind utilities.
3. Keeps the legacy SportX design-system CSS as the component layer for existing screens.

New UI should be written Tailwind-first with the `sx-*` tokens. `src/components/Skeletons.jsx` is the reference implementation.

## Loading experience

- **Boot loader** — `index.html` renders an inline branded spinner before JavaScript loads; React replaces it on first render.
- **Session/route loader** — `src/components/Skeletons.jsx` exports `PageLoader`, used both for JWT-session hydration and as the `Suspense` fallback for lazy routes.
- **Route-level lazy loading** — every page except the marketplace landing screen is code-split via `React.lazy` in `src/App.jsx`, keeping the initial bundle to the shell plus the marketplace.
- **Skeleton loading everywhere** — catalog grids, seller hub stats/tables, orders tables, order details, messages inbox/threads, seller storefronts, reviews panels, admin moderation/analytics, profile report history, listing-edit forms, and product-dialog review blocks all render Tailwind skeletons (`role="status"` + `aria-label`) instead of bare text while data loads.

## Project layout

- `src/api/` — fetch client, JWT token storage, and one module per backend resource.
- `src/components/` — shell, dialogs, product cards, skeletons/loaders, admin analytics.
- `src/pages/` — marketplace, wishlist, seller hub/storefront/listing form, orders + detail, messages, profile, reviews, trust & safety, admin.
- `src/utils/formatters.js` — price/date/status formatting and the API-to-UI product mapper.

## CI/CD

Repository workflows live in `../.github/workflows/` (`ci.yml` runs lint, both test suites, and the production build on every push and pull request; `deploy.yml` ships the frontend to Vercel once `VERCEL_TOKEN`, `VERCEL_ORG_ID`, and `VERCEL_PROJECT_ID` secrets exist). The backend Render blueprint is `../render.yaml`.
