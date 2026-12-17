# SportX QA and Security Test Results

**Assessment date:** 11 December 2026

**Status:** Approved remediations implemented and verified; broader audit remains partial
**Environment:** Local SportX development services; backend at `localhost:5000`, AI service at `localhost:8000`

## Executive summary

- Backend automated tests before the fix: **39 passed, 0 failed** across 8 suites.
- Backend automated tests after the fixes: **49 passed, 0 failed** across 11 suites.
- Frontend automated tests: **4 passed, 0 failed** across 1 suite.
- Production frontend build: **PASS**.
- Live API checks: **18 initial status checks, 84 authenticated workflow assertions, 6 concurrency assertions, and 4 registration/input checks passed**. Follow-up upload tests rejected spoofed content, confirmed valid uploads, removed media after listing removal, and preserved media referenced by order snapshots.
- Latest rerun: `npm run test:all` passed backend **49/49** and frontend **4/4**; `npm run build` succeeded; `npm audit` reported **0 vulnerabilities**.
- Render keep-alive requests the public `/api/health` URL every 10 minutes using Render's `RENDER_EXTERNAL_URL`; this is best-effort and does not guarantee uptime.
- Frontend lint completed successfully with 12 `react(set-state-in-effect)` warnings.
- No browser E2E runner or E2E script is configured; the in-process HTTP pipeline tests are not browser E2E coverage.
- Current v1 direction is the responsive web marketplace. Android and AI inference from the original planning documents are deferred; the AI service remains health-only.
- The premium frontend refresh was pushed to `frontend`, promoted to `main`, and deployed to the public Vercel storefront. Production browser checks confirmed the refreshed hero imagery, six categories, two API-backed products, and no horizontal overflow at 320, 360, 390, 768, 1024, or 1440 CSS pixels. This does not close the separate buyer/seller/admin browser E2E gate.
- SEC-01 was identified in the user seeder; its approved mitigation removes default passwords, requires explicit seed passwords, and skips existing accounts.
- SEC-02 was addressed by rotating the seeded admin, seller, and buyer credentials in the confirmed disposable database. New credentials are stored locally in ignored `backend/.env`; no values are included in this report.
- SEC-03 was addressed by upgrading to Mongoose 9.13.4; the subsequent repository-wide `npm audit` reports zero vulnerabilities.
- SEC-04 was mitigated: uploads are decoded and re-encoded with a 20 MP limit. SEC-05 was mitigated with reference-aware deletion on listing changes and a daily sweep for unattached images older than 30 days; order-snapshot media is retained.
- Synthetic QA records were removed; cleanup checks found zero matching QA users, products, or categories.
- **Release recommendation: NOT READY FOR PRODUCTION** until remaining audit coverage gaps are completed.

## Environment and safety controls

- The user confirmed that the configured database is disposable and safe for synthetic QA data.
- The backend and AI services responded during live checks. Rotated demo passwords remain local in ignored `backend/.env` and were never printed.
- Seed-account logins were verified without exposing credentials or tokens. Legacy default login had previously succeeded before the database account rotation; the old credential now fails.
- Authenticated workflows created synthetic accounts, products, orders, messages, reviews, reports, and a category, then removed them with exact QA-only filters. Cleanup verification found zero matching QA users/products/categories.
- The upload validation test created a temporary seller and one fake-image file; both were removed after the check.
- The product list GET used no search query; therefore it did not trigger the controller's optional search-interaction logging.
- No production database was used.

## Automated test runs

