# SportX

Development starter for the SportX sports-equipment marketplace. The stack follows the project specification:

- React and Tailwind CSS frontend (Vite)
- Express API with MongoDB/Mongoose
- Python FastAPI service for future AI/ML endpoints

## Current delivery phase

The current v1 delivery target is the responsive web marketplace. The project PDFs describe earlier, broader scopes (one includes Android; both include AI features). The current direction defers the Android app and AI inference until after web v1; the FastAPI service remains health-only.

The web marketplace and core API workflows are deployed to Vercel/Render. Responsive acceptance and automated Playwright E2E coverage (`npm run test:e2e`) now verify guest discovery, lazy images, zero horizontal overflow across `360px`, `390px`, `768px`, `1024px`, and `1440px`, mobile/filter drawers, and authenticated buyer, seller, admin, and password-change workflows cleanly. Core security remediations and regression checks are complete; remaining production sign-off items focus on live database-backed write integration tests against an isolated test MongoDB instance, recovery/performance benchmarks, and backup/monitoring checks.

Latest verified baseline: backend unit **62/62** (15 suites, including route-by-role guard matrix, change-password flow, and AI orchestration/fallback tests), FastAPI AI service **8/8**, frontend unit **8/8** (2 suites), Playwright browser E2E **3/3**, MongoDB 7 replica-set integration CI suite (`npm run test:integration`), frontend production build passed (`61.14 kB` CSS), `npm audit` found **0 vulnerabilities**, and frontend lint passed with **0 errors and 0 warnings**. See [API-Test-Results.md](docs/API-Test-Results.md), [QA-Security-Test-Results.md](docs/QA-Security-Test-Results.md), [SportX.postman_collection.json](docs/SportX.postman_collection.json), and the [Project Manager report](docs/SportX-Project-Manager-Report.html) for full evidence.

## Engineering documentation

- [Technical Documentation](docs/Technical-Documentation.md) describes the current web v1 architecture, environment, data model, API routes, security controls, and implementation limits.
- [Week-by-Week Development Timeline](docs/Week-by-Week-Development-Timeline.md) provides a proposed 12-week web v1 delivery plan. Android and AI inference are deferred from this schedule.

## Requirements

- Node.js 20.19+ or 22.12+
- Python 3.10+
- MongoDB Atlas or MongoDB Community configured as a replica set for transactional API features

MongoDB and Docker are not installed automatically by this setup. Install MongoDB separately or provide an Atlas URI in `backend/.env`.

## Setup

From the project root in PowerShell:

```powershell
npm install
Copy-Item backend\.env.example backend\.env
python -m venv ai-service\.venv
.\ai-service\.venv\Scripts\Activate.ps1
python -m pip install -r ai-service\requirements.txt
```

Set `MONGODB_URI` and replace `JWT_SECRET` in `backend/.env` before using authenticated or database-backed functionality. Do not commit `.env` files.

## Run services

Start each service in a separate terminal from the project root:

```powershell
npm run dev:frontend
npm run dev:backend
.\ai-service\.venv\Scripts\Activate.ps1
python -m uvicorn app.main:app --app-dir ai-service --reload --port 8000
```

- Frontend: http://localhost:5173
- Local API health: http://localhost:5000/api/health
- Production API (Render): https://sportsx-8dvv.onrender.com/api/health
- AI service health: http://localhost:8000/health
- AI API docs: http://localhost:8000/docs

The API health endpoint returns HTTP 503 until MongoDB is reachable. The AI service provides equipment recommendations, similar-gear matching, and used-gear PKR price estimation (with automatic in-process fallback in the Express API when `AI_SERVICE_URL` is unset or offline).

On Render, the backend uses Render's `RENDER_EXTERNAL_URL` to request its own health endpoint every 10 minutes. This is intended to avoid idle spin-down on the free web-service plan, but does not prevent platform restarts or guarantee uptime.

## Build

```powershell
npm run build
```
