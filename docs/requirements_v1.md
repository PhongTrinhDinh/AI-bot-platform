# Functional Requirements Document (FRD)
---

Version: 1.1\
Status: Draft\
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

## Functional Requirements
---

| ID | Category | Requirement | Description | Milestone / Scope |
| --- | --- | --- | --- | --- |
| **FR-1.1** | Access & Workspace | Web login | Users open the self-hosted web app in a browser and sign in with email (Better Auth) | M1 |
| **FR-1.2** | Access & Workspace | Role-based access | M1: Platform Admin and Open User (admin + user of their own personal workspace). Later: Company Admins create, configure, test, version, and set view/use/edit permissions per bot; Company Users only use assigned bots and adjust safe settings (what to watch, schedule, quiet hours, notification channels, allowed MCP tools). Company Users cannot change the model | M1 (Open User), later (Company) |
| **FR-1.3** | Access & Workspace | Multi-tenant workspaces | Every account belongs to exactly one tenant (`personal` or `company`). All tenant data is separated with PostgreSQL Row-Level Security, so a user can never read another tenant's data | M1 |
| **FR-1.4** | Access & Workspace | Open sign-up | Anyone can sign up with a verified email and automatically gets a personal workspace. Email invitations for company users come later | M1 (sign-up), later (invitations) |
| **FR-2.1** | Bot Management | Template Gallery | Provide ready-to-use bot templates, starting with **Work Reminder**: 3 agents — **Triage** (classify messages and urgency, read-only) → **Action** (draft tasks and replies; with human-in-the-loop, after the user confirms it sends the email or message) → **Notifier** (send the result to the user). Add at least 2 more types later (e.g., Q&A, Weekly Report, Code Review) | M1–M3 |
| **FR-2.2** | Bot Management | No-code setup | Define and edit agents, instructions, model, connected tools, triggers, output format, and usage limits using plain language or simple settings | M1 |
| **FR-2.3** | Bot Management | Versioning & Rollback | Automatically save a new version on every config edit **from M1** (EvalDB records which version produced each run). One-click rollback to any previous version in M3 | M1 (versions), M3 (rollback UI) |
| **FR-3.1** | Integrations & Triggers | Connect work tools | One-click connection to API/MCP-supported tools via an explicit allow-list (no web scraping). G1: **Gmail, Google Calendar, Telegram, Zalo**. Later: GitHub, Jira, Slack, Teams. Tokens are stored encrypted per user and tenant | M1–M2 |
| **FR-3.2** | Integrations & Triggers | Flexible triggers | Run bots in 4 ways: on demand in chat, on a schedule, on tool events/webhooks, or via hand-off from another bot | M1–M2 |
| **FR-3.3** | Integrations & Triggers | Zero-waste monitoring | Background watcher bots check for changes using plain code first and only call AI when new updates are found | M2 |
| **FR-4.1** | Execution & Outputs | Multiple output formats | Return real-time streaming chat replies, generated files/reports, short notifications, or hand-offs to the next bot | M1–M3 |
| **FR-4.2** | Execution & Outputs | Multi-channel alerts | Send notifications in the web app and to external channels (Telegram, Zalo, Slack, or email) | M2 |
| **FR-4.3** | Execution & Outputs | Anti-spam & Quiet hours | Deduplicate alerts, group multiple updates into one digest, and hold alerts during quiet hours to send as a summary afterward | M2 |
| **FR-5.1** | Write Actions & Approvals | Read-only by default | All bot tool connections start in read-only mode by default. Write permission (e.g. Gmail send) must be enabled explicitly | M1–M2 |
| **FR-5.2** | Write Actions & Approvals | Explicit approval cards | When a bot proposes a write action, pause and send an approval card showing the exact change. G1 write actions: **send email** (Gmail) and **send message** (Telegram / Zalo). Later: posting comments, updating tickets, editing files | M2 |
| **FR-5.3** | Write Actions & Approvals | Approval handling | Users can **Approve**, **Edit & Approve**, or **Reject**. Actions run only after approval; rejected, ignored, or expired requests are auto-cancelled and logged. Both the proposed and the final (edited) content are kept | M2 |
| **FR-6.1** | Testing & Evaluation | Safe Preview Test | Test bots with recent data in a sandbox before going live (no external alerts, no real writes) | M1 |
| **FR-6.2** | Testing & Evaluation | Run history & EvalDB | Log 100% of live and test runs to EvalDB, including bot version, agent/model/tool steps, approvals, costs, and outcomes | M1 |
| **FR-6.3** | Testing & Evaluation | Multi-method evaluation | Combine automated rule-based checks, LLM-as-judge (1–5 scale with versioned rubric), and user ratings (**Helpful / Noisy / Inaccurate** with optional notes) | M1–M4 |
| **FR-6.4** | Testing & Evaluation | Evaluation Dashboard | Show per-bot/version metrics (recall, unwanted alerts/day, Helpful rate, cost, p95 latency), safety stats, local vs. cloud comparison, judge–human agreement, and failed run details | M2–M4 |
| **FR-6.5** | Testing & Evaluation | Quality drop alerts | Automatically flag new bot versions that score lower than the previous version on test sets so owners can roll back | M3 |
| **FR-7.1** | AI Models & Cost | Hybrid model support (G2) | Support both cloud models and locally hosted LLMs (Ollama/vLLM) through an LLM gateway. The local models are **hosted by the platform** (us), not by users | M3 |
| **FR-7.2** | AI Models & Cost | Routing & Fallback | Default to fast, low-cost, or local models for simple tasks; automatically switch to cloud models when needed or if local models fail/slow down — **only if the tenant's data policy allows cloud models** | M3 |
| **FR-7.3** | AI Models & Cost | Budget caps | Set per-bot usage/cost limits; automatically pause the bot and alert the owner when the cap is reached | M3 |
| **FR-7.4** | AI Models & Cost | Model keys | Each tenant **brings its own model API keys** (stored encrypted), or uses the platform-hosted local model, which needs no key. The model for each agent is set by the workspace admin (Open User or Company Admin) | M1 (keys), M3 (local model) |
| **FR-7.5** | AI Models & Cost | Tenant data policy | Each tenant chooses whether cloud AI models are allowed and which providers (e.g. local only, or local + specific cloud providers). Calls that break the policy are blocked and logged as safety events | M1–M3 |
| **FR-8.1** | AI Software Factory (G3) | Role-based multi-bot pipeline | Chain specialized bots (spec, coder, tester, reviewer) into an automated software delivery pipeline | M3–M4 (starts after G1 is done) |
| **FR-8.2** | AI Software Factory (G3) | Workflow-level evaluation | Link role-bot runs via `workflow_id` to score both individual agents and the full pipeline in EvalDB and the dashboard | M3–M4 (starts after G1 is done) |

