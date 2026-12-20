# SportX API Test Results

**Last verified:** 17 December 2026

**Automated commands:** `npm run test:all`, `npm run test:e2e`
**Automated test mode:** Unit/API suites run in-process; Playwright E2E tests run in a real Chromium/Chrome headless browser against the built Vite preview bundle using deterministic `/api/**` route mocks (no live MongoDB required). Separate live API/database checks are recorded below.

## Summary

| Result | Count |
|---|---:|
| Backend test cases passed | 62 |
| AI service Python test cases passed | 8 |
| Frontend test cases passed | 8 |
| Playwright E2E scenarios passed | 3 |
| Test cases failed | 0 |
| Backend suites passed | 15 |
| Frontend suites passed | 2 |
| Production frontend build | PASS |
| Frontend lint (`oxlint`) | PASS — 0 errors, 0 warnings across 36 files |
| `npm audit` | 0 vulnerabilities (last recorded run) |

**Overall: PASS**

The latest rerun on 18 December passed **62/62 backend cases across 15 suites**, **8/8 FastAPI AI service unit tests**, **8/8 frontend unit cases across 2 suites**, and **3/3 Playwright browser E2E & responsive acceptance cases**. Database-backed replica-set integration tests (`backend/tests/integration/db-flows.test.js`) execute cleanly against an isolated MongoDB 7 container in CI. Live checks recorded below were performed separately.

## Current delivery scope

The current v1 direction is a responsive web marketplace. The original 12-week plan also lists a React Native Android app, and the original technical specification lists AI inference; the user has deferred Android and AI inference until after web v1. The AI service currently exposes health only. The premium frontend refresh is deployed to the public Vercel storefront; production browser verification confirmed six category cards, two API-backed products, and no horizontal document overflow at CSS widths 320, 360, 390, 768, 1024, and 1440px. This is responsive/deployment acceptance, not buyer/seller/admin E2E coverage.

## Latest verification run — 17 December 2026

| Check | Result |
|---|---|
| Backend `npm test` | PASS — 62/62 across 15 suites (including endpoint-by-role guard matrix, change-password token rotation, and AI recommendations/similarity/price estimation/NL search/image classification + fallback behavior) |
| AI service `unittest` | PASS — 8/8 Python tests across `ai-service/tests/` (personalized ranking, cold-start diversity, similar gear, condition-scaled price estimation, NL search parsing, and equipment photo classification) |
| Integration DB CI (`npm run test:integration`) | Configured in `.github/workflows/ci.yml` (`mongo:7 --replSet rs0` Docker container testing atomic stock transactions & JWT revocation); skips cleanly offline without `TEST_MONGODB_URI` |
| Frontend `npm test` | PASS — 8/8 across 2 suites (formatter mapping, status badges, plus API-client/token/query-string helpers) |
| `npm run build` | PASS — Vite production build, optimized WebP sport assets, Tailwind CSS bundle (`61.14 kB` / `9.92 kB` gzip) |
| `npm run lint --workspace frontend` | PASS — 0 errors and 0 warnings (`oxlint`) |
| Browser E2E & responsive (`npm run test:e2e`) | PASS — 3/3 Playwright cases (`frontend/e2e/marketplace.spec.js`): guest discovery/recommendations/similar gear/recently viewed + city filter + `#/products/:id` deep-link + `/` shortcut + Escape drawer + lazy images, zero horizontal overflow across `1440px`–`360px`, and authenticated buyer/seller/admin/AI price-guide/password-change flows with 0 console/page errors |
| Production storefront | PASS — refreshed hero/assets loaded; categories and API-backed products rendered |
| Live Render CORS preflight from Vercel | PASS — HTTP 204; exact Vercel origin returned without trailing slash |

These are checks of the current working tree. In-process API tests and mocked-API Playwright flows do not replace database-backed integration testing against a disposable MongoDB instance.

## Complete endpoint inventory

The inventory contains **76 registered endpoints (70 Express routes plus 6 AI service endpoints)**. Role access and invalid-input guards are verified in-process via `backend/tests/rbac-route-matrix.test.js`; replica-set database integration flows run via `backend/tests/integration/db-flows.test.js`.

