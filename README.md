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

You’ll need [Node.js](https://nodejs.org/) and pnpm. The repository pins pnpm `11.13.0` in `package.json`.

```sh
git clone https://github.com/anthonykongoasa/ARXFORM
cd ARXFORM
corepack enable
pnpm install
pnpm run dev
```

Open [http://localhost:5173](http://localhost:5173). The app starts with a demo-only login screen; continue to enter the workspace. It does not create an account or authenticate a user.

The development server starts both services:

| Service | Address | Purpose |
| --- | --- | --- |
| Web app | `http://localhost:5173` | Vite + React interface |
| API | `http://localhost:3001` | Express session API |

The frontend proxies `/api` requests to the backend. The backend reads `PORT` from the root `.env` file and defaults to `3001`.

## RF-DETR inference (optional)

The existing `/api/ai/vision` endpoint uses Gemma for vision analysis unless `RFDETR_SERVICE_URL` is configured. With RF-DETR enabled, Express sends the image to the separate Python service for impact-point and target-paper detections, then asks Gemma for scoring-face geometry constrained by the detected target box. Target centers, radii, and arrow positions returned by the vision endpoint are all measured in pixels of the normalized uploaded image. If Gemma's estimate is outside the box or implausible, ARXFORM uses a conservative estimate from the box. The review shows the normalized source photo with detected impact marks and lets the user move or resize the estimated center-radius circle, or draw a replacement. Impact positions and scores are recalculated from that same circle before the user adds them to an end. The target model does not detect ring boundaries, and this circular workflow does not correct for camera perspective.

Install the Python dependencies and start the inference service in a separate terminal:

```sh
python3 -m venv backend/vision_service/.venv
source backend/vision_service/.venv/bin/activate
pip install -r backend/vision_service/requirements.txt

export RFDETR_CHECKPOINT="/path/to/checkpoint_best_ema.pth"
export RFDETR_DEVICE="cpu"
pnpm run dev:vision
```

Set `RFDETR_SERVICE_URL=http://127.0.0.1:8001/predict` in the root `.env` to enable it in Express. The Python service always uses a confidence threshold of `0.2`. Set `RFDETR_CHECKPOINT` to the trained `.pth` artifact; keep model weights and dataset files outside the repository. `RFDETR_DEVICE` accepts the device supported by the installed RF-DETR/PyTorch runtime. The Python service validates the checkpoint's `impact_point` and `target` class names and filters out target boxes. Keep the existing Gemma/Ollama service available for target-face geometry.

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
pnpm run dev       # Start the frontend and backend
pnpm run build     # Type-check and create a production frontend build
pnpm test          # Run the test suite
pnpm run preview   # Preview the production build
```

## Built with

React · TypeScript · Vite · Express · Vitest
