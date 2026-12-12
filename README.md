# Grafi (Riko Studio)

A modern, studio-grade CSV visualization and dataset intelligence web app.

## Features
- Dark obsidian & emerald glassmorphic UI (`Plus Jakarta Sans` + `Space Grotesk` + `JetBrains Mono`)
- Curtain-scroll landing page with scroll-triggered reveals, range-triggered typing animations, and drag-and-drop CSV handoff
- Clean Analytics Workspace with drag-and-drop upload zones, segmented chart-type picker (7 chart styles), dark-calibrated Chart.js visuals, and PNG chart export
- Side-by-side CSV comparison (`Grouped Bar` and `Overlay Line`)
- Tabbed Dataset Intelligence (`Data Preview` with live filter, `Statistics` including median & std dev, and `Correlations` via Flask + pandas or browser fallback)

## Project Structure
- `frontend/` — Landing page (`index.html`) + Analytics Workspace (`app.html`)
- `backend/` — Flask + pandas API (`/api/health`, `/api/analyze`, `/api/compare`)
- `assets/` — Brand logo and hero background video

## Run (Frontend only)
```bash
cd /home/raunak/personal/My_files/Riko/projects/grafi
python3 -m http.server 8000
```
Open: `http://localhost:8000/frontend/`

## Run (Backend + Frontend served by Flask)
```bash
cd /home/raunak/personal/My_files/Riko/projects/grafi/backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python app.py
```
Open: `http://localhost:5000/`
