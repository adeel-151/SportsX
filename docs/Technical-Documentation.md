# SportX Technical Documentation

**Document status:** Current implementation reference  
**Reviewed against source:** 17 December 2026
**Scope:** Responsive web marketplace + FastAPI AI recommendations & price estimation

This document describes the implementation in the repository. The historical scope and planning PDFs include Android and AI capabilities; the current v1 direction defers both. See [Week-by-Week Development Timeline](Week-by-Week-Development-Timeline.md) for the proposed delivery sequence.

## 1. Product and system scope

SportX is a sports-equipment marketplace. Buyers can browse and search active listings, save items, message sellers, place orders, and review completed transactions. Sellers can create and manage listings and respond to buyer conversations. Administrators manage categories, users, reports, and listing moderation.

The current implementation includes a React web client, an Express REST API, MongoDB persistence, and a Python FastAPI AI microservice. The FastAPI service (`ai-service/app/scoring.py` and `ai-service/app/nlp_vision.py`) provides weighted personalized equipment recommendations (from `UserInteraction` logs and wishlists), similar-gear scoring, natural-language query parsing (`POST /parse-search`), condition-adjusted PKR price estimation (`POST /estimate-price`), and equipment photo category classification (`POST /classify-image`), while Express (`backend/src/services/ai.service.js`) delegates to `AI_SERVICE_URL` when configured and falls back gracefully to deterministic in-process algorithms when offline or unset. Online card or wallet payments remain excluded from v1 (`meetup_cash` and `cod`).

## 2. Architecture

```mermaid
flowchart LR
  Browser[React and Vite web client] -->|JSON REST, Bearer JWT| API[Express API]
  Browser -->|Product image uploads| API
  API --> DB[(MongoDB via Mongoose)]
  API -->|Development / legacy assets| Files[Local product image storage]
  API -->|Production uploads| Cloud[Cloudinary image storage and CDN]
  API -. optional health keep-alive .-> Host[Render health URL]
  API -->|POST /recommendations, /similar-products, /estimate-price| AI[FastAPI AI service + deterministic fallback]
```

The browser calls the API through `frontend/src/api/client.js`. In development, Vite proxies `/api` and `/uploads` to `http://localhost:5000`. Production builds use `VITE_API_BASE_URL` when configured, otherwise the API client uses the production API URL defined in source.

The API connects to MongoDB through Mongoose. Product image uploads are decoded, validated, and normalized with Sharp before storage. Local development uses the backend uploads directory and `/uploads`; production can use Cloudinary, which returns optimized full-size image URLs and 640-by-640 listing thumbnails. Product records store both URLs and the provider public ID. The storage service also preserves local-file support for older records.

## 3. Repository layout

| Path | Responsibility |
|---|---|
| `frontend/src/App.jsx` | Hash-based route selection, session hydration, app-level state and dialogs |
| `frontend/src/pages/` | Marketplace, selling, seller hub/storefront, orders, messages, profile, reviews, safety, and admin screens |
| `frontend/src/components/` | Shared navigation, dialogs, product cards, icons, and admin analytics |
| `frontend/src/api/` | Fetch client, token handling, query-string helper, and API modules |
| `frontend/src/components/Skeletons.jsx` | Tailwind-based skeleton/loaders used by every loading state and lazy route fallback |
| `.github/workflows/` | CI workflow (lint, tests, build); frontend delivery is configured through Vercel Git integration |
| `render.yaml` | Render blueprint for continuous backend deployment |
| `backend/src/app.js` | Express middleware, health route, API route mounts, and error handlers |
| `backend/src/routes/` | HTTP method and authentication/role routing |
| `backend/src/controllers/` | Request validation and marketplace business logic |
| `backend/src/models/` | Mongoose schemas and indexes |
| `backend/src/middleware/` | Authentication, rate limiting, image upload, and error handling |
| `backend/src/services/storage.service.js` | Image validation, local/Cloudinary storage, deletion, and orphan cleanup |
| `backend/src/utils/` | JWT, product query, order workflow, validators, and analytics helpers |
| `ai-service/app/main.py` | FastAPI health endpoint; no inference routes are currently exposed |
| `docs/` | Project status, API/QA reports, manager demo guide, and technical planning |