## Non-Functional Requirements
---

| ID | Category | Requirement | Target / Criteria |
| --- | --- | --- | --- |
| **NFR-1.1** | Security & Privacy | Write action safety | Unapproved write actions executed must always be **0** |
| **NFR-1.2** | Security & Privacy | Prompt injection defense | External tool content is treated strictly as data, never as commands; **100%** pass rate on the 20-case prompt injection test set |
| **NFR-1.3** | Security & Privacy | Secrets & PII protection | Never store or display passwords, tokens, or API keys in EvalDB, logs, or UI; store keys and tokens encrypted; trim tool outputs and mask PII; never use real customer data in test sets without consent |
| **NFR-1.4** | Security & Privacy | Execution isolation & HTTPS | All web traffic uses HTTPS (Caddy); autonomous shell/file/code tasks run in isolated Docker containers |
| **NFR-1.5** | Security & Privacy | Tenant data privacy | Tenant data is never sent to a cloud AI provider unless the tenant's data policy allows it; every run step records the provider and whether data left the platform; Platform Admins see metrics only, never tenant content; cross-tenant data access must always be **0** (tested in CI with two test tenants) |
| **NFR-2.1** | Accuracy & Quality | Recall | Work Reminder bot catches at least **95%** of relevant updates on the golden test set |
| **NFR-2.2** | Accuracy & Quality | Noise control | Fewer than **1 unwanted alert per user per day** |
| **NFR-2.3** | Accuracy & Quality | User satisfaction & Judge health | At least **80%** of rated live runs marked **Helpful**; at least **80%** agreement between LLM-as-judge and human ratings (proposed for M4) |
| **NFR-3.1** | Usability | Fast onboarding | A new Open User can sign up, add a model key (or pick the platform local model), create, test, and activate a bot from a template in **under 10 minutes** without help |
| **NFR-4.1** | Performance & Latency | Real-time streaming | Stream chat responses in real time via SSE + Redis Pub/Sub |
| **NFR-4.2** | Performance & Latency | Latency tracking & caching | Track **p50, p95** latency and event-to-alert time; use multi-tier caching (Session, Semantic, Tool Result, Prompt/KV) to cut latency and token costs |
| **NFR-5.1** | Reliability & Fault Tolerance | Queueing & Idempotency | Distribute background jobs via Redis Streams with ACK/retry; assign each run a unique `run_id` and ensure safe retries (no duplicate alerts) |
| **NFR-5.2** | Reliability & Fault Tolerance | Expired tool connections | Auto-pause the bot and notify the user once to reconnect when a tool sign-in expires |
| **NFR-5.3** | Reliability & Fault Tolerance | AI model fallback | Automatically fall back to a cloud model (only if the tenant's data policy allows it) or retry later when the local LLM is down or too slow |
| **NFR-6.1** | Cost Efficiency | Zero-cost quiet checks | Background checks with no new changes incur **$0** in AI costs |
| **NFR-6.2** | Cost Efficiency | Open-source stack | All self-hosted tools must be free and open source (Docker Engine on Linux); costs are limited to server, domain, and cloud AI tokens (paid with each tenant's own keys) |
| **NFR-7.1** | Deployability & Scalability | Single-host deployment | Run all v1 services (web, API, worker, PostgreSQL/EvalDB, Redis, LiteLLM, Caddy) on a single Linux host with Docker Compose |
| **NFR-7.2** | Deployability & Scalability | Modular architecture | Decouple API and Workers via a queue and route all LLM calls through a gateway for easy scaling later |
| **NFR-7.3** | Deployability & Scalability | Reproducible evaluation | Version all test sets, bot configs, and LLM-as-judge rubrics/prompts for consistent weekly and milestone comparisons |
