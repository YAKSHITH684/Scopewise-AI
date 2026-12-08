# ScopeWise AI — Evidence-Based Project Scope & Requirement Analyzer

ScopeWise AI converts unstructured client project requests into verified, editable, evidence-based project briefs, advanced scoping deliverables, conversational AI chat, voice discovery/briefing agents, and user accounts. Every confirmed or unclear requirement is cross-checked verbatim against the client's original text—unsupported AI quotations are rejected, and missing details are never fabricated.

---

## Architecture Overview

- **Frontend (`frontend/`)**: Next.js (App Router), JavaScript / JSX, Tailwind CSS, Lucide React (Times New Roman typography)
- **Backend (`backend/`)**: Python 3.12+, FastAPI, Pydantic v2, Uvicorn, Groq Python SDK (Llama + Whisper)
- **Privacy & Storage**: Client project requests, analyses, proposals, chat turns, and voice notes are processed ephemerally without persistent project database storage. Authentication accounts and single-use password reset tokens are stored locally in SQLite (`scopewise_auth.db`).

```text
Scopewise AI/
├── backend/
│   ├── app/
│   │   ├── core/          # Settings, exception handlers, sliding-window rate limiter
│   │   ├── models/        # Pydantic schemas (core, advanced, chat, voice, auth)
│   │   ├── routes/        # /health, /auth/*, /analyze, /answer, /questions, /advanced/*, /chat, /voice/*
│   │   ├── services/      # Groq client, quote verifier, risk & readiness, brief, PDF, chat, voice, auth
│   │   └── main.py        # FastAPI application entrypoint
│   ├── tests/             # Pytest unit & integration tests
│   ├── .env.example
│   ├── pytest.ini
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── app/           # Landing (/), Workspace (/analyze), Auth (/login, /signup, /forgot-password, /reset-password, /account)
│   │   ├── components/    # Dashboard, 7 Advanced AI modules, Scope Chatbot drawer, Voice Agents panel
│   │   ├── lib/           # API, Auth, Advanced/Chat/Voice clients, sample presets
│   │   └── __tests__/     # Vitest unit & component tests
│   ├── .env.example
│   └── package.json
├── .gitignore
├── render.yaml
└── README.md
```

---

## Local Setup (Windows Command Prompt `cmd.exe` or PowerShell)

### 1. Backend (FastAPI + Groq)

```bat
cd /d "C:\Users\yaksh\OneDrive\Doc\PROJECTS\Scopewise AI\backend"
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```

> **Windows Device Guard note:** Always run `.\.venv\Scripts\python.exe -m uvicorn ...` and `.\.venv\Scripts\python.exe -m pytest -v` rather than `.exe` shims directly.

Interactive OpenAPI docs: `http://localhost:8000/docs`

### 2. Frontend (Next.js)

```bat
cd /d "C:\Users\yaksh\OneDrive\Doc\PROJECTS\Scopewise AI\frontend"
npm run dev
```

Open `http://localhost:3000`.

---

## Running Tests & Linting

### Backend Tests (`pytest`)
```bat
cd /d "C:\Users\yaksh\OneDrive\Doc\PROJECTS\Scopewise AI\backend"
.\.venv\Scripts\python.exe -m pytest -v
```

### Frontend Tests & Lint (`vitest`, `eslint`, `next build`)
```bat
cd /d "C:\Users\yaksh\OneDrive\Doc\PROJECTS\Scopewise AI\frontend"
npm test
npm run lint
npm run build
```

---

## API Endpoints

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/health` | Backend health status, active model, and `GROQ_API_KEY` readiness |
| `POST` | `/auth/signup`, `/auth/login`, `/auth/forgot-password`, `/auth/reset-password`, `/auth/change-password`, `/auth/logout` | User authentication and password recovery |
| `GET` | `/auth/me` | Authenticated user profile |
| `POST` | `/analyze` | Extracts requirements, verifies verbatim quotes, scores risk & readiness, generates brief & questions |
| `POST` | `/answer` | Re-analyzes `original_request` + `client_response` preserving source attribution |
| `POST` | `/questions` | Generates prioritized (`MUST_ASK`, `SHOULD_ASK`, `NICE_TO_HAVE`) clarification questions |
| `POST` | `/advanced/scope-creep` | AI Scope Creep Detector comparing original vs updated requests |
| `POST` | `/advanced/timeline` | AI Project Timeline Estimator with critical path and dependencies |
| `POST` | `/advanced/budget` | Smart Budget & Cost Estimator |
| `POST` | `/advanced/change-tracker` | Multi-version AI Requirement Change Tracker |
| `POST` | `/advanced/proposal`, `/advanced/proposal/pdf` | Professional Proposal Generator and PDF export |
| `POST` | `/advanced/traceability` | Requirement Traceability Matrix (RTM) |
| `POST` | `/advanced/negotiation` | AI Project Negotiation Assistant drafts |
| `POST` | `/chat` | Evidence-grounded ScopeWise AI Chatbot |
| `POST` | `/voice/transcribe`, `/voice/agent` | Groq Whisper audio transcription and Voice Agents |
