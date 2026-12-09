# Rescue Route

Rescue Route is an emergency-response coordination dashboard for tracking SOS cases, weather risk, relief supplies, fleet movement, and road conditions. Specialist agents coordinate supply selection, vehicle assignment, and safer routes around reported hazards.

## Features

- Weather observations and precipitation-risk monitoring
- Supplier inventory lookup and multi-agent relief dispatch
- Delivery to a saved relief centre or a place selected through place-name search
- Fleet and delivery tracking on a live map
- SOS response queue with acknowledgement, in-progress, and resolved statuses
- Road-closure reporting with vehicle-specific passability
- Geo-targeted area alerts recorded for response teams

SOS cases and area alerts are stored in the application. Area alerts are displayed on the map; no external SMS, email, or department-notification provider is configured. Place-name search uses Open-Meteo Geocoding and returns approximate place coordinates.

## Run locally

Requirements: Node.js, npm, and PostgreSQL.

### 1. Configure and start the API

In PowerShell:

```powershell
cd server
npm install
Copy-Item .env.example .env
```

Set `DATABASE_URL` in `server/.env` to your PostgreSQL connection. Generate a private auth secret with `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"` and place it in `BETTER_AUTH_SECRET`. Google sign-in additionally needs `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in `server/.env`, plus the client ID in `client/.env.local`. Register `http://localhost:4001/api/auth/callback/google` as an authorized Google OAuth redirect URI. OpenWeather and Gemini keys are optional; Open-Meteo and deterministic coordination fallbacks are available. Then run:

```powershell
npm run db:generate
npm run db:push
npm start
```

The API listens on `http://localhost:4001`.

To load demo data, run `npm run db:seed` before starting the API. **Seeding resets the existing application records.**

### 2. Configure and start the dashboard

In a second PowerShell terminal:

```powershell
cd client
npm install
Copy-Item .env.example .env.local
```

Set `NEXT_PUBLIC_GEOAPIFY_API_KEY` in `client/.env.local` for Geoapify map tiles. Add the Google client ID there to enable the Google sign-in button. Then start the frontend:

```powershell
npm run dev
```

Open `http://localhost:3002`. Browser location access requires permission; if unavailable, select a location directly on the map.

## Deploying to Vercel and Render

The Vercel frontend proxies `/api/*` requests to the Render API so authentication cookies remain same-origin in the browser. The production proxy defaults to `https://rescue-route-2y2p.onrender.com`; set `API_PROXY_URL` in Vercel to override it, then redeploy.

Configure these environment variables on Render:

- `DATABASE_URL`: your PostgreSQL connection string
- `BETTER_AUTH_SECRET`: a private random value of at least 32 characters
- `BETTER_AUTH_URL`: `https://rescue-route-2y2p.onrender.com`
- `CLIENT_URL`: `https://rescue-route-beta.vercel.app`

Render supplies `PORT` automatically. Leave `NEXT_PUBLIC_API_URL` unset in Vercel (or set it to `https://rescue-route-beta.vercel.app`); remove any value pointing to `localhost` or the Render host. Production requests should use the Vercel same-origin proxy.

The server runs `prisma db push` before `npm start` so the production database schema stays in sync when the service deploys. For local development, run `npm run db:generate` and `npm run db:push` from the server directory before starting the API.
