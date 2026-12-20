<div align="center">

# ARXFORM

### Train with purpose. Track every end. See your progress.

An archery training workspace for recording scores, reviewing sessions, and understanding performance over time.

</div>

---
## Development Status

ARXFORM is currently under active development.
Features, interfaces, and data structures may change.


## What you can do

- **Record training sessions** with your distance, target face, bow division, arrows per end, and notes.
- **Score ends** by placing arrows on a target face or reviewing a target photo.
- **Import a scorecard photo or screenshot** with Gemma. Review extracted arrow scores, correct unreadable values, and save the result as a session.
- **Print a session scorecard** from Past Sessions; use the browser print dialog to print or save it as a PDF.
- **Review past sessions** and revisit their scores.
- **Delete sessions** from Past Sessions; deletion removes the session and all its scores from the local data store.
- **Explore shot analysis** with round-level trends and a session-by-session end-score graph.
- **Track quick stats** such as career points, career arrows, bullseyes (9s and 10s), and personal bests grouped by distance and target-face size.

## Get started

You’ll need [Node.js](https://nodejs.org/) and npm.

```sh
git clone https://github.com/anthonykongoasa/ARXFORM
cd ARXFORM
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173). The app starts with a demo-only login screen; continue to enter the workspace. It does not create an account or authenticate a user.

The development server starts both services:

| Service | Address | Purpose |
| --- | --- | --- |
| Web app | `http://localhost:5173` | Vite + React interface |
| API | `http://localhost:3001` | Express session API |

The frontend proxies `/api` requests to the backend. The backend reads `PORT` from the root `.env` file and defaults to `3001`.

## Data

Sample Session data is stored locally in [`backend/data/store.json`](./backend/data/store.json). The backend creates the file if it does not exist. Keep a backup before replacing or editing the store.

## Project structure

```text
backend/
  data/                 Local session data
  src/                  Express API
frontend/
  src/
    lib/                Scoring, statistics, and shared types
    screens/            Session, history, analysis, and workspace views
    App.tsx             Workspace shell and navigation
    styles.css          Application styles
index.html              Vite entry point
```

## Useful commands

```sh
npm run dev       # Start the frontend and backend
npm run build     # Type-check and create a production frontend build
npm test          # Run the test suite
npm run preview   # Preview the production build
```

## Built with

React · TypeScript · Vite · Express · Vitest
