# MindPulse — Student Mental Health Predictor (Frontend)

A React + Tailwind dashboard for your FastAPI `StudentData` → `/predict` model. No backend changes needed — CORS is already open (`allow_origins=["*"]`) in your `main.py`.

## 1. Run the backend

```bash
python -m uvicorn main:app --port 2200 --reload
```

Confirm it's up at `http://127.0.0.1:2200/`.

## 2. Install the frontend

Unzip this project, then from its root:

```bash
npm install
npm run dev
```

Open the URL Vite prints (defaults to `http://localhost:5173`).

## Project structure

```
mental-health-dashboard/
├── index.html
├── package.json
├── postcss.config.js
├── tailwind.config.js
├── vite.config.js
└── src/
    ├── index.css     # Tailwind directives + base styles
    └── index.jsx     # Entire app: form, validation, axios call, result gauge
```

## Notes

- `API_BASE_URL` and `MAX_SCORE` are constants at the top of `src/index.jsx` — change `MAX_SCORE` if your model's `predicted_mental_health_score` isn't on a 0–10 scale.
- Client-side validation mirrors the Pydantic constraints (age 10–100, all hour fields 0–24, `daily_unlocks` ≥ 0, required selects). Errors from a `422` response are also mapped back onto the matching form fields.
- Network failures (backend not running) and other HTTP errors show a message inside the result card instead of a blank/broken UI.
