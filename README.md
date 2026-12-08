# Ashish Pradhan — Software Developer Portfolio

React + Python Flask + MySQL portfolio inspired by the uploaded editorial project-board reference. It uses a teal/cream visual system, large typography, project cards, skills, process and contact sections.

## Run the app
npm install
npm run dev

This starts both the Vite frontend and Flask API. Open the frontend at http://localhost:5173; the API health check is at http://localhost:5000/api/health.

Install the backend dependencies once with `python -m pip install -r backend/requirements.txt`. Create the database with `backend/schema.sql`, then configure `DB_HOST`, `DB_USER`, `DB_PASSWORD` and `DB_NAME` in the project-root `.env` file.

The root `.env` is shared by the frontend and backend and is excluded from Git. Only variables prefixed with `VITE_` are made available to frontend code; keep database credentials unprefixed.

The resume button uses the Google Drive link supplied by Ashish. Project URLs are dummy example.com links and should be replaced with real project/SaaS URLs.
