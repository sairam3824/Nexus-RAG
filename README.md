# Nexus RAG

MIT-licensed multimodal RAG application for uploading documents into knowledge bases and chatting with grounded, citation-backed answers.

## Overview

Nexus RAG combines a Next.js dashboard, a FastAPI backend, Celery workers, PostgreSQL with `pgvector`, Redis, and OpenAI-powered extraction plus retrieval. It is designed for local development with Docker and for production-style deployment patterns.

## Features

- Knowledge-base based document organization
- Multimodal ingestion for documents and images
- OCR and semantic extraction for image uploads
- Chunking and embedding generation for retrieval
- `pgvector`-backed semantic search
- Citation-aware chat responses
- Persistent document and conversation history
- Next.js dashboard with authentication and upload workflows
- Docker-based local stack plus smoke-test and verification scripts

## Tech Stack

### Frontend

- Next.js 15 App Router
- TypeScript
- Tailwind CSS

### Backend

- FastAPI
- SQLAlchemy
- Alembic
- Celery
- Redis

### Data and AI

- PostgreSQL
- `pgvector`
- OpenAI API
- Local storage with optional S3-compatible configuration

## Architecture

```mermaid
flowchart LR
    U["User"] --> W["Next.js Web App"]
    W --> P["API Proxy + Session Cookie"]
    P --> A["FastAPI API"]
    A --> DB["PostgreSQL + pgvector"]
    A --> R["Redis"]
    R --> C["Celery Worker"]
    C --> S["Local or S3 Storage"]
    A --> O["OpenAI API"]
    C --> O
```

## Repository Layout

```text
.
├── apps/
│   └── web/                  # Next.js frontend
├── backend/
│   ├── alembic/              # database migrations
│   ├── app/                  # FastAPI app, services, models, tasks
│   ├── scripts/              # backend helpers such as demo seeding
│   ├── tests/                # backend test suite
│   └── data/                 # local uploaded files during development
├── scripts/                  # root development and smoke scripts
├── docker-compose.yml        # local multi-service stack
├── Makefile                  # convenience commands
├── package.json              # root scripts
└── LICENSE                   # MIT license
```

## Supported File Types

### Images

- `png`
- `jpg`
- `jpeg`
- `webp`

### Documents

- `pdf`
- `txt`
- `md`
- `docx`
- `csv`
- `json`

## How It Works

1. Create a knowledge base.
2. Upload one or more supported files.
3. The backend stores the file, creates a processing job, and hands work to Celery.
4. Content is extracted, chunked, embedded, and indexed in PostgreSQL with `pgvector`.
5. Chat requests retrieve relevant chunks and generate grounded answers with citations.

## API Surface

All backend routes are mounted under `/api/v1`.

### Auth

- `POST /auth/register`
- `POST /auth/login`
- `GET /auth/me`

### Knowledge Bases

- `GET /knowledge-bases`
- `POST /knowledge-bases`
- `PATCH /knowledge-bases/{id}`
- `DELETE /knowledge-bases/{id}`

### Documents

- `GET /documents`
- `POST /documents/upload`
- `GET /documents/{id}`
- `POST /documents/{id}/reprocess`
- `DELETE /documents/{id}`

### Conversations

- `GET /conversations`
- `POST /conversations`
- `GET /conversations/{id}`
- `POST /conversations/chat`

### Other

- `GET /dashboard/summary`
- `GET /settings/app`
- `GET /healthz`

## Getting Started

### Prerequisites

- Docker Desktop
- Node.js 20+
- Python 3.12+
- An OpenAI API key

### Environment Setup

Create your local environment file:

```bash
cp .env.example .env
```

Important variables:

- `OPENAI_API_KEY`
- `APP_SECRET`
- `DATABASE_URL`
- `REDIS_URL`
- `OPENAI_CHAT_MODEL`
- `OPENAI_VISION_MODEL`
- `OPENAI_EMBEDDING_MODEL`
- `STORAGE_BACKEND`
- `LOCAL_STORAGE_PATH`
- `WEB_ORIGIN`
- `BACKEND_INTERNAL_URL`

## Run With Docker

Start the full stack:

```bash
docker compose up --build -d
```

Apply database migrations:

```bash
docker compose exec backend alembic upgrade head
```

Seed the optional demo user:

```bash
docker compose exec backend python scripts/seed_demo.py
```

Open:

- Web: [http://localhost:3000](http://localhost:3000)
- API health: [http://localhost:8000/healthz](http://localhost:8000/healthz)

Stop the stack:

```bash
docker compose down
```

Remove containers plus volumes:

```bash
docker compose down -v
```

## Run Locally

The root development script is the easiest option. It starts the frontend, backend, and worker locally, and will also start Dockerized Postgres and Redis when Docker is available.

```bash
npm run dev
```

What the script does:

- Loads values from `.env`
- Starts Postgres and Redis with Docker when available
- Runs Alembic migrations
- Starts FastAPI on port `8000`
- Starts the Celery worker
- Starts Next.js on port `3000`

### Manual Local Startup

If you want to run services separately:

#### Backend API

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
alembic upgrade head
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

#### Worker

```bash
cd backend
source .venv/bin/activate
celery -A app.worker.celery_app worker --loglevel=INFO -Q documents,celery
```

#### Frontend

```bash
cd apps/web
npm install
npm run dev
```

## Verification

Run the full verification suite:

```bash
npm run verify
```

This covers:

- Backend tests
- Frontend type-checking
- Frontend linting
- Frontend production build

Run the smoke flow against a running app:

```bash
npm run smoke
```

The smoke script exercises registration, knowledge-base creation, upload, ingestion, and chat.

## Useful Scripts

- `npm run dev`
- `npm run dev:web`
- `npm run dev:backend`
- `npm run dev:worker`
- `npm run migrate`
- `npm run verify`
- `npm run smoke`

## Security Notes

- OpenAI API keys stay on the server side
- Browser requests go through the Next.js proxy layer
- Session cookies are `httpOnly`
- Auth and chat routes are rate-limited
- Production config validation rejects unsafe defaults

## Deployment Notes

For production, plan around:

- Managed PostgreSQL with `pgvector`
- Managed Redis
- S3-compatible object storage if not using local storage
- Secrets management
- Reverse proxy and TLS termination
- Observability and log aggregation

## License

This project is licensed under the MIT License. See [LICENSE](./LICENSE).
