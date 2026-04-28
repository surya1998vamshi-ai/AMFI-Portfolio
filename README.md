# AMFI Portfolio Tracker

AMFI Portfolio Tracker is a lightweight web app to track mutual fund holdings using the AMFI `NAVAll.txt` feed format.

## What was fixed

This repository originally contained only static frontend files. That setup had two deployment issues:

1. **No app server for Railway** (Railway needs a start command and process to run).
2. **Live AMFI fetch relied on browser CORS behavior**, which can fail depending on host/browser settings.

The project is now Railway-ready with a Node.js server that:

- Serves the frontend files.
- Proxies AMFI NAV data through `/api/nav` to avoid browser CORS issues.
- Exposes a simple health endpoint at `/api/health`.

## Project structure

- `index.html` - app structure
- `styles.css` - UI styling
- `app.js` - NAV parser, portfolio logic, local storage
- `server.js` - Node.js HTTP server + AMFI proxy + static hosting
- `data/nav-sample.txt` - included AMFI-format sample for fallback testing
- `package.json` - Node scripts and dependencies for deployment

## Run locally

### Prerequisites

- Node.js 20+

### Start

```bash
npm install
npm start
```

Open `http://localhost:3000`.

## Deploy to Railway

1. Push this repo to GitHub.
2. In Railway, create a new project from the GitHub repo.
3. Railway auto-detects Node.js from `package.json`.
4. Ensure the service uses the default start command:
   - `npm start`
5. Deploy.

Railway will automatically provide `PORT`; the app uses it in `server.js`.

## How NAV loading works now

- **Load Live AMFI Data** calls `/api/nav` on your deployed app.
- Server fetches `https://portal.amfiindia.com/spages/NAVAll.txt` and returns plain text.
- If upstream AMFI is unavailable, you can still:
  - Upload a downloaded `NAVAll.txt`
  - Load the included sample file