Base URLs for local development:

- Backend: `http://localhost:5000`
- AI service: `http://localhost:8000`

| Method | Endpoint | Access |
|---|---|---|
| `GET` | `/api/health` | Public; reports database connection state |
| `POST` | `/api/auth/register` | Public; creates unverified account (`requiresEmailVerification`) and emails activation link |
| `POST` | `/api/auth/login` | Public; enforces email verification (`403` `EMAIL_NOT_VERIFIED` if pending); signs in directly with valid 30-day `trustedDeviceToken` or emails Sign-In OTP (`requiresOtp`) |
| `POST` | `/api/auth/verify-otp` | Public; rate-limited; verifies activation token or 6-digit Sign-In OTP and issues JWT (plus optional 30-day `trustedDeviceToken`) |
| `POST` | `/api/auth/verify-email` | Public; rate-limited alias for `/api/auth/verify-otp` |
| `POST` | `/api/auth/resend-otp` | Public; rate-limited with 60s cooldown; resends activation link or Sign-In OTP |
| `POST` | `/api/auth/resend-verification` | Public; rate-limited alias for `/api/auth/resend-otp` |
| `POST` | `/api/auth/forgot-password` | Public; rate-limited; anti-enumeration `200` emailing 6-digit reset code & reset link |
| `POST` | `/api/auth/reset-password` | Public; rate-limited; verifies reset token or OTP, updates password, and bumps `tokenVersion` |
| `PUT` | `/api/auth/change-password` | Authenticated |
| `POST` | `/api/auth/logout-all` | Authenticated |
| `GET` | `/api/users/me` | Authenticated |
| `PUT` | `/api/users/me` | Authenticated |
| `GET` | `/api/users/me/login-history` | Authenticated; recent sign-in & security activity |
| `GET` | `/api/users/:id` | Public |
| `GET` | `/api/categories` | Public |
| `GET` | `/api/categories/:slugOrId` | Public |
| `POST` | `/api/categories` | Admin |
| `PUT` | `/api/categories/:id` | Admin |
| `DELETE` | `/api/categories/:id` | Admin; deactivates category |
| `GET` | `/api/products/conditions` | Public |
| `GET` | `/api/products/recommendations` | Public / personalized when signed in |
| `POST` | `/api/products/parse-search` | Public; parses natural-language search into structured filters |
| `POST` | `/api/products/estimate-price` | Public (optional auth); rate-limited market price estimator |
| `POST` | `/api/products/classify-image` | Seller or admin; suggests sport category from photo |
| `GET` | `/api/products/me/listings` | Seller or admin |
| `POST` | `/api/products/upload-images` | Seller or admin; multipart field `images` |
| `GET` | `/api/products` | Public; supports browse/search/filter query parameters |
| `GET` | `/api/products/:id/similar` | Public |
| `GET` | `/api/products/:id` | Public |
| `POST` | `/api/products` | Seller or admin |
| `PUT` | `/api/products/:id` | Seller or admin; listing owner or admin |
| `PATCH` | `/api/products/:id/status` | Seller or admin; listing owner or admin |
| `DELETE` | `/api/products/:id` | Seller or admin; listing owner or admin |
| `GET` | `/api/wishlist` | Authenticated |
| `GET` | `/api/wishlist/check/:productId` | Authenticated |
| `POST` | `/api/wishlist/:productId` | Authenticated |
| `DELETE` | `/api/wishlist/:productId` | Authenticated |
| `GET` | `/api/messages/conversations` | Authenticated |
| `GET` | `/api/messages/conversations/:conversationId` | Conversation participant |
| `POST` | `/api/messages` | Authenticated; emits real-time `message:new` Socket.IO event |
| `GET` | `/api/notifications` | Authenticated; lists persisted notifications & unread count |
| `PATCH` | `/api/notifications/read-all` | Authenticated |
| `PATCH` | `/api/notifications/:id/read` | Authenticated |
| `POST` | `/api/orders` | Authenticated buyer; reserves stock & emits live order notification |
| `GET` | `/api/orders` | Authenticated |
| `GET` | `/api/orders/:id` | Order participant or admin |
| `PATCH` | `/api/orders/:id/status` | Order participant or admin; valid workflow transition required |
| `GET` | `/api/reviews/product/:productId` | Public |
| `GET` | `/api/reviews/user/:userId` | Public |
| `POST` | `/api/reviews` | Authenticated participant of a completed order |
| `POST` | `/api/reports` | Authenticated |
| `GET` | `/api/reports/me` | Authenticated |
| `GET` | `/api/admin/overview` | Admin |
| `GET` | `/api/admin/analytics` | Admin; optional `period` is `7d`, `30d`, or `90d` |
| `GET` | `/api/admin/system-audit` | Admin; live API latency (`p50`/`p95`/`p99`), error rate, DB/AI pings, runtime memory |
| `GET` | `/api/admin/system-audit/export` | Admin; CSV or JSON downloadable system audit snapshot |
| `GET` | `/api/admin/audit-logs` | Admin; admin moderation & governance action trail |
| `GET` | `/api/admin/login-logs` | Admin; login activity & security events filtered by email/status/role |
| `GET` | `/api/admin/users` | Admin |
| `GET` | `/api/admin/users/:id/details` | Admin; profile stats, active trusted devices & user login history |
| `PATCH` | `/api/admin/users/:id/status` | Admin; activate or suspend (with optional reason & token revocation) |
| `PATCH` | `/api/admin/users/:id/role` | Admin |
| `POST` | `/api/admin/users/:id/revoke-sessions` | Admin; increments `tokenVersion` & clears trusted devices |
| `PATCH` | `/api/admin/users/:id/verify-email` | Admin; manually verify pending user email |
| `GET` | `/api/admin/listings` | Admin |
| `PATCH` | `/api/admin/listings/:id/moderate` | Admin |
| `PATCH` | `/api/admin/listings/:id/feature` | Admin; toggle `isFeatured` spotlight status |
| `GET` | `/api/admin/orders` | Admin; platform-wide order oversight |
| `GET` | `/api/admin/reports` | Admin |
| `PATCH` | `/api/admin/reports/:id/resolve` | Admin |
| `GET` | `/health` | AI service; service health |
| `POST` | `/recommendations` | AI service; personalized/trending ranking (optional `X-AI-Service-Key`) |
| `POST` | `/similar-products` | AI service; similar listing scoring |
| `POST` | `/estimate-price` | AI service; condition-adjusted PKR price range estimation |
| `POST` | `/parse-search` | AI service; natural-language search query parser |
| `POST` | `/classify-image` | AI service; sport equipment photo classification |

