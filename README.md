# SportX

Development starter for the SportX sports-equipment marketplace. The stack follows the project specification:

- React and Tailwind CSS frontend (Vite)
- Express API with MongoDB/Mongoose
- Python FastAPI service for future AI/ML endpoints

## Current delivery phase

The current v1 delivery target is the responsive web marketplace. The project PDFs describe earlier, broader scopes (one includes Android; both include AI features). The current direction defers the Android app and AI inference until after web v1; the FastAPI service remains health-only.

The web marketplace and core API workflows are deployed to Vercel/Render. On 15 December 2026, Vercel confirmed production is Ready from `frontend` commit `462bfdb` (`Use Vercel Git integration for frontend deploys`); the public storefront shows the refreshed marketplace with API-backed categories and products. Responsive acceptance previously passed at 320, 360, 390, 768, 1024, and 1440 CSS pixels without horizontal document overflow. Core security remediations and regression checks are complete, but production sign-off is still pending repeatable buyer/seller/admin browser E2E coverage, the documented API/role audit gaps, isolated recovery and performance checks, and a production configuration/backup/monitoring review.

Latest recorded automated baseline: backend **56/56** (including the automated route-by-role guard matrix and change-password flow), frontend **8/8**, frontend production build passed, `npm audit` found **0 vulnerabilities**, and frontend lint passed with 15 `react(set-state-in-effect)` warnings and 0 errors. Browser E2E is not configured. See [API-Test-Results.md](docs/API-Test-Results.md), [QA-Security-Test-Results.md](docs/QA-Security-Test-Results.md), and the [Project Manager report](docs/SportX-Project-Manager-Report.html) for evidence and remaining gates.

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

The API health endpoint returns HTTP 503 until MongoDB is reachable. The AI service currently provides a health endpoint only; model dependencies and inference endpoints should be added when model/data requirements are defined.

On Render, the backend uses Render's `RENDER_EXTERNAL_URL` to request its own health endpoint every 10 minutes. This is intended to avoid idle spin-down on the free web-service plan, but does not prevent platform restarts or guarantee uptime.

## Build

```powershell
npm run build
```