| Test ID | Feature/module | Scenario | Expected result | Actual result | Status | Severity | Evidence |
|---|---|---|---|---|---|---|---|
| AUTO-BE-01 | Backend | Run `npm test --workspace backend` | Existing backend tests pass | 39 passed, 0 failed; 8 suites; about 1.95 seconds | PASS | Low | Node test runner summary, 11 Dec 2026 |
| AUTO-BE-02 | Backend | Rerun after SEC-01 mitigation | All backend tests pass | 42 passed, 0 failed; 9 suites; about 1.87 seconds | PASS | Low | Node test runner summary, 11 Dec 2026 |
| AUTO-BE-03 | Backend | Rerun after upload and Mongoose fixes | All backend tests pass | 45 passed, 0 failed; 9 suites | PASS | Low | `npm run test:all`, 11 Dec 2026 |
| AUTO-BE-04 | Backend | Rerun after Render keep-alive addition | All backend tests pass | 48 passed, 0 failed; 10 suites | PASS | Low | `npm run test:all`, 11 Dec 2026 |
| AUTO-BE-05 | Backend | Rerun after CORS-origin normalization | All backend tests pass | 49 passed, 0 failed; 11 suites | PASS | Low | `npm run test:all`, 11 Dec 2026 |
| AUTO-FE-01 | Frontend | Run `npm test --workspace frontend` | Existing frontend tests pass | Latest rerun: 4 passed, 0 failed; 1 suite | PASS | Low | `npm run test:all`, 11 Dec 2026 |
| BUILD-FE-01 | Frontend | Run `npm run build` | Production build completes | Vite build succeeded; 49 modules transformed | PASS | Low | Build output, 11 Dec 2026 |
| DEP-01 | Dependencies | Run `npm audit` after the approved Mongoose upgrade | No known vulnerable dependencies | 0 vulnerabilities | PASS | Low | `npm audit`, 11 Dec 2026 |
| AUTO-E2E-01 | Frontend/API | Check for and run the configured browser E2E suite | Run all configured E2E tests | Updated 17 Dec 2026: `@playwright/test` suite (`frontend/e2e/marketplace.spec.js`) added & wired in CI; 3/3 scenarios pass against built preview with deterministic `/api/**` mocks (no console/page errors, zero horizontal overflow across 360–1440px) | PASS | Low | `npm run test:e2e --workspace frontend`, 17 Dec 2026 |
| LINT-FE-01 | Frontend | Run `npm run lint --workspace frontend` | Lint completes | Exit code 0; 12 `react(set-state-in-effect)` warnings | PASS WITH WARNINGS | Low | Oxlint output, 11 Dec 2026 |
| AUTO-KA-01 | Backend | Schedule and exercise Render keep-alive health request | Request public `/api/health` every 10 minutes; report non-success response | Interval, URL, disabled local behavior, and HTTP 503 logging verified | PASS | Low | `backend/tests/render-keep-alive.test.js` |
| AUTO-CORS-01 | Backend | Preflight from the configured Vercel origin with trailing slash in environment | Return the exact browser origin in `Access-Control-Allow-Origin` | HTTP 204 and normalized Vercel origin verified | PASS | Medium | `backend/tests/cors.test.js` |

The latest automated rerun was `npm run test:all`: backend 49/49 tests across 11 suites and frontend 4/4 across 1 suite. It did not use a live server or MongoDB. Existing in-process HTTP pipeline tests are not browser E2E tests.

These are repository automated tests; they are not a full end-to-end test of all routes against a disposable database.

## Live API test matrix

All cases below were executed against the responding local services on 11 December 2026. For error responses, the live smoke script asserted the HTTP status; it did not assert every error-body field.