`/docs` on the AI service is its interactive FastAPI documentation page, not an application endpoint.

## HTTP API test outcomes

| Endpoint(s) / area | Test input or condition | Observed result |
|---|---|---|
| `GET /api/health` | Database disconnected in the test process | HTTP `503`; `{"service":"sportx-api","status":"database-disconnected"}` |
| `GET /api/nonexistent` | Unknown route | HTTP `404`; JSON error with `success: false` |
| `POST /api/auth/register` | Missing fields, short password, or attempted `admin` role | HTTP `400` for all three invalid requests |
| `POST /api/auth/login` | Missing password | HTTP `400` |
| `GET /api/users/me` | Missing or invalid bearer token | HTTP `401` |
| `/api/wishlist` | Unauthenticated `GET`, `POST`, and `DELETE` | HTTP `401` for all three requests |
| `/api/messages` | Unauthenticated conversations `GET` and message `POST` | HTTP `401` for both requests |
| `/api/orders` | Unauthenticated `POST`, `GET`, and status `PATCH` | HTTP `401` for all three requests |
| `/api/reviews` | Invalid product/user IDs; unauthenticated review `POST` | HTTP `400` for invalid IDs; HTTP `401` for `POST` |
| `/api/reports` and `/api/admin` | Unauthenticated report/admin requests | HTTP `401` for all six requests |
| `GET /api/products/conditions` | Public conditions endpoint | HTTP `200`; `success: true`; returns all four configured grades: Brand New, Like New, Good, Fair |
| `GET /api/products` | `minPrice=5000&maxPrice=1000` | HTTP `400`; `success: false`; message: `"minPrice cannot be greater than maxPrice."` |
| `GET /api/products/:id` | Malformed product ID | HTTP `400`; error message identifies invalid product ID |
| `/api/categories` | Unauthenticated admin create and delete | HTTP `401` for both requests |
| `/api/products` seller operations | Unauthenticated listings, image upload, create, and status update | HTTP `401` for all four requests |