## 4. Technology and runtime

| Layer | Implementation |
|---|---|
| Web | React 19, Vite 7, JavaScript ES modules, CSS |
| API | Node.js, Express 5 |
| Persistence | MongoDB with Mongoose 9 |
| Authentication | JWT (`jsonwebtoken`) and `bcryptjs` password hashing |
| Image processing and media | Multer memory uploads, Sharp decoding/re-encoding, Cloudinary image delivery when configured |
| AI service | Python 3, FastAPI, Uvicorn; health-only in current scope |

### Prerequisites

- Node.js 20.19+ or 22.12+
- Python 3.10+ for the optional health-only AI service
- A MongoDB instance for persistent API workflows

### Local setup

1. Install JavaScript dependencies from the repository root with `npm install`.
2. Copy `backend/.env.example` to `backend/.env` and set a MongoDB URI and a long random JWT secret. Keep the real `.env` file private and out of version control.
3. Start the web and API services with `npm run dev:all`; the root script starts the backend and Vite frontend. The backend defaults to port 5000 and Vite to port 5173.
4. The AI service is optional for current web workflows. Its requirements are in `ai-service/requirements.txt`. The root `dev:all` script starts it when `ai-service/.venv` exists; it currently provides health status only.

Useful repository commands:

| Command | Purpose |
|---|---|
| `npm run dev:all` | Start local frontend and backend services |
| `npm run dev:frontend` | Start Vite only |
| `npm run dev:backend` | Start the Express API only |
| `npm run build` | Build the frontend for production |
| `npm run test:all` | Run backend and frontend unit/API tests |
| `npm run test:e2e` | Build frontend preview and run Playwright browser E2E & responsive acceptance suite |
| `npm run seed:categories --workspace backend` | Seed sports categories |

### Environment configuration

| Variable | Service | Required | Purpose |
|---|---|---:|---|
| `PORT` | API | No | HTTP listen port; defaults to `5000` |
| `MONGODB_URI` | API | Yes | MongoDB connection URI; order and inventory transactions require Atlas or a configured replica set |
| `JWT_SECRET` | API | Yes | Secret used to sign and verify access tokens |
| `JWT_EXPIRES_IN` | API | No | Access token lifetime; defaults to `7d` |
| `FRONTEND_ORIGIN` | API | No | CORS allowlist origin; defaults to `http://localhost:5173` |
| `RENDER_EXTERNAL_URL` | API | No | Enables the best-effort Render health keep-alive helper |
| `TRUST_PROXY_HOPS` | API | No | Number of trusted reverse proxies; `1` on Render, `0` for local development |
| `IMAGE_STORAGE_PROVIDER` | API | No | `local` (default) or `cloudinary`; set to `cloudinary` only after its credentials are configured |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | API | Required for Cloudinary | Server-side credentials for signed uploads, deletion, and orphan cleanup |
| `VITE_API_BASE_URL` | Web build | No | Overrides the API base URL; blank uses the Vite proxy in development and the source default in production |
| `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` | API seeder | No | Optional initial administrator account values |
| `SEED_ADMIN_PASSWORD`, `SEED_SELLER_PASSWORD`, `SEED_BUYER_PASSWORD` | API seeder | No | Optional explicit passwords for demo-user seeding |
| `AI_SERVICE_URL` | API | No | Optional FastAPI base URL (e.g. `http://127.0.0.1:8000`); Express uses in-process fallback when unset or unreachable |
| `AI_SERVICE_API_KEY` | API & AI | No | Optional shared secret header (`X-AI-Service-Key`) between Express and FastAPI |

## 5. Data model

All application records use MongoDB ObjectIds and Mongoose timestamps unless noted otherwise.

