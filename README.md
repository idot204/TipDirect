# TipDirect

TipDirect is a web-based SaaS application for UPI-based digital tipping via QR
codes, designed for restaurants and cafés in India. It supports restaurant
admin onboarding, guest tipping flows, and a platform admin dashboard for
global insights and moderation of mode changes.【F:memory/PRD.md†L1-L83】

## Tech Stack

- **Frontend:** React, react-router-dom, Tailwind CSS, Shadcn/UI.【F:memory/PRD.md†L70-L73】
- **Backend:** Python, FastAPI, Pydantic.【F:memory/PRD.md†L70-L74】
- **Database:** MongoDB.【F:memory/PRD.md†L72-L75】

## Repository Structure

- `backend/` – FastAPI service and API tests.
- `frontend/` – React UI application.
- `memory/PRD.md` – Product requirements and feature inventory.

## Local Development

### Backend

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn server:app --reload
```

### Frontend

```bash
cd frontend
npm install
npm start
```

## Testing

Backend tests live under `backend/tests/`. Run them from the repository root:

```bash
pytest backend/tests
```