| Test ID | Feature/module | Test scenario | Expected result | Actual result | Status | Severity | Evidence |
|---|---|---|---|---|---|---|---|
| LIVE-01 | Backend health | `GET /api/health` | HTTP 200; service healthy | HTTP 200; `sportx-api`, `ok` | PASS | Low | Parsed live JSON |
| LIVE-02 | Categories | `GET /api/categories` | HTTP 200; success response | HTTP 200; `success=true`; 10 categories | PASS | Low | Parsed live JSON |
| LIVE-03 | Product conditions | `GET /api/products/conditions` | HTTP 200; configured conditions returned | HTTP 200; `success=true`; 4 conditions | PASS | Low | Parsed live JSON |
| LIVE-04 | Product browse | `GET /api/products` | HTTP 200; products and pagination returned | HTTP 200; `success=true`; 2 products in response; total 2 | PASS | Low | Parsed live JSON; no search query |
| LIVE-05 | AI health | `GET /health` | HTTP 200; AI service healthy | HTTP 200; `sportx-ai`, `ok` | PASS | Low | Parsed live JSON |
| LIVE-06 | Product query validation | `GET /api/products?minPrice=5000&maxPrice=1000` | HTTP 400 for inverted range | HTTP 400 | PASS | Low | Live status assertion |
| LIVE-07 | User authentication | `GET /api/users/me` without token | HTTP 401 | HTTP 401 | PASS | Low | Live status assertion |
| LIVE-08 | Admin authorization | `GET /api/admin/overview` without token | HTTP 401 | HTTP 401 | PASS | Low | Live status assertion |
| LIVE-09 | Routing | `GET /api/no-such-route` | HTTP 404 | HTTP 404 | PASS | Low | Live status assertion |
| LIVE-10 | Registration validation | `POST /api/auth/register` with `{}` | HTTP 400; required fields rejected | HTTP 400 | PASS | Low | Live status assertion |
| LIVE-11 | Wishlist access control | `GET /api/wishlist` without token | HTTP 401 | HTTP 401 | PASS | Low | Live status assertion |
| LIVE-12 | Message access control | `GET /api/messages/conversations` without token | HTTP 401 | HTTP 401 | PASS | Low | Live status assertion |
| LIVE-13 | Order access control | `GET /api/orders` without token | HTTP 401 | HTTP 401 | PASS | Low | Live status assertion |
| LIVE-14 | Report access control | `GET /api/reports/me` without token | HTTP 401 | HTTP 401 | PASS | Low | Live status assertion |
| LIVE-15 | Seller access control | `GET /api/products/me/listings` without token | HTTP 401 | HTTP 401 | PASS | Low | Live status assertion |
| LIVE-16 | Category write access | `POST /api/categories` without token | HTTP 401; no category created | HTTP 401 | PASS | Low | Live status assertion; request rejected before controller |
| LIVE-17 | Registration role validation | Submit a registration body with `role: admin` | HTTP 400; self-service admin role rejected before persistence | HTTP 400 | PASS | Low | Live status assertion; no account created |
| LIVE-18 | Product ID validation | `GET /api/products/not-an-object-id` | HTTP 400 | HTTP 400 | PASS | Low | Live status assertion |

## Authenticated workflow and role tests

These were run against the disposable database using newly generated QA accounts. Tokens and passwords were not printed. Severity here means the impact if the specific behavior regressed.

