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

## Styling: Tailwind CSS v3 + the SportX design system

Tailwind CSS 3 is processed by PostCSS (`postcss.config.js`) and configured in `tailwind.config.js`. `src/index.css` loads the Tailwind base, component, and utility layers; Preflight is disabled so untouched secondary screens retain their existing baseline styles. SportX palette and typography tokens are extended in the Tailwind config. The marketplace, shared shell, and product cards use the component layer in `src/marketplace.css`, with responsive utilities and the existing SportX palette. Legacy styles remain for screens that have not yet been migrated.

New UI should use Tailwind utilities and the `sx-*` tokens. `src/components/Skeletons.jsx` is the reference for utility-first markup.

## Loading experience

- **Boot loader** — `index.html` renders an inline branded spinner before JavaScript loads; React replaces it on first render.
- **Session/route loader** — `src/components/Skeletons.jsx` exports `PageLoader`, used both for JWT-session hydration and as the `Suspense` fallback for lazy routes.
- **Route-level lazy loading** — every page except the marketplace landing screen is code-split via `React.lazy` in `src/App.jsx`, keeping the initial bundle to the shell plus the marketplace.
- **Skeleton loading everywhere** — catalog grids, seller hub stats/tables, orders tables, order details, messages inbox/threads, seller storefronts, reviews panels, admin moderation/analytics, profile report history, listing-edit forms, and product-dialog review blocks all render Tailwind skeletons (`role="status"` + `aria-label`) instead of bare text while data loads.

## Project layout

- `src/api/` — fetch client, JWT token storage, and one module per backend resource.
- `src/components/` — shell, dialogs, product cards, skeletons/loaders, admin analytics.
- `src/pages/` — marketplace home and dedicated `/shop` browse view (shared catalog/search/filters/product cards), wishlist, seller hub/storefront/listing form, orders + detail, messages, profile, reviews, trust & safety, admin.
- `src/utils/formatters.js` — price/date/status formatting and the API-to-UI product mapper.

## CI/CD

Repository workflows live in `../.github/workflows/` (`ci.yml` runs lint, both test suites, and the production build on every push and pull request). Vercel is connected directly to this GitHub repository: pushes to the configured `frontend` production branch create production deployments, while other branches create previews. The backend Render blueprint is `../render.yaml`.
