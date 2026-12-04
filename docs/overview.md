# Platform Overview & Architecture Baseline
---

Version: 1.1\
Last updated: 2026-12-04\
Architecture baseline: Durable state (PostgreSQL) + isolated Docker containers for tool execution

## Changelog
---

| Version | Date | Changes |
| --- | --- | --- |
| 1.1 | 2026-12-04 | Docker-only baseline (SmolVM moved to "not now"); 4 roles (Platform Admin, Open User, Company Admin, Company User) with Open User as the G1 focus; multi-tenant workspaces and open sign-up; tenants bring their own model API keys or use the platform-hosted local model; per-tenant data policy and data privacy NFR; bot versions saved from M1; Work Reminder defined as Triage → Action (HITL) → Notifier; G1 integrations (Gmail, Google Calendar, Telegram, Zalo); G3 starts after G1 is done (not optional); Better Auth chosen for login |
| 1.0 | — | First draft |

## Purpose & Scope
---

This document defines the functional and non-functional requirements for a web-based AI agent platform capable of creating, orchestrating, sandboxing, and monitoring autonomous agents.\
The system decouples agent state (stored durably in PostgreSQL) from tool execution (run inside isolated Docker containers). The platform launches on a single Linux host with Docker Compose for early deployments, and is designed so it can later scale out to many concurrent agents without architectural rewrites (queue between API and workers, all LLM calls through a gateway, a unique `run_id` per run). MicroVM sandboxes (e.g. SmolVM) are not used for now.

The platform is multi-tenant: every account belongs to one workspace (tenant). Each tenant's data is fully separated from other tenants.

## Goals & Delivery Order
---

| Goal | Description | When |
| --- | --- | --- |
| **G1** | Bot platform: users create, configure, test, and run their own bots (first bot: Work Reminder) | Month 1 (M1–M2) |
| **G2** | Local LLM hosted by the platform, alongside cloud models | Month 1–2 (M3) |
| **G3** | AI Software Factory built from bots | Month 2 (M3–M4), starts after G1 is done |

## User Roles & Actors
---

| Actor | Role description | Scope |
| :---: | --- | :---: |
| Platform Admin | Runs the whole platform (the project team). Manages all tenants and accounts (view, suspend, delete), bot templates, the global tool (MCP) list, platform-hosted local models, and global limits. Sees platform health and usage **metrics only**, never tenant content (emails, chats, run inputs/outputs) | G1 |
| Open User | Signs up alone and gets a **personal workspace**: acts as both admin and user of that workspace (similar to OpenMausBot). Adds their own model API key or uses the platform-hosted local model; creates bots from scratch or from a template; chooses agents, instructions, model, tools/MCP, triggers and schedule; connects personal accounts (Gmail, Calendar, Telegram, Zalo); approves write actions; sees their own runs and evaluation results | **G1 focus** |
| Company Admin | Manages a **company workspace**. Brings the company's model API keys; sets the company data policy (allowed AI providers, cloud allowed or not); creates, configures, preview-tests, versions, and rolls back bots; decides which tools users may connect; manages users and per-bot permissions (view / use / edit); sets cost limits; monitors quality and safety in the Evaluation Dashboard | Later |
| Company User | Signs in with email and uses bots created by their Company Admin (via chat, schedules, or events). Can adjust **safe settings only**: what to watch, schedule / time, quiet hours, notification channels, and which allowed MCP tools to connect. **Cannot change the model** (set by the Company Admin). Approves, edits, or rejects write actions on their own data; rates output quality (Helpful / Noisy / Inaccurate) | Later |
| Agents | Execute tasks when triggered (chat, schedule, tool event, or hand-off from another bot); read data from connected tools (read-only by default); return responses, files, or notifications; propose write actions that need approval; log every step to EvalDB | G1 |
| Evaluation System & LLM-as-Judge (System Actor) | Logs 100% of runs into EvalDB, runs rule-based safety and budget checks, scores output quality with LLM-as-judge using versioned rubrics, compares judge scores with human ratings, and flags new bot versions whose quality drops | G1 |
| External Tools & Notification Channels (External System) | Work tools connected via API/MCP (Gmail, Google Calendar first; GitHub, Jira, Slack, Teams later) provide data/events and receive write operations only after approval. Notification channels (web inbox, Telegram, Zalo, Slack, email) deliver alerts and digests | G1 |

## Tech stack
---

| Layer | Components & Tech | Pinned Versions & Notes |
| --- | --- | --- |
| **1. UI & Orchestration** | Next.js (App Router), FastAPI (Async), Better Auth (login) | Next.js 16.5.0, React 19.3.1, TypeScript 6.0.3, Tailwind CSS 4.3.5, shadcn CLI 4.24.0; FastAPI 0.165.1, Uvicorn 0.55.0, Pydantic 2.14.4; Better Auth 1.7.29 |
| **2. Communication Spine** | Redis Streams, Redis Pub/Sub | Redis 8.10 (`redis:8.10`), redis-py 8.2.0 |
| **3. Execution Layer (Workers)** | LangGraph (Python) + our own harness (G1, G2); DeepSeek Harness for G3 later, after G1 is done | LangGraph 1.2.25, langgraph-checkpoint-postgres 3.2.1, langchain-core 1.9.0, langchain-openai 1.8.6, langchain-ollama 1.2.0, langchain-mcp-adapters 0.3.2; DeepSeek Harness version chosen when G3 starts (0.2.2-rc.5 as of Dec 4, 2026) |
| **4. Data & Caching** | PostgreSQL (with Row-Level Security), Redis, Persistent Volume | PostgreSQL 18.7 (`postgres:18.7`), SQLAlchemy 2.1.9, Alembic 1.20.1, psycopg 3.3.9; Redis 8.10 (includes Redis Stack features) |
| **5. LLM Gateway & Observability** | LiteLLM Proxy (Cloud + vLLM/Ollama), Langfuse (from M3) | LiteLLM 1.112.1 (official image only; avoid hacked 1.82.7, 1.82.8, 1.107.0), vLLM 0.34.0, Ollama 0.40.19; Langfuse Python SDK 5.3.0 (server version TBD at M3) |
| **6. Dev Environment** | Python, Node.js, Package Managers, Docker, Reverse Proxy, Testing | Python 3.12, uv 0.13.12, Node.js 26 LTS, pnpm 12.26.0, Docker Engine + Compose v2, Caddy 2.11, pytest 9.2.0, pytest-asyncio 1.5.0, Playwright 1.65 (Python 1.65.3, `@playwright/test` 1.65.2), pip-audit 2.10.1 |