| Test ID | Scenario | Expected result | Actual result | Status | Severity |
|---|---|---|---|---|---|
| FLOW-01 | Create isolated QA admin with explicit ephemeral password | Account created | Created | PASS | Medium |
| FLOW-02 | Read active category for test listing | HTTP 200 | HTTP 200 | PASS | Low |
| FLOW-03 | Confirm active category is present | Category ID returned | Present | PASS | Low |
| FLOW-04 | Register QA buyer | HTTP 201 | HTTP 201 | PASS | Medium |
| FLOW-05 | Buyer registration response | Buyer role; no password hash | Confirmed | PASS | Medium |
| FLOW-06 | Register QA seller | HTTP 201 | HTTP 201 | PASS | Medium |
| FLOW-07 | Seller registration response | Seller role; no password hash | Confirmed | PASS | Medium |
| FLOW-08 | Register second QA seller for ownership checks | HTTP 201 | HTTP 201 | PASS | Medium |
| FLOW-09 | Second seller registration response | Seller role; no password hash | Confirmed | PASS | Medium |
| FLOW-10 | Login with uppercase email | HTTP 200 | HTTP 200 | PASS | Low |
| FLOW-11 | Login with wrong password | HTTP 401 | HTTP 401 | PASS | Medium |
| FLOW-12 | Login with unknown email | Same HTTP 401 as wrong password | HTTP 401 | PASS | Medium |
| FLOW-13 | Buyer reads own profile | HTTP 200 | HTTP 200 | PASS | Medium |
| FLOW-14 | Buyer profile response | Buyer role; no password hash | Confirmed | PASS | Medium |
| FLOW-15 | Seller reads own profile | HTTP 200 | HTTP 200 | PASS | Medium |
| FLOW-16 | Seller profile response | Seller role; no password hash | Confirmed | PASS | Medium |
| FLOW-17 | Seller attempts to set own role to admin | HTTP 400 | HTTP 400 | PASS | High |
| FLOW-18 | Verify role escalation was rejected | Error response; role unchanged | Rejected | PASS | High |
| FLOW-19 | Read public seller profile | HTTP 200 | HTTP 200 | PASS | Low |
| FLOW-20 | Check public profile for private fields | No email or password hash | Neither returned | PASS | Medium |
| FLOW-21 | Buyer requests admin overview | HTTP 403 | HTTP 403 | PASS | High |
| FLOW-22 | Seller requests admin overview | HTTP 403 | HTTP 403 | PASS | High |
| FLOW-23 | Buyer attempts product creation | HTTP 403 | HTTP 403 | PASS | High |
| FLOW-24 | Seller submits negative product price | HTTP 400 | HTTP 400 | PASS | Medium |
| FLOW-25 | Seller creates QA listing | HTTP 201 | HTTP 201 | PASS | Medium |
| FLOW-26 | Verify new listing seller ownership | Authenticated seller is owner | Confirmed | PASS | High |
| FLOW-27 | Seller reads own listing collection | HTTP 200 | HTTP 200 | PASS | Medium |
| FLOW-28 | Buyer requests seller-only listing collection | HTTP 403 | HTTP 403 | PASS | High |
| FLOW-29 | Unrelated seller attempts to edit listing | HTTP 403 | HTTP 403 | PASS | High |
| FLOW-30 | Unrelated seller attempts to remove listing | HTTP 403 | HTTP 403 | PASS | High |
| FLOW-31 | Buyer reads public product details | HTTP 200 | HTTP 200 | PASS | Low |
| FLOW-32 | Buyer adds product to wishlist | HTTP 201 | HTTP 201 | PASS | Medium |
| FLOW-33 | Buyer repeats wishlist add | HTTP 200; no duplicate | HTTP 200 | PASS | Low |
| FLOW-34 | Buyer checks wishlist item | HTTP 200 | HTTP 200 | PASS | Low |
| FLOW-35 | Wishlist check result | Item marked saved | Confirmed | PASS | Low |
| FLOW-36 | Buyer reads own wishlist | HTTP 200 | HTTP 200 | PASS | Medium |
| FLOW-37 | Wishlist response contains QA listing | Listing present | Confirmed | PASS | Low |
| FLOW-38 | Buyer removes wishlist item | HTTP 200 | HTTP 200 | PASS | Medium |
| FLOW-39 | Buyer starts seller conversation | HTTP 201 | HTTP 201 | PASS | Medium |
| FLOW-40 | Seller reads own conversations | HTTP 200 | HTTP 200 | PASS | Medium |
| FLOW-41 | Seller reads conversation messages | HTTP 200 | HTTP 200 | PASS | Medium |
| FLOW-42 | Unrelated seller reads conversation | HTTP 403 | HTTP 403 | PASS | High |
| FLOW-43 | Buyer places QA order | HTTP 201 | HTTP 201 | PASS | High |
| FLOW-44 | Unrelated seller reads order | HTTP 403 | HTTP 403 | PASS | High |
| FLOW-45 | Buyer attempts seller-only confirmation | HTTP 403; order remains pending | HTTP 403 | PASS | High |
| FLOW-46 | Seller confirms pending order | HTTP 200 | HTTP 200 | PASS | High |
| FLOW-47 | Buyer completes confirmed order | HTTP 200 | HTTP 200 | PASS | High |
| FLOW-48 | Buyer reads own order | HTTP 200 | HTTP 200 | PASS | Medium |
| FLOW-49 | Seller reads own order | HTTP 200 | HTTP 200 | PASS | Medium |
| FLOW-50 | Eligible buyer reviews completed order | HTTP 201 | HTTP 201 | PASS | Medium |
| FLOW-51 | Buyer submits duplicate review | HTTP 409 | HTTP 409 | PASS | Medium |
| FLOW-52 | Read product reviews publicly | HTTP 200 | HTTP 200 | PASS | Low |
| FLOW-53 | Read user reviews publicly | HTTP 200 | HTTP 200 | PASS | Low |
| FLOW-54 | Buyer places second QA order | HTTP 201 | HTTP 201 | PASS | High |
| FLOW-55 | Buyer cancels own pending order | HTTP 200; stock restored | HTTP 200 | PASS | High |
| FLOW-56 | Buyer reports QA listing | HTTP 201 | HTTP 201 | PASS | Medium |
| FLOW-57 | Buyer reads own reports | HTTP 200 | HTTP 200 | PASS | Medium |
| FLOW-58 | Login with isolated QA admin account | HTTP 200 | HTTP 200 | PASS | High |
| FLOW-59 | Admin reads platform overview | HTTP 200 | HTTP 200 | PASS | High |
| FLOW-60 | Admin lists users | HTTP 200 | HTTP 200 | PASS | High |
| FLOW-61 | Admin lists moderation listings | HTTP 200 | HTTP 200 | PASS | High |
| FLOW-62 | Admin lists reports | HTTP 200 | HTTP 200 | PASS | High |
| FLOW-63 | Admin resolves report and flags QA listing | HTTP 200 | HTTP 200 | PASS | High |
| FLOW-64 | Seller tries to override moderation flag | HTTP 403 | HTTP 403 | PASS | High |
| FLOW-65 | Admin restores listing status | HTTP 200 | HTTP 200 | PASS | High |
| FLOW-66 | Admin tries to suspend own account | HTTP 400 | HTTP 400 | PASS | High |
| FLOW-67 | Admin tries to remove own admin role | HTTP 400 | HTTP 400 | PASS | High |
| FLOW-68 | Buyer attempts category creation | HTTP 403 | HTTP 403 | PASS | High |
| FLOW-69 | Admin creates QA category | HTTP 201 | HTTP 201 | PASS | Medium |
| FLOW-70 | Admin updates QA category | HTTP 200 | HTTP 200 | PASS | Medium |
| FLOW-71 | Admin deactivates QA category | HTTP 200 | HTTP 200 | PASS | Medium |
| FLOW-72 | Publicly read deactivated category | HTTP 404 | HTTP 404 | PASS | Low |
| FLOW-73 | Admin suspends QA outsider | HTTP 200 | HTTP 200 | PASS | High |
| FLOW-74 | Suspended user's old token is used | HTTP 401 | HTTP 401 | PASS | High |
| FLOW-75 | Admin reactivates QA outsider | HTTP 200 | HTTP 200 | PASS | High |
| FLOW-76 | Admin changes QA outsider role | HTTP 200 | HTTP 200 | PASS | High |
| FLOW-77 | Role-changed user's old token is used | HTTP 401 | HTTP 401 | PASS | High |
| FLOW-78 | Role-changed user logs in again | HTTP 200 | HTTP 200 | PASS | Medium |
| FLOW-79 | Verify updated role in new login response | Buyer role | Confirmed | PASS | High |
| FLOW-80 | Former seller accesses seller-only listing route | HTTP 403 | HTTP 403 | PASS | High |
| FLOW-81 | Seller removes own QA listing | HTTP 200; listing soft-removed | HTTP 200 | PASS | Medium |
| FLOW-82 | Buyer reads removed listing | HTTP 404 | HTTP 404 | PASS | Medium |
| FLOW-83 | Buyer logs out all sessions | HTTP 200 | HTTP 200 | PASS | High |
| FLOW-84 | Buyer uses revoked token | HTTP 401 | HTTP 401 | PASS | High |

