# SportX Project Manager Demo Guide

## Demo URLs

These are the URLs verified for the local demo; confirm health again before the walkthrough:

- Frontend: `http://localhost:5173/`
- Backend health: `http://localhost:5000/api/health`
- AI service docs: `http://localhost:8000/docs`
- AI service health: `http://localhost:8000/health`

These `localhost` URLs work on the development computer only. For a remote manager, share your screen during the meeting or deploy the app to an approved hosting environment first.

If the services are stopped, start them from the project root with `npm run dev:all`; use the frontend URL printed in the terminal.

## Fast API verification and screenshots

1. Start the services from the project root with `npm run dev:all`. Confirm MongoDB is available in `backend/.env`; `/api/health` returns HTTP `503` if the database is disconnected. The AI service starts only if `ai-service/.venv` exists.
2. In a separate terminal, run `npm run test:all`. The latest recorded run on 11 December 2026 passed **49 backend tests and 4 frontend tests**. The production frontend build succeeds and `npm audit` reports zero vulnerabilities. Automated tests are not proof that every database-backed endpoint succeeds live.
3. For live read-only checks, open these URLs in a browser or Postman and capture their status code and JSON response:
   - `http://localhost:5000/api/health`
   - `http://localhost:5000/api/categories`
   - `http://localhost:5000/api/products/conditions`
   - `http://localhost:5000/api/products`
   - `http://localhost:8000/health`
4. For a protected-route screenshot, log in in Postman using a demo account shared separately, set the returned token as **Bearer Token**, and call `GET http://localhost:5000/api/users/me`. Do not show the password or token in screenshots.
5. Current session screenshots are saved under `docs/assets/`: `PM-Marketplace.png` shows the live storefront. Capture any additional Postman/test-run screenshots at presentation time and keep the HTTP status and endpoint visible while cropping out credentials, tokens, private data, and unrelated desktop content.

Do not use write endpoints just to create screenshots on the presentation database: orders reserve listing stock, and listing/category/report/message operations create or change stored data. Use a disposable test database and dedicated accounts for write-flow demonstrations. A `401` on a protected route without a token is expected access-control behavior, not a successful authenticated feature test.

## Suggested 5-minute walkthrough

1. **Marketplace:** open the frontend and show sports categories, search, filters, and the demo product cards.
2. **Product details:** open a listing and point out its category, condition, quantity, PKR price, seller, and location.
3. **Seller sign-in:** sign in with the demo seller credentials shared separately.
4. **Seller hub:** show the three active listings and their stock/status controls.
5. **Create listing:** open “Sell gear” and walk through the category, condition, price, location, description, and photo fields. Do not publish another listing during the presentation unless you intend to keep it in the database.
6. **Buyer order:** sign out, sign in with the demo buyer credentials, open a listing, and show the checkout form. Do not assume a demo order exists, and do not submit an order on the shared presentation database because it reserves stock.
7. **Messages:** as the buyer or seller, open Messages and show the inquiry about the badminton racket.
8. **Live API:** open the API health JSON and `/api/products/conditions`; show the real service responses.
9. **Deferred AI service (optional):** show `/health` only if useful; inference is not implemented and is deferred from the current web v1 scope.

## Demo data and caveats

- At the 11 December live check, `GET /api/products` returned two products. Inventory and user-facing demo data can change; verify before presenting.
- Do not assume a pending demo order exists. Prior QA-created test records were cleaned up. Avoid placing a new order on the shared demo database because it reserves stock.
- At the last recorded demo check, listings did not have photos and the marketplace showed placeholders. Verify current listing media before presenting; the newer local sports/category photos are not product-listing photos.
- Seed-account passwords were rotated after the original audit. Current demo credentials are kept in the local ignored `backend/.env`; share them only via an approved private channel, not in this report.
- Automated tests: **49 backend and 4 frontend tests passed** on 11 December 2026. See [API-Test-Results.md](./API-Test-Results.md) for the endpoint inventory, coverage, and recorded live checks.
- The premium frontend refresh is deployed to the public Vercel storefront. The live page was verified with six categories, two API-backed products, and no horizontal overflow across the documented mobile-to-desktop widths. The embedded marketplace screenshot below predates the refresh; use the live storefront for the current design. The original project PDFs describe a broader Android/AI scope; both are deferred from web v1.

## Submission suggestion

Send the project manager:

1. The project status PDF and [API-Test-Results.md](./API-Test-Results.md)
2. Screenshots in `docs/assets/` and any additional protected-route evidence captured during the meeting
3. A meeting invite for the live walkthrough, or a deployed demo URL if remote access is required

Share the demo password separately through an appropriate private channel, not in a public project report.
