# AMFI Portfolio Tracker

This is a GitHub-friendly static frontend app that helps you calculate the current value of your mutual fund portfolio using AMFI NAV data in the `NAVAll.txt` format.

## What it does

- Loads NAV data from the AMFI feed format
- Lets you search schemes by fund name
- Stores your holdings in browser local storage
- Calculates current value using entered units
- Optionally tracks gain/loss if you enter average cost per unit

## Files

- `index.html` - app structure
- `styles.css` - UI styling
- `app.js` - NAV parser, portfolio logic, and local storage
- `data/nav-sample.txt` - sample AMFI-format data for quick testing

## How to use locally

1. Open `index.html` in a browser.
2. Click `Try Live AMFI URL` to attempt loading data directly from AMFI.
3. If the browser blocks the AMFI request, download `NAVAll.txt` from:
   `https://portal.amfiindia.com/spages/NAVAll.txt`
4. Click `Upload NAVAll.txt` and select the downloaded file.
5. Search for a fund, enter units, and add the holding.

## GitHub upload

You can upload this folder directly to a GitHub repository.

### GitHub Pages note

Because this is a static frontend, direct browser requests to the AMFI URL may be blocked by CORS on some hosts or browsers. The app already supports manual upload of the downloaded `NAVAll.txt` file, which is the safest option for GitHub Pages.

## Suggested next improvement

If you want fully automatic live NAV refresh after deploying to GitHub, the next step would be to add a small backend or serverless function that fetches the AMFI file and returns it to the frontend.