The first attempt at FLOW-25 used the display label `Good` instead of the API enum `good`. The request did not create a product; the corrected request passed. This was a test-input mistake, not an application defect.

## Concurrency and extra validation

| Test ID | Scenario | Expected result | Actual result | Status | Severity |
|---|---|---|---|---|---|
| RACE-01 | Create QA seller for race test | HTTP 201 | HTTP 201 | PASS | Medium |
| RACE-02 | Create QA buyer for race test | HTTP 201 | HTTP 201 | PASS | Medium |
| RACE-03 | Create one-stock QA listing | HTTP 201 | HTTP 201 | PASS | Medium |
| RACE-04 | Submit two orders concurrently for one item | Exactly one HTTP 201 and one HTTP 409 | One success, one conflict | PASS | High |
| RACE-05 | Read item after concurrent reservation | Reserved status and zero quantity | Confirmed | PASS | High |
| RACE-06 | Count persisted orders for the one-stock listing | Exactly one | One | PASS | High |
| INPUT-01 | Register with malformed email | HTTP 400 | HTTP 400 | PASS | Medium |
| INPUT-02 | Register unique disposable QA user | HTTP 201 | HTTP 201 | PASS | Low |
| INPUT-03 | Repeat registration with same email | HTTP 409 | HTTP 409 | PASS | Medium |
| INPUT-04 | Login with NoSQL-style object values | HTTP 401; no authentication bypass | HTTP 401 | PASS | High |