| Model | Purpose and notable fields |
|---|---|
| `User` | Identity, email, password hash, role, account status, contact/location, aggregate rating, and token version. Password hash is excluded from standard selection and JSON output. |
| `Category` | Name, unique slug, optional parent category, icon, active flag, and sort order. |
| `Product` | Seller/category references, title, description, brand, PKR price, condition, quantity, location, images, listing status, optional AI metadata fields, views, and wishlist counts. |
| `Wishlist` | Unique user/product association. |
| `Conversation` | Product-linked buyer/seller thread, last message summary, and per-participant unread counts. |
| `Message` | Conversation, sender/receiver, product, message text, creation time, and read time. |
| `Order` | Order number, buyer/seller/product references, product snapshot, quantity, total, payment arrangement, shipping/meetup details, status, and status history. |
| `Review` | Completed-order reference, reviewer/reviewed user, product, integer rating 1–5, and comment. One reviewer can create one review per order. |
| `Report` | Reporter, product/user target, reason, details, review status, reviewer, and resolution note. |
| `UserInteraction` | Timestamped `view`, `search`, `wishlist`, `message`, or `order` events with optional user/product/category/query context; currently not an exposed recommendation pipeline. |

Mongo indexes support product browse/filter/sort, seller inventory, text search, user/category lookups, conversation access, unique wishlist entries, orders, reviews, reports, and 180-day interaction-event expiry. Review the model files before changing constraints or indexes.

### Zero-Level Context DFD & Level-1 Data Flow Architecture

```mermaid
flowchart LR
  Buyer[Buyer Actor] -->|Auth, Search, Messages, Orders, Reviews| System((0. SportX Marketplace))
  Seller[Seller Actor] -->|Listings, Photos, AI Pricing/Classification, Order Updates| System
  Admin[Administrator Actor] -->|User Status, Category Taxonomy, Moderation| System
  System -->|Listings, AI Picks, Thread Replies, Order Status| Buyer
  System -->|Buyer Inquiries, AI Suggestions, Sales Feedback| Seller
  System -->|Flagged Reports, Analytics, Overview Metrics| Admin
```

```mermaid
flowchart TB
  P1["1.0 User Management"] --> D1[(D1: Users)]
  P2["2.0 Product & AI Listing"] --> D2[(D2: Products & Categories)]
  P3["3.0 Smart Search & Recommendations"] --> D2
  P3 --> D3[(D3: Wishlists & Interactions)]
  P3 <--> AI["FastAPI AI Service (NL Search / Recs / Vision / Pricing)"]
  P2 <--> AI
  P4["4.0 Messaging & Orders"] --> D4[(D4: Conversations & Messages)]
  P4 --> D5[(D5: Orders - Atomic Stock Tx)]
  P5["5.0 Reviews & Ratings"] --> D6[(D6: Reviews)]
  P6["6.0 Admin & Moderation"] --> D1
  P6 --> D2
```

### Entity-Relationship Schema (ER Model)

```mermaid
erDiagram
  USER ||--o{ PRODUCT : "lists as seller"
  CATEGORY ||--o{ PRODUCT : "classifies"
  USER ||--o{ WISHLIST : "saves"
  PRODUCT ||--o{ WISHLIST : "saved in"
  PRODUCT ||--o{ CONVERSATION : "topic of"
  CONVERSATION ||--o{ MESSAGE : "contains"
  USER ||--o{ ORDER : "buys or sells"
  PRODUCT ||--o{ ORDER : "reserved by"
  ORDER ||--o{ REVIEW : "eligible for"
  USER ||--o{ REPORT : "submits"
```

## 6. REST API

Base path: `/api`. Successful controller responses use JSON with `success: true` and data fields under `data`. Errors use `success: false` and `message`, with optional `details`; development 500 responses may include a stack trace. The health route returns service/database status directly.

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| `GET` | `/api/health` | Public | API and database readiness status |
| `GET` | AI service `/health` | Public | AI service process health only |

Authenticated routes use `Authorization: Bearer <token>`. Access tokens use HS256 and carry the user ID, role, and token version. Protected requests load the current user and reject inactive accounts or revoked token versions. Registration accepts buyer or seller roles; administrator assignment is restricted to administrators.

### Authentication and profiles

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| `POST` | `/auth/register` | Public; rate-limited | Register buyer or seller |
| `POST` | `/auth/login` | Public; rate-limited | Authenticate and issue access token |
| `PUT` | `/auth/change-password` | Signed-in user; rate-limited | Verify current password, update password, increment `tokenVersion`, and issue a fresh token |
| `POST` | `/auth/logout-all` | Signed-in user | Increment token version and revoke existing sessions |
| `GET` | `/users/me` | Signed-in user | Get own profile |
| `PUT` | `/users/me` | Signed-in user | Update own profile |
| `GET` | `/users/:id` | Public | Get public user profile |

