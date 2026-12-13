# Grafi (Riko Studio)

A paper-notebook CSV analytics studio: upload a table, plot its columns, compare two files, and read the statistics without leaving the page.

## Design
- Warm paper surfaces, ink typography, dotted grid, washi-tape details, and a playful hand-written accent (`Caveat`)
- Light and dark themes with a remembered preference and `prefers-color-scheme` fallback
- Interactive dotted paper that follows the pointer, disabled under `prefers-reduced-motion`
- Type: `Outfit` for display, `Inter` for body, `IBM Plex Mono` for numbers and labels

## Features
- Landing page with a drag-and-drop CSV handoff and two sample-chart sticky notes
- Workspace upload zones with file status, row counts, and a preview when a file is loaded
- Seven chart types (line, bar, area, scatter, pie, doughnut, radar), multi-series Y selection, and per-chart controls
- Side-by-side CSV comparison (grouped bar or overlay line) with matched-key counts
- Dataset insights: filtered data preview, summary statistics, and Pearson correlations
- One-click PNG chart export that preserves the chart background in light and dark themes
- Responsive layout from small phones to wide desktops, with keyboard focus states and reduced-motion support

CSV parsing, charting, preview, and statistics run in the browser. When the Flask + pandas service is reachable, the file is also sent to it for statistics and correlations; otherwise Grafi uses local calculations. There is no account system and no saved history.

## Project Structure
- `frontend/` — Landing page (`index.html`), workspace (`app.html`), shared styles, scripts, and a sample CSV
- `frontend/index.html` + `frontend/app.html` — paper-themed landing and workspace markup
- `frontend/styles.css` — light/dark design tokens, layout, components, responsive rules
- `frontend/app.js` — landing navigation, reveals, CSV handoff
- `frontend/app-page.js` — workspace uploads, Chart.js rendering, comparison, insights, PNG export
- `frontend/paper.js` — theme switch and interactive dotted-paper effect
- `backend/` — optional Flask + pandas API (`/api/health`, `/api/analyze`, `/api/compare`)
- `assets/` — Grafi logo and sample chart illustrations (`sample-revenue.svg`, `sample-compare.svg`)

## Run (Frontend only)
```bash
cd /home/raunak/personal/My_files/Riko/projects/grafi
python3 -m http.server 8000
```
Open: `http://localhost:8000/frontend/`

The workspace works without the backend. Charts, previews, and browser-side statistics still run; the engine pill reports `Browser engine`.

## Run (Backend + Frontend served by Flask)
```bash
cd /home/raunak/personal/My_files/Riko/projects/grafi/backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python app.py
```
Open: `http://localhost:5000/`

With the service running, the workspace reports `Pandas engine` and uses it for statistics and correlations.

## Notes
- Uploads are capped at 5,000 rows; larger files are trimmed with a notice in the workspace.
- Theme preference is stored in `localStorage` under `grafi_theme`.
- Fonts load from Google Fonts; the rest of the app has no external runtime dependencies beyond Chart.js.