## Live upload validation

| Test ID | Scenario | Expected result | Actual result | Status | Severity | Evidence |
|---|---|---|---|---|---|---|
| UPLOAD-01 | Upload non-image bytes labeled as `image/png` | Reject invalid image content | HTTP 400; no image was stored | PASS | Medium | Live multipart request after fix |
| UPLOAD-02 | Upload with disallowed `text/plain` MIME | HTTP 400 | HTTP 400 | PASS | Low | Live multipart request |
| UPLOAD-03 | Upload file larger than 5 MiB | HTTP 400 | HTTP 400 | PASS | Low | Live multipart request |
| UPLOAD-04 | Upload more than six files | HTTP 400 | HTTP 400 | PASS | Low | Live multipart request |
| UPLOAD-05 | Remove a test listing that references uploaded media, then fetch the media URL | Image is removed or no longer publicly served | Listing removal HTTP 200; subsequent media fetch HTTP 404 | PASS | Medium | Live synthetic listing; product and file removed |
| UPLOAD-06 | Remove a listing whose image is referenced by an order snapshot | Preserve historical order media | Listing removal HTTP 200; snapshot image remains HTTP 200 | PASS | Medium | Live synthetic order/listing; order, product, and file removed |
| UPLOAD-07 | Upload a valid PNG and create a listing | Accept and serve valid image content | Upload HTTP 201; listing create HTTP 201 | PASS | Low | Live multipart and listing workflow |

## Security headers, CORS, AI surface, and latency observations

| Test ID | Scenario | Expected result | Actual result | Status | Severity | Evidence |
|---|---|---|---|---|---|---|
| HTTP-SEC-01 | Inspect Helmet response headers | Security headers present | CSP present; `nosniff`; `SAMEORIGIN`; `no-referrer`; HSTS present; `X-XSS-Protection: 0` | PASS | Low | Live `/api/health` response |
| CORS-01 | Preflight from configured frontend origin | Configured origin allowed with credentials | HTTP 204; `Access-Control-Allow-Origin: http://localhost:5173`; credentials true | PASS | Low | Live OPTIONS request |
| CORS-02 | Preflight from unrelated origin | Do not reflect unrelated origin | HTTP 204 returns configured frontend origin, not requesting origin; browser rejects mismatch | PASS | Medium | Live OPTIONS response headers |
| CORS-03 | Production Vercel login preflight with origin `https://sports-x-five.vercel.app` | Return the exact browser origin without a trailing slash | HTTP 204; `Access-Control-Allow-Origin: https://sports-x-five.vercel.app` | PASS | Medium | Live Render OPTIONS request after CORS fix |
| AI-01 | Inspect AI OpenAPI route list | Only implemented routes documented | Only `/health` is listed | PASS | Low | Live `/openapi.json` |
| LAT-01 | One backend health request | Record sample only; no percentile claim | HTTP 200 in 37 ms | OBSERVED | Low | Single local request |
| LAT-02 | One AI health request | Record sample only; no percentile claim | HTTP 200 in 2038 ms | OBSERVED | Low | Single local request |
| LAT-03 | 100 backend health requests in 5 waves of 20 concurrent requests | Bounded local smoke only; not a load guarantee | All 100 returned HTTP 200/healthy; p50 32.32 ms, p95 104.13 ms, max 247.93 ms | OBSERVED | Low | Local API; no write operations |

The single-request timings and bounded concurrency smoke are observations only, not a performance/load result or production capacity claim.

## Security finding