### Categories and products

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| `GET` | `/categories` | Public; optional auth | List active categories |
| `GET` | `/categories/:slugOrId` | Public; optional auth | Get a category |
| `POST` | `/categories` | Admin | Create category |
| `PUT` | `/categories/:id` | Admin | Update category |
| `DELETE` | `/categories/:id` | Admin | Deactivate category |
| `GET` | `/products/conditions` | Public | List supported condition values |
| `GET` | `/products/recommendations` | Public; optional auth | Personalized or trending equipment picks |
| `POST` | `/products/parse-search` | Public | Parse natural-language search into structured SportX filters |
| `POST` | `/products/estimate-price` | Seller/admin | Condition-adjusted PKR asking price estimate |
| `POST` | `/products/classify-image` | Seller/admin; rate-limited | Suggest sport category from uploaded listing photo |
| `GET` | `/products/:id/similar` | Public | Similar equipment recommendations |
| `GET` | `/products` | Public; optional auth | Browse/search/filter active listings |
| `GET` | `/products/:id` | Public; optional auth | Read listing details |
| `GET` | `/products/me/listings` | Seller/admin | List own/manageable listings |
| `POST` | `/products/upload-images` | Seller/admin; rate-limited | Validate and upload up to six images |
| `POST` | `/products` | Seller/admin | Create a listing |
| `PUT` | `/products/:id` | Owner/admin | Update a listing |
| `PATCH` | `/products/:id/status` | Owner/admin | Update an allowed listing status |
| `DELETE` | `/products/:id` | Owner/admin | Remove a listing from active marketplace visibility |

Product browse supports `q`, `category` (slug or ObjectId), `brand`, `condition` (comma-separated values allowed), `minPrice`, `maxPrice`, `city`, `sellerId`, `sort`, `page`, and `limit`. Sort values include `newest`, `popular`, `price_asc`, `price_desc`, and `relevance`. Default page size is 12; API maximum is 50. Supported conditions are `new`, `like_new`, `good`, and `fair`.

### Buyer/seller marketplace workflows

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| `GET` | `/wishlist` | Signed-in user | List own saved listings |
| `GET` | `/wishlist/check/:productId` | Signed-in user | Check whether a listing is saved |
| `POST` | `/wishlist/:productId` | Signed-in user | Save a listing |
| `DELETE` | `/wishlist/:productId` | Signed-in user | Remove a saved listing |
| `GET` | `/messages/conversations` | Signed-in participant | List own conversations and unread counts |
| `GET` | `/messages/conversations/:conversationId` | Signed-in participant | Read a conversation and mark incoming messages read |
| `POST` | `/messages` | Signed-in user | Start or continue a product-linked conversation |
| `POST` | `/orders` | Signed-in user | Place order, validate details, and reserve stock; users cannot order their own listings |
| `GET` | `/orders` | Signed-in participant | List buyer/seller orders |
| `GET` | `/orders/:id` | Order participant/admin | Read order details |
| `PATCH` | `/orders/:id/status` | Order participant/admin | Apply an allowed order status transition |
| `GET` | `/reviews/product/:productId` | Public | List reviews for a product |
| `GET` | `/reviews/user/:userId` | Public | List reviews for a user |
| `POST` | `/reviews` | Signed-in eligible participant | Review a completed transaction |
| `POST` | `/reports` | Signed-in user; rate-limited | Report a product or user |
| `GET` | `/reports/me` | Signed-in user | List own reports |

Order states are `pending`, `confirmed`, `completed`, and `cancelled`. A seller/admin may confirm a pending order. Buyer, seller, or admin may cancel pending/confirmed orders; buyer, seller, or admin may mark a confirmed order complete. Cancellation restores reserved stock. Payment methods are `meetup_cash` and `cod`; SportX does not process or hold payment.

### Web client behavior notes