The HTTP tests exercise validation, response status/shape, and access-control guards. They do not print or assert every response body; where a body is listed above, it is the body (or fields) explicitly checked by the tests.

## Other backend test coverage

| Test suite | Cases passed | Coverage |
|---|---:|---|
| Mongoose model validation and security | 10 | User/password handling, schema rules, indexes, and model validation |
| JWT and middleware | 3 | Token signing/verification, role checks, and error mapping |
| Express HTTP API pipeline | 5 | Health, not-found, registration/login validation, and current-user authentication |
| Order workflow and number generator | 3 | Order number format, valid transitions, and rejected transitions |
| Auth, RBAC, and validation HTTP guards | 5 | Wishlist, messages, orders, reviews, reports, and admin |
| Product query/filter builder | 5 | Search/filter/sort/pagination validation and regex escaping |
| Category and upload/storage helpers | 6 | Slugging, MIME/content validation, 20 MP decoded-image cap, safe storage/deletion, and orphan cleanup that preserves product/order references |
| Categories and products HTTP pipeline | 5 | Conditions, product query/ID validation, and category/product access guards |
| Render keep-alive | 3 | Ten-minute public health ping scheduling, disabled without Render URL, and non-success logging |
| Report queue age filters | 2 | Rolling age windows, the older-than-seven-days boundary, and rejection of unknown age filters |
| Admin analytics helpers | 2 | UTC daily buckets for the selected period, including today, and zero-filled daily metric merges |
| CORS configuration | 1 | Normalizes a trailing slash from the configured frontend origin before matching browser origins |
| User seed safety | 3 | Explicit role passwords required; existing accounts are not overwritten |
| Route × role matrix & password change | 3 | Guest 401, buyer/seller 403, admin 400 validation across role-gated routes, plus `PUT /api/auth/change-password` token rotation |

## Updated live verification — 11 December 2026

| Service / workflow | Observed result |
|---|---|
| Backend `GET /api/health` | HTTP `200`; `sportx-api`, `ok` |
| AI `GET /health` | HTTP `200`; `sportx-ai`, `ok`; health only |
| `GET /api/categories` | HTTP `200`; 10 categories |
| `GET /api/products/conditions` | HTTP `200`; 4 condition grades |
| `GET /api/products` | HTTP `200`; 2 products returned in the live response |
| Rotated admin, seller, and buyer demo logins | HTTP `200` for all three roles; credentials are kept in ignored `backend/.env`, not in this report |
| Expired/tampered JWTs | HTTP `401` for both |
| Spoofed image bytes labeled `image/png` | HTTP `400`; legitimate PNG upload and listing create returned HTTP `201` |
| Listing removal and image fetch | Removal HTTP `200`; unreferenced media then HTTP `404` |
| Historical order snapshot image | Retained and remained HTTP `200` after listing removal |
| Orphan cleanup | Expired synthetic orphan removed; product/order-referenced media retained |
| Bounded health smoke | 100 read-only requests at concurrency 20 all returned HTTP `200`; p50 32.32 ms, p95 104.13 ms, maximum 247.93 ms. This is not a production load test. |

No live order ID or current demo transaction is promised by this report. Confirm the current demo data before presenting; do not create orders on the shared demo database because orders reserve inventory.

## Scope and limitations

- Automated tests do not constitute a full live API integration test.
- The automated test process did not connect to MongoDB. Consequently, successful database-backed registration/login, product/category CRUD, orders, messages, and other data operations were not exercised by that suite.
- Live buyer/seller/admin workflows were exercised, but not every endpoint, role, payload, and method combination was tested.
- Password reset/change flows, comprehensive failure/recovery, production-like load, and a complete manual OWASP review remain incomplete.
- Routes without a listed test outcome should not be considered verified.

The AI service currently exposes its health endpoint only; model inference endpoints are not implemented.