| ID | Severity | Finding and evidence | Preconditions and impact | Safe recommendation |
|---|---|---|---|---|
| SEC-01 | HIGH | `backend/src/seeds/users.seed.js` (pre-fix lines 11–13, 19–20, 27–28, 41–57) contained fixed default credentials, including for an administrator, and overwrote existing account passwords and roles when rerun. | The original seeder could provision a known admin credential and reset/promote the matching account. The code path is now mitigated; existing records are unaffected by this code change. | Require explicit seed secrets and skip existing accounts. This fix is implemented and regression-tested. |
| SEC-02 | HIGH | A login using the known legacy seed administrator credential returned HTTP 200 with `role=admin` before remediation. The seeded admin, seller, and buyer passwords were subsequently rotated in the confirmed disposable database; old defaults were rejected and new configured credentials authenticated. | Existing default credentials were usable until rotation. | Rotated in the disposable database; continue keeping passwords out of source control and reports. |
| SEC-03 | CRITICAL | `npm audit` identified the affected MongoDB driver chain (`mongoose@8.24.12`, `mongodb@6.20.0`) with Critical and High advisories. | The affected dependency range was installed during initial audit. | Updated to `mongoose@9.13.4`; backend regression passed and `npm audit` now reports zero vulnerabilities. |
| SEC-04 | MEDIUM | Initial live testing accepted arbitrary bytes labeled as `image/png`. The upload path now decodes and re-encodes JPEG/PNG/WebP with Sharp, checks format agreement, limits decoded size to 20 megapixels, and rejects animated inputs. Follow-up live test rejected spoofed bytes with HTTP 400 and accepted a valid PNG. | Previously, an authenticated seller/admin could store arbitrary content under a public image URL. No script execution was demonstrated. | Mitigated and regression-tested. |
| SEC-05 | MEDIUM | Initial live testing showed listing removal left public media accessible. Removal and image replacement now delete media only when no other active product or order snapshot references it. A daily cleanup job removes unreferenced uploads after a 30-day retention period. Live tests returned HTTP 404 for removed unreferenced media, HTTP 200 for an order-snapshot image, and removed a synthetic orphan while preserving product/order-referenced files. | Previously, anyone with the direct URL could continue fetching an image after its listing was removed; abandoned successful uploads could accumulate indefinitely. | Mitigated with reference-aware cleanup and a 30-day orphan retention period. |

**Disposition:** SEC-01 through SEC-05 are mitigated after user approval and verification. The orphan sweeper runs on backend startup and every 24 hours, deleting only generated image files older than 30 days that are not referenced by an active product or order snapshot. Do not run `seed:users` or `seed:all` against production or an unknown database.

### Post-fix verification

| Test ID | Scenario | Expected result | Actual result | Status | Evidence |
|---|---|---|---|---|---|
| FIX-SEC-01 | Build seed accounts without configured passwords | Fail with the missing environment variable name; do not supply a built-in password | Focused test verified each role password is required and short passwords are rejected | PASS | `backend/tests/user-seed.test.js` |
| FIX-SEC-02 | Seed with explicit passwords | Use only the supplied passwords | Focused test verified all three roles use explicit values | PASS | `backend/tests/user-seed.test.js` |
| FIX-SEC-03 | Rerun against an existing account | Do not alter its role or password hash | Mock-model test verified the existing account is skipped and unchanged | PASS | `backend/tests/user-seed.test.js`; no live DB used |
| FIX-REG-01 | Backend regression after all approved fixes | All backend tests pass | 45 passed, 0 failed; 9 suites | PASS | `npm run test:all`, 11 Dec 2026 |
| FIX-REG-02 | Backend regression after Render keep-alive addition | All backend tests pass | 48 passed, 0 failed; 10 suites | PASS | `npm run test:all`, 11 Dec 2026 |
| FIX-REG-03 | Backend regression after CORS-origin normalization | All backend tests pass | 49 passed, 0 failed; 11 suites | PASS | `npm run test:all`, 11 Dec 2026 |
| FIX-SEC-05 | Verify rotated seed accounts | Legacy defaults rejected; current configured passwords work | Admin, seller, and buyer logins succeeded; legacy defaults rejected | PASS | Live API; no passwords or tokens recorded |
| FIX-DEP-01 | Mongoose compatibility and dependency audit | Regression passes and audit is clean | Backend tests pass under Mongoose 9.13.4; `npm audit` reports zero vulnerabilities | PASS | Test/audit output, 11 Dec 2026 |
| FIX-AUTH-01 | Verify all rotated seed-account logins | Admin, seller, and buyer can authenticate with configured credentials | HTTP 200 for all three roles | PASS | Live API; credentials and tokens omitted |
| FIX-AUTH-02 | Verify expired and tampered JWT rejection | Both requests return HTTP 401 | Expired token HTTP 401; tampered token HTTP 401 | PASS | Live `/api/users/me` requests |
| FIX-UPLOAD-01 | Reject MIME-spoofed media | HTTP 400 and no file saved | HTTP 400; verified with a live multipart request | PASS | Live API |
| FIX-UPLOAD-02 | Remove stale media without breaking order history | Removed listing media 404; order snapshot media remains available | HTTP 404 without order reference; HTTP 200 with order snapshot reference | PASS | Live API; synthetic rows/files removed |
| FIX-UPLOAD-03 | Expire unattached old uploads | Delete only old, unreferenced generated files | One synthetic orphan file deleted; synthetic product- and order-referenced files retained | PASS | Live MongoDB query with temporary files; all temporary data cleaned |
| FIX-UPLOAD-04 | Reject decoded image payloads above 20 megapixels | HTTP 400 before storage | Focused regression rejects a generated 20,005,000-pixel PNG | PASS | `backend/tests/week4.test.js` |