- The web client calls only the endpoints listed above through `frontend/src/api/index.js`; no mock or fabricated API responses are used.
- Styling uses Tailwind CSS v3 alongside the SportX design tokens declared in `frontend/tailwind.config.js` and `frontend/src/index.css` (`bg-sx-canvas`, `bg-sx-ink`, `bg-sx-primary`, `bg-sx-accent`, `border-sx-border`). All marketplace and secondary screens (`Orders`, `OrderDetail`, `Messages`, `SellerHub`, `SellListing`, `SellerStorefront`, `Profile`, `Reviews`, `TrustSafety`, `Admin`, `Auth`, `ProductDialog`, and `Skeletons`) share the unified `#F4F7F3` / `#101C2B` / `#16877F` / `#C6F36A` editorial aesthetic.
- Account security in `Profile` includes authenticated password rotation (`PUT /api/auth/change-password`), which revokes older tokens via `tokenVersion` while keeping the active browser session updated. Self-service email-based password reset remains out of scope until an email delivery provider is configured.
- Loading states are skeletons, not bare text: catalog grids, seller hub stats and tables, orders tables, order details, message inbox/threads, seller storefronts, review panels, admin moderation and analytics, profile report history, listing-edit forms, and product-dialog review blocks each render an accessible (`role="status"`, labeled) skeleton while their request is in flight.
- Route-level lazy loading splits every page except the marketplace landing screen into separate chunks via `React.lazy` in `frontend/src/App.jsx`; the shared `Suspense` fallback and the JWT-session hydration state both use the `PageLoader` skeleton. `index.html` additionally renders an inline branded boot loader that paints before the bundle loads and is replaced by React on first render.
- Messaging is REST-only: no WebSocket or SSE channel exists on the backend. The Messages screen keeps the inbox live by polling `GET /api/messages/conversations` every 15 seconds and re-reading the open thread when it reports unread messages; the app shell refreshes wishlist/unread badges every 20 seconds while signed in. Polling pauses while the browser tab is hidden.
- The Profile screen lists the signed-in user's submitted reports from `GET /api/reports/me`, including moderation status and any resolution note, alongside profile editing, session revocation, and password updates.
- Duplicate review submissions are handled explicitly: a `409` from `POST /api/reviews` marks that completed order as already reviewed in the UI instead of surfacing a generic error.

### Administration

All `/admin` routes require an authenticated admin role.

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/admin/overview` | Platform overview metrics |
| `GET` | `/admin/analytics` | Analytics for supported period |
| `GET` | `/admin/users` | List/search users |
| `PATCH` | `/admin/users/:id/status` | Change account status |
| `PATCH` | `/admin/users/:id/role` | Change account role |
| `GET` | `/admin/listings` | List listings for moderation |
| `PATCH` | `/admin/listings/:id/moderate` | Moderate listing status |
| `GET` | `/admin/reports` | List user reports |
| `PATCH` | `/admin/reports/:id/resolve` | Record report resolution |

## 7. Authentication, security, and input controls

- Passwords are hashed with bcrypt cost factor 12. JWT expiration defaults to seven days and may be changed with `JWT_EXPIRES_IN`.
- Registration and login have per-process request rate limits. Image uploads and report creation also have rate limits. Rate-limit keys use Express's proxy-aware `req.ip`; production trusts the single Render proxy hop so client IPs are honored without reading untrusted forwarded headers directly.
- Helmet security headers, JSON body size limits, and a single configured CORS origin are applied by Express.
- Role checks are enforced at route level; listing ownership and conversation/order participation are checked in controller logic.
- Image uploads accept JPEG, PNG, and WebP. Each file is limited to 5 MB; up to six files can be submitted at once. Sharp verifies file content matches declared MIME, rejects animated images, and limits decoded images to 20 million pixels before saving.
- Image uploads use `IMAGE_STORAGE_PROVIDER=local` for development. Set `IMAGE_STORAGE_PROVIDER=cloudinary`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` in the backend production environment to enable persistent cloud uploads. Cloudinary credentials stay server-side; the API signs provider requests.
- Cloudinary listing thumbnails use `w_640,h_640,c_fill/f_auto/q_auto`; product-detail images use a size-limited optimized URL. The frontend uses `thumbnailUrl` on listing cards and the full image URL in the product dialog.
- Image deletion checks for product and historical order references. The daily cleanup job supports local files and Cloudinary resources and removes unreferenced generated images older than 30 days. New order snapshots retain the provider public ID so cloud assets remain protected from cleanup.
- API errors avoid returning password hashes. Production error responses do not include development stack traces.

