# SportX API Test Results

**Last verified:** 11 December 2026

**Automated command:** `npm run test:all`
**Automated test mode:** In-process tests; no live server or MongoDB was used by the automated suites. Separate live API/database checks are recorded below.

## Summary

| Result | Count |
|---|---:|
| Backend test cases passed | 49 |
| Frontend test cases passed | 4 |
| Test cases failed | 0 |
| Backend suites passed | 11 |
| API-pipeline test cases | 15 |
| HTTP requests made by API-pipeline tests | 34 |
| Production frontend build | PASS |
| `npm audit` | 0 vulnerabilities |

**Overall: PASS**

The latest rerun on 11 December passed **49/49 backend cases across 11 suites** and **4/4 frontend cases across 1 suite**. The production frontend build succeeded and `npm audit` found no vulnerable dependencies. No separate browser E2E test command or Playwright/Cypress configuration is present; the automated HTTP-pipeline tests run in-process and are not E2E tests. Live checks recorded below were performed separately; no live database or server was used for this rerun.

## Current delivery scope

The current v1 direction is a responsive web marketplace. The original 12-week plan also lists a React Native Android app, and the original technical specification lists AI inference; the user has deferred Android and AI inference until after web v1. The AI service currently exposes health only. The frontend visual refresh is in the local working tree and has not been deployed.

## Latest verification run — 11 December 2026

| Check | Result |
|---|---|
| `npm run test:all` | PASS — backend 49/49 across 11 suites; frontend 4/4 across 1 suite |
| `npm run build` | PASS — Vite production build; latest local redesign build transformed 55 modules |
| `npm audit` | PASS — 0 vulnerabilities |
| `npm run lint --workspace frontend` | PASS with 12 `react(set-state-in-effect)` warnings |
| Browser E2E | NOT CONFIGURED — no E2E script or Playwright/Cypress config found |
| Live Render CORS preflight from Vercel | PASS — HTTP 204; exact Vercel origin returned without trailing slash |

These are checks of the current working tree. In-process HTTP tests do not substitute for browser E2E or database-backed integration coverage.

## Complete endpoint inventory

The inventory contains **45 backend endpoints plus one AI service health endpoint**. This count documents registered routes; it does not mean every route has been individually tested for every role and request shape.

Base URLs for local development:

- Backend: `http://localhost:5000`
- AI service: `http://localhost:8000`

| Method | Endpoint | Access |
|---|---|---|
| `GET` | `/api/health` | Public; reports database connection state |
| `POST` | `/api/auth/register` | Public; creates buyer or seller account |
| `POST` | `/api/auth/login` | Public |
| `POST` | `/api/auth/logout-all` | Authenticated |
| `GET` | `/api/users/me` | Authenticated |
| `PUT` | `/api/users/me` | Authenticated |
| `GET` | `/api/users/:id` | Public |
| `GET` | `/api/categories` | Public |
| `GET` | `/api/categories/:slugOrId` | Public |
| `POST` | `/api/categories` | Admin |
| `PUT` | `/api/categories/:id` | Admin |
| `DELETE` | `/api/categories/:id` | Admin; deactivates category |
| `GET` | `/api/products/conditions` | Public |
| `GET` | `/api/products/me/listings` | Seller or admin |
| `POST` | `/api/products/upload-images` | Seller or admin; multipart field `images` |
| `GET` | `/api/products` | Public; supports browse/search/filter query parameters |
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
| `POST` | `/api/messages` | Authenticated |
| `POST` | `/api/orders` | Authenticated buyer; reserves stock |
| `GET` | `/api/orders` | Authenticated |
| `GET` | `/api/orders/:id` | Order participant or admin |
| `PATCH` | `/api/orders/:id/status` | Order participant or admin; valid workflow transition required |
| `GET` | `/api/reviews/product/:productId` | Public |
| `GET` | `/api/reviews/user/:userId` | Public |
| `POST` | `/api/reviews` | Authenticated participant of a completed order |
| `POST` | `/api/reports` | Authenticated |
| `GET` | `/api/reports/me` | Authenticated |
| `GET` | `/api/admin/overview` | Admin |
| `GET` | `/api/admin/users` | Admin |
| `PATCH` | `/api/admin/users/:id/status` | Admin |
| `PATCH` | `/api/admin/users/:id/role` | Admin |
| `GET` | `/api/admin/listings` | Admin |
| `PATCH` | `/api/admin/listings/:id/moderate` | Admin |
| `GET` | `/api/admin/reports` | Admin |
| `PATCH` | `/api/admin/reports/:id/resolve` | Admin |
| `GET` | `/health` | AI service; health only |

`/docs` on the AI service is its interactive FastAPI documentation page, not an API endpoint. The AI service currently has no inference route.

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
| CORS configuration | 1 | Normalizes a trailing slash from the configured frontend origin before matching browser origins |
| User seed safety | 3 | Explicit role passwords required; existing accounts are not overwritten |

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
