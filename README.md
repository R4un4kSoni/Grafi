# Grafi (Riko Studio)

A simple CSV visualization web app with a modern landing page and a graph workspace.

## Features
- Landing page with hero video, features, and project info
- Upload CSV from landing page and continue to workspace
- Generate graphs from CSV (line, bar, area, scatter, pie, doughnut, radar)
- Compare two CSV files (shared key + numeric value)
- Pandas-based CSV analysis via Flask backend (`/api/analyze`)

## Project Structure
- `frontend/` — landing page + graph workspace UI
- `backend/` — Flask + pandas API for CSV analysis
- `assets/` — logo and background video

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

The workspace will use the pandas backend for analysis when available, and falls back to local browser analysis if not.