## 8. Continuous integration and delivery

- `.github/workflows/ci.yml` runs on every push and pull request: workspace install, frontend oxlint, backend and frontend unit test suites, the production frontend build, Playwright Chromium browser E2E & responsive acceptance (`npm run test:e2e --workspace frontend`), and build-artifact upload (plus Playwright report upload on failure). It uses Node 22 and npm dependency caching.
- Frontend delivery uses Vercel's Git integration; `.github/workflows/deploy.yml` was removed on 15 December 2026 to avoid a second deployment path that depended on GitHub Actions secrets. The Vercel project is configured with `frontend` as its production branch and `frontend` as its repository source path. On 15 December 2026 Vercel reported the production deployment Ready at commit `462bfdb` (`Use Vercel Git integration for frontend deploys`), and its production domain displayed the refreshed marketplace. The previous production deployment had used `main` at `c8bb2c8`, explaining why frontend updates had not appeared earlier.
- `render.yaml` defines both `sportx-api` (Node/Express API: build `npm ci`, start `node backend/src/server.js`, `/api/health`) and `sportx-ai` (Python FastAPI service: build `pip install -r ai-service/requirements.txt`, start `uvicorn app.main:app`, `/health`) for auto-deploy on Render. Production secrets (`MONGODB_URI`, `JWT_SECRET`, `FRONTEND_ORIGIN`, Cloudinary credentials, and `AI_SERVICE_URL` / `AI_SERVICE_API_KEY`) are supplied through the Render dashboard (`sync: false`).
- `.github/workflows/ci.yml` includes both the unit/lint/Playwright E2E `verify` job and the `integration-db` job (running `npm run test:integration` against an isolated Docker MongoDB 7 replica set container to exercise atomic order transactions and `tokenVersion` revocation).
- A complete Postman v2.1 API collection is exported at `docs/SportX.postman_collection.json`.
- Backend deployments also depend on durable MongoDB and media storage; the deployment environment must provide them before a production cutover.

## 9. Current limitations and follow-up work

- The FastAPI service implements personalized recommendations (`/recommendations`), similar gear (`/similar-products`), PKR price estimation (`/estimate-price`), natural-language search parsing (`/parse-search`), and equipment photo category classification (`/classify-image`, with optional external CLIP `VISION_API_URL` support and manual seller override).
- There is no online payment gateway. Orders record a cash arrangement and buyer-provided handover/delivery details.
- Messaging has no WebSocket/SSE transport; the web client uses the documented REST polling intervals described above. A push channel would require a new backend capability.
- Existing product images stored on a local backend disk are not copied automatically; migrate those records/files before removing or replacing their original disk.
- Production Cloudinary storage requires the four image-storage environment variables listed above. Without them, the provider remains local in environments that have not set `IMAGE_STORAGE_PROVIDER`; configure the Render secrets before switching production uploads to Cloudinary.
- Order placement and status changes use MongoDB transactions to keep inventory and order state atomic. The MongoDB deployment must support transactions (Atlas or a configured replica set).
- Self-service forgot-password email recovery is not implemented because no email/SMTP provider is configured; authenticated users can change their password via `PUT /api/auth/change-password` on the Profile screen.
- Playwright browser E2E tests (`frontend/e2e/marketplace.spec.js`) verify guest discovery, responsive zero-overflow acceptance across `360px`–`1440px`, mobile/filter drawers, and authenticated buyer/seller/admin/password-change UI workflows against deterministic `/api/**` mocks; database-backed write permutations still require an isolated live MongoDB instance (`AUTO-DB` coverage). See [API-Test-Results.md](API-Test-Results.md) and [QA-Security-Test-Results.md](QA-Security-Test-Results.md).
- The historical branded three-month PDF includes Android and AI development. The current web v1 direction defers Android and AI inference; see the updated schedule in [Week-by-Week Development Timeline](Week-by-Week-Development-Timeline.md).

## 10. Source references

This implementation reference is derived from `backend/src/routes/`, `backend/src/controllers/`, `backend/src/models/`, `backend/src/middleware/`, `backend/src/services/`, `frontend/src/App.jsx`, `frontend/src/api/`, and `ai-service/app/main.py`. Endpoint behavior and test status can change; verify source and rerun the applicable checks before release.
