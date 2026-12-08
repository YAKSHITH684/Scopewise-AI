# BUILD FROM SCRATCH: ScopeWise AI

Act as a senior full-stack engineer, AI engineer, UI/UX designer and software architect.

Build a complete, production-quality web application from scratch named:

**ScopeWise AI – Evidence-Based Project Scope & Requirement Analyzer**

Do not create just a landing page or UI prototype. Build a fully functional application with frontend, backend, AI integration, requirement verification and testing.

## 1. PROJECT OBJECTIVE

Freelancers and small teams receive incomplete project requests through chats and emails. Vague descriptions, missing deliverables, unclear deadlines and undefined responsibilities cause misunderstandings, scope creep and rework.

ScopeWise AI converts one pasted client request into an editable, evidence-based project brief.

The system must never present assumptions as confirmed requirements.

## 2. TECHNOLOGY STACK

Frontend:
- Next.js (App Router)
- TypeScript
- Tailwind CSS
- Lucide React icons

Backend:
- Python 3.12+
- FastAPI
- Pydantic
- Uvicorn

AI:
- Groq API
- Llama model
- Structured JSON responses

Deployment:
- Render
- GitHub

No database and no authentication are required.

## 3. DESIGN REQUIREMENTS

Create a premium, modern SaaS interface.

Design direction:
- Professional light theme.
- Clean white and subtle grey backgrounds.
- Indigo and violet accent colors.
- Modern typography.
- Responsive layouts.
- Smooth transitions and micro-interactions.
- Professional cards and dashboard components.
- Consistent spacing and visual hierarchy.

The interface should look like a polished commercial SaaS product, not a basic student project.

## 4. APPLICATION PAGES

### A. Landing Page

Include:
- ScopeWise AI branding.
- Hero heading: Turn Vague Requests Into Clear Project Briefs.
- Short product explanation.
- Primary CTA: Analyze Project Request.
- Feature overview.
- How it works section.
- Example project analysis.
- Footer.

### B. Project Analyzer

Create a workspace where users can:
- Paste a project request.
- Enter a project name (optional).
- View input character count.
- Clear the input.
- Analyze the request.

### C. Analysis Dashboard

Display the original request alongside the analysis.

Create the following sections:

1. Confirmed Requirements
2. Unclear Requirements
3. Missing Information
4. Scope Risk Analysis
5. Development Readiness
6. Deliverables Checklist
7. Client Clarification Questions
8. Generated Project Brief

Every extracted confirmed or unclear item must include its original supporting phrase.

Highlight corresponding phrases in the original request.

### D. Editable Brief

Generate an editable project brief containing:
- Project overview.
- Objectives.
- Confirmed deliverables.
- Confirmed features.
- Constraints.
- Deadlines, when explicitly stated.
- Responsibilities, when explicitly stated.
- Acceptance criteria, only when explicitly stated.
- Unresolved fields marked "To be confirmed".

Allow users to edit and copy the brief.

## 5. AI FUNCTIONALITY

Implement real AI functionality using Groq and a Llama model.

The AI should:

1. Extract explicitly stated requirements.
2. Identify deliverables and features.
3. Extract deadlines and responsibilities.
4. Detect vague expressions such as modern, simple, quickly and ASAP.
5. Identify missing information.
6. Identify conflicting requirements.
7. Generate client clarification questions.
8. Generate a structured project brief.

Use a strict Pydantic-compatible JSON schema.

Do not fabricate information.

## 6. REQUIREMENT CLASSIFICATION

Every requirement must have one of three labels:

CONFIRMED:
Explicitly mentioned in the original request.

UNCLEAR:
Mentioned, but insufficiently specific or ambiguous.

MISSING:
Important information not provided in the request.

For every confirmed and unclear requirement, provide an exact supporting quotation.

The backend must verify every quotation against the original request. Reject unsupported quotations.

Missing information must not have fabricated quotations.

