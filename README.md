# Consultor Chat

An asynchronous AI chat application for motorcycle consortium consulting. Users sign in, describe their preferred motorcycle category and monthly budget, and receive tailored recommendations from a product catalog powered by an n8n AI workflow.

## Introduction

Consultor Chat decouples HTTP request handling from slow LLM calls using a background queue and idempotent run tracking:

- **API & Worker (`api/`)**: NestJS, Prisma (PostgreSQL), BullMQ (Redis), and JWT authentication.
- **AI Orchestration (`n8n/`)**: Exported n8n workflow triggered by the worker with conversation history and the motorcycle catalog (`api/products.json`).
- **Frontend (`web/`)**: React, Vite, and TypeScript with cookie-based auth persistence, multi-chat history, polling deduplication, and thinking/error states.

## Quick Start

### Prerequisites

- [Node.js](https://nodejs.org) (v20+ LTS) and npm
- [Docker](https://www.docker.com) and Docker Compose

### 1. Configure environment variables

```bash
cp .env.example .env
cp api/.env.example api/.env
cp web/.env.example web/.env
```

- **`.env`**: Set `POSTGRES_PASSWORD`, `REDIS_PASSWORD`, `N8N_ENCRYPTION_KEY`, and `N8N_WEBHOOK_SECRET`.
- **`api/.env`**: Match `DATABASE_URL` and `REDIS_PASSWORD` to `.env`, set a random 32+ byte `JWT_SECRET`, and set `N8N_WEBHOOK_URL` to your n8n webhook URL.
- **`web/.env`**: Keep `VITE_API_BASE_URL=/api` in local dev to proxy requests through Vite to `http://localhost:3000`.

### 2. Start infrastructure

```bash
docker compose up -d
```

Starts PostgreSQL (`5432`), Redis (`6379`), and n8n (`5678`).

### 3. Configure the n8n workflow

1. Open [http://localhost:5678](http://localhost:5678) and finish initial setup.
2. Import [`n8n/workflow.json`](n8n/workflow.json).
3. Attach your LLM provider credential (e.g., OpenAI) to the chat model node.
4. Activate the workflow and confirm `N8N_WEBHOOK_URL` in `api/.env` matches the **Webhook** node URL.

### 4. Run the API & Worker

```bash
cd api
npm install
npm run prisma:generate
npm run prisma:migrate
npm run start:dev
```

API listens on `http://localhost:3000` (with the BullMQ worker running in-process).

### 5. Run the Frontend

```bash
cd web
npm install
npm run dev
```

Web app listens on `http://localhost:5173`.

### 6. Run tests

```bash
# API unit tests
cd api && npm test

# API E2E tests (requires PostgreSQL and Redis)
cd api && npm run test:e2e

# Frontend tests
cd web && npm test
```

## Architecture

1. The user sends a message from `web/` to `POST /chats/:chatId/messages`.
2. The NestJS API persists the user message, creates a `Run` (`queued`), enqueues a BullMQ job in Redis, and returns `201 Created` immediately.
3. The BullMQ worker processes the job, marks the run `processing`, and calls the n8n webhook synchronously with the chat history and catalog (`api/products.json`).
4. On success, the AI reply is stored with a `UNIQUE(run_id, role)` constraint for idempotency and the run transitions to `completed`. Retries are handled by BullMQ; permanent failures mark the run `failed`. Sending a new message while a run is active marks the previous run `cancelled`.
5. The frontend polls `GET /chats/:chatId/messages` every 2 seconds and deduplicates messages by ID.

### Flow Diagram

![Message processing flow](docs/fluxo.png)

### Entity-Relationship Diagram

![Database schema](docs/der.png)

### Repository Structure

```text
.
├── api/                 # NestJS API, Prisma schema/migrations, BullMQ worker, catalog
├── web/                 # React + Vite frontend
├── n8n/                 # Exported n8n workflow and local stack config
├── docs/                # Flow diagram, DER, and architecture decisions
└── docker-compose.yml   # PostgreSQL, Redis, and n8n services
```

For detailed architectural trade-offs and design rationale, see [`docs/decisoes.md`](docs/decisoes.md).