The change also adds required seed-password variable names to `backend/.env.example`. The `seed:users` command was not run. The separate admin seeding helper was used only to create a uniquely named temporary QA admin in the confirmed disposable database; that account was removed during cleanup.

## Phase coverage and limitations

The original planning documents do not describe one identical release scope: the 12-week plan lists Web, Android, and AI, while the 14-week technical specification describes Web and AI. The current user-confirmed v1 direction is web-only, with Android and AI inference deferred to a later phase.

| Audit area | Status | Evidence / limitation |
|---|---|---|
| Architecture and security review | PARTIAL | Read-only security review found SEC-01, which is mitigated in code. This is not a complete manual review of every implementation detail. |
| Authentication and JWT | PARTIAL | Registration, login, wrong/unknown credentials, case normalization, role injection, suspension/revocation, logout-all, expiry, and signature tampering were exercised. Reset and password-change flows were not fully tested. |
| Role-based authorization | PARTIAL | Buyer/seller/admin happy paths, role denials, ownership/IDOR checks for products, conversations, and orders, moderation, and role/token revocation were exercised. Not every endpoint was tested against every role. |
| API request validation | PARTIAL | Read-only matrix, 84 authenticated assertions, concurrent-order checks, and extra validation passed. Not every registered endpoint, payload shape, content type, or method was exercised. |
| Database integrity | PARTIAL | Model tests and synthetic integration flows passed, including order stock reservation/cancellation and single-stock concurrency. No broad audit of pre-existing records, backups, or recovery was performed. |
| Web/API security | PARTIAL | SEC-01 through SEC-05 mitigated. A complete OWASP/API Top 10 assessment was not performed. |
| Marketplace and business logic | PARTIAL | Product create/read/remove, wishlist, messaging, orders, cancellation/completion, reviews, reports, and category/admin flows were exercised with disposable data. Search behavior was covered by unit tests but not a full live query matrix. |
| Upload security | PASS / PARTIAL | MIME spoofing is rejected; removal/replacement preserves order snapshots; old unattached uploads are purged after 30 days. Exact synthetic test files were removed. |
| AI features | NOT IMPLEMENTED / PARTIAL | AI health endpoint passed. The service currently exposes health only; recommendations, natural-language search, image classification, and price estimation were not available as AI-service routes. |
| Performance/load | PARTIAL | One hundred health requests at 20-way concurrency all returned HTTP 200 (p50 32.32 ms, p95 104.13 ms). This is a bounded smoke check only; no throughput target, resource profile, stress, or production-like load test was run. |
| Reliability/recovery | PARTIAL | Health and validation responses tested. Database outage, AI outage, storage failure, and restart/recovery scenarios not simulated. |

## Approval gate and next steps

The configured database was confirmed disposable and synthetic workflow testing was completed with cleanup. Remaining work includes completing password reset/change coverage and endpoint-by-role coverage, and performing controlled performance/load and reliability/recovery tests. The audit remains partial; the fixes and passing targeted tests are not a claim that every route or security property has been fully audited.