## 7. SCOPE RISK ANALYZER

Implement an explainable risk scoring system.

Identify:
- Vague descriptions.
- Missing deliverables.
- Undefined deadlines.
- Unclear responsibilities.
- Conflicting statements.
- Undefined acceptance criteria.

Display:
- Risk score.
- Risk level.
- Individual risk factors.
- Explanation for every identified risk.

Do not present the score as a scientifically validated prediction.

## 8. DEVELOPMENT READINESS ENGINE

Evaluate whether the project has sufficient information to begin development.

Display:
- Readiness score.
- Readiness status.
- Unresolved requirements.
- Critical blockers.
- Recommended next actions.

Explain how the score was calculated.

## 9. CLIENT QUESTION GENERATOR

Generate prioritized clarification questions.

Three categories:
- MUST ASK
- SHOULD ASK
- NICE TO HAVE

Questions must address actual gaps identified in the original request.

Allow copying individual questions and all questions.

## 10. CLIENT ANSWER LOOP

Allow users to paste additional client responses.

Re-analyze the original request together with the new response.

Update requirement classifications and supporting quotations while preserving the source of each statement.

## 11. BACKEND API

Implement these endpoints:

POST /analyze
- Accept project request.
- Extract requirements.
- Verify quotations.
- Calculate risk and readiness.
- Generate structured output.

POST /answer
- Accept original request and client response.
- Update the requirement analysis.

POST /questions
- Generate prioritized clarification questions.

GET /health
- Return backend health status.

Add:
- Pydantic validation.
- Error handling.
- Input length limits.
- CORS configuration.
- Rate limiting.
- API documentation.

## 12. FRONTEND AND BACKEND INTEGRATION

Use environment variables.

Frontend:
NEXT_PUBLIC_API_BASE_URL

Backend:
GROQ_API_KEY
FRONTEND_URL

Never expose API keys in frontend code.

Do not hardcode localhost URLs into production configurations.

## 13. PRIVACY AND RESPONSIBLE AI

- No user accounts.
- No database.
- No persistent storage of pasted client requests.
- Keep AI API credentials on the backend.
- Allow users to edit AI-generated results.
- Clearly distinguish facts from unclear and missing information.
- Never invent requirements.

Remember that external AI providers may process submitted text according to their own service policies; do not claim that external processing is equivalent to zero data retention.

## 14. PROJECT STRUCTURE

Create a clean monorepo:

ScopeWise-AI/
    frontend/
    backend/
    README.md
    .gitignore
    render.yaml

Frontend should contain organized components, app routes, API utilities and types.

Backend should contain:
- app/main.py
- app/routes/
- app/services/
- app/models/
- app/core/
- requirements.txt

Add suitable tests for the backend and frontend.

## 15. DEVELOPMENT ORDER

Work in the following order:

PHASE 1:
Create the folder structure and initialize frontend and backend.

PHASE 2:
Build the complete responsive frontend.

PHASE 3:
Implement FastAPI endpoints and Pydantic schemas.

PHASE 4:
Integrate Groq AI.

PHASE 5:
Implement exact quotation verification.

PHASE 6:
Implement risk scoring and readiness assessment.

PHASE 7:
Implement brief generation and question generation.

PHASE 8:
Connect frontend and backend.

PHASE 9:
Run tests and fix all errors.

PHASE 10:
Prepare Render deployment configuration.

## IMPORTANT DEVELOPMENT RULES

- Start from an empty project directory.
- Create actual working source files.
- Do not stop after generating a design.
- Do not use fake AI responses.
- Do not use hardcoded sample results as production functionality.
- Do not skip backend implementation.
- Do not expose secrets.
- Do not claim tests passed unless they actually ran.
- Explain each development phase.
- Preserve a clean, maintainable architecture.
- Ask before overwriting any existing user files.

Start with Phase 1. Inspect the working directory, create the complete project structure and initialize the frontend and backend. Then proceed phase by phase.