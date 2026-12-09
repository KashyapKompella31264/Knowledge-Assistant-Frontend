# Knowledge Assistant · Web

**A research workspace for understanding system design.**

The React frontend for Knowledge Assistant uses a focused workspace: a compact header, warm paper tones, a central question composer, and a source drawer that opens on request. The interface keeps the question and answer prominent while making retrieval evidence inspectable.

## Features

- Compact suggested questions and a source library populated from the API.
- Answer history within the current session; each request is an independent question.
- Numbered references with supporting excerpts and retrieval distances, available in an on-demand source drawer.
- Clear distinction between passages cited by the model and other retrieved context.
- Light/dark themes, keyboard controls, responsive layout, and reduced-motion support.
- Safe rendering of basic headings, emphasis, code, and references; raw HTML is displayed as text.
- Request timeout, actionable errors, retained failed questions, and one-click retry.

## Run locally

Use **Node.js 22.12+** and start in this `my-app` directory:

```powershell
npm ci
Copy-Item .env.example .env
npm run dev
```

Set `VITE_API_URL` to the backend origin (default: `http://127.0.0.1:8000`). Older values ending in `/ask` are also accepted. Start the companion FastAPI backend using its README. Open **http://localhost:5173**.

## Checks

```powershell
npm run lint
npm test
npm run build
```

API-client tests cover the request contract, rate limits, network failures, timeouts, and malformed responses. GitHub Actions runs lint, tests, and the production build. Browser interaction checks should also cover keyboard submission, failed-request retry, mobile layout, theme switching, and evidence selection.

## Keyboard controls

| Shortcut | Action |
| --- | --- |
| Enter | Ask the current question |
| Shift + Enter | Insert a new line |
| Ctrl/Cmd + Enter | Ask from anywhere in the workspace |
| `/` when the page body is focused | Focus the question field |
| Escape in the question field | Clear the draft |

## Deploy

Set `VITE_API_URL` to your HTTPS API origin before running `npm run build`, then deploy `dist/` to a static host. Configure backend `CORS_ORIGINS` to include that frontend origin. Vite environment variables are public: never put an API key in them. A live API is required; the interface does not fabricate answers when offline.

## Structure

```text
src/App.jsx       Workspace, request lifecycle, evidence and library views
src/App.css       Responsive editorial design and themes
src/Markdown.jsx  Safe React-based text formatting
src/api.js        API contract and recoverable errors
tests/            Node test-runner API-client checks
```

## Portfolio notes

Pair this repository with the backend as one full-stack project. Add an actual deployment link when available and use a real screenshot of the workspace. Answers are grounded in a small set of system design notes; citations and retrieval distance do not guarantee correctness. No factual-accuracy claim is made.
