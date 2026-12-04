# Functional Requirements Document (FRD)
---

Version: 1.2\
Status: Draft\
Last updated: 2026-12-04\
Architecture baseline: Durable state (PostgreSQL) + allow-listed MCP tools (MVP); isolated Docker code sandbox in G3\
See also: [Platform Overview & Tech Stack](overview.md) | [Core Contracts](contracts.md)

## Changelog
---

| Version | Date | Changes |
| --- | --- | --- |
| 1.2 | 2026-12-04 | Scoped FRs and NFRs to Single-User MVP (default workspace, Caddy Basic Auth, Dozzle, LiteLLM virtual keys & fallback, Redis tool-result caching, LangGraph HITL `interrupt()`), deferring multi-tenant RLS, Better Auth, LLM-as-judge, and G3 Docker sandbox to Post-MVP |
| 1.1 | 2026-12-04 | Docker-only baseline (SmolVM moved to "not now"); 4 roles (Platform Admin, Open User, Company Admin, Company User) with Open User as the G1 focus; multi-tenant workspaces and open sign-up; tenants bring their own model API keys or use the platform-hosted local model; per-tenant data policy and data privacy NFR; bot versions saved from M1; Work Reminder defined as Triage → Action (HITL) → Notifier; G1 integrations (Gmail, Google Calendar, Telegram, Zalo); G3 starts after G1 is done (not optional); Better Auth chosen for login |
| 1.0 | — | First draft |

## Functional Requirements (MVP — Single-User)
---

| ID | Category | Requirement | Description | Priority / Scope |
| --- | --- | --- | --- | --- |
| **FR-1.1** | Access & Workspace | Single-user access | Run in single-user mode with a default workspace (no in-app auth or multi-tenant RLS). Optionally protect the self-hosted web app with Caddy Basic Auth when exposed publicly | **MVP (P0)** |
| **FR-2.1** | Bot Management | CRUD Bot & No-code setup | Create, edit, pause/activate bots via Web UI; configure system prompt, model alias, allowed MCP tools, triggers, and budget limits without changing code | **MVP (P0)** |
| **FR-2.2** | Bot Management | Bot Versioning | Automatically save a new immutable version (`draft` / `live`) on every config edit so `runs` always records which version produced each execution. One-click rollback UI comes later | **MVP (P0)** *(Rollback UI: Post-MVP)* |
| **FR-3.1** | Integrations & Triggers | Connect MCP tools (Read-only) | Connect 1–2 real work tools (e.g. **Gmail** or **GitHub**) via MCP Adapters using an explicit allow-list (no web scraping). All tools start in **read-only** mode by default | **MVP (P0)** |
| **FR-3.2** | Integrations & Triggers | Core triggers | Run bots in 2 ways: **on-demand in chat** and **on a schedule (cron)** via a dedicated Scheduler container. Webhooks and bot-to-bot hand-offs come later | **MVP (P0)** *(Events/Hand-off: Post-MVP)* |
| **FR-3.3** | Integrations & Triggers | Zero-waste monitoring | Background watcher bots check for changes using plain code and `watch_cursors` first; only invoke AI when new updates are detected | **MVP (P1)** |
| **FR-4.1** | Execution & Outputs | Real-time streaming chat | Stream chat replies token-by-token and show live tool-call status on Next.js via `LangGraph Worker → Redis Pub/Sub → FastAPI SSE` | **MVP (P0)** |
| **FR-4.2** | Execution & Outputs | Async task execution | Dispatch bot tasks from FastAPI to LangGraph Workers via Redis Streams (Consumer Groups with ACK/retry) and persist LangGraph checkpoints in PostgreSQL | **MVP (P0)** |
| **FR-4.3** | Execution & Outputs | Basic notifications | Deliver background bot results and approval requests to Web UI and 1 external channel (**Telegram**), deduplicated by `run_id`. Digest & quiet hours come later | **MVP (P1)** *(Digest/Quiet hours: Post-MVP)* |
| **FR-5.1** | Write Actions & Approvals | Explicit approval cards (HITL) | When a bot proposes a write action (e.g. send email, post comment), pause the worker via LangGraph `interrupt()`, store the request in `approvals`, and show an Approval Card on Web UI | **MVP (P0)** |
| **FR-5.2** | Write Actions & Approvals | Approval handling | Users can **Approve**, **Edit & Approve**, or **Reject**. Actions execute only after approval; rejected or expired requests are auto-cancelled by the Scheduler and logged with both proposed and final payloads | **MVP (P0)** |
| **FR-6.1** | Monitoring & Evaluation | Run history & Human rating | Log 100% of runs and steps (`runs`, `run_steps`) with token usage, cost, latency, and redacted I/O; allow rating runs as **Helpful / Noisy / Inaccurate** with optional notes on Web UI | **MVP (P0)** |
| **FR-6.2** | Monitoring & Evaluation | Automated evaluation | Safe preview sandbox, golden datasets, LLM-as-judge, evaluation dashboard, and quality-drop alerts | **Post-MVP (Phase 2)** |
| **FR-7.1** | AI Models & Cost | Hybrid LLM Gateway | Route all LLM calls through **LiteLLM Proxy** supporting both Cloud Providers and Local LLMs (Ollama/vLLM) via OpenAI-compatible virtual model aliases | **MVP (P0)** |
| **FR-7.2** | AI Models & Cost | Routing, Fallback & Budget caps | Route simple tasks to fast/local models and auto-fallback on `429`/timeout; enforce per-bot hard budget caps via LiteLLM Virtual Keys and pause bots when limits are reached | **MVP (P0)** |
| **FR-8.1** | AI Software Factory | Multi-bot coding pipeline | Role-based pipeline (spec, coder, tester, reviewer) linked by `workflow_id` with isolated Docker Sandbox (DeepSeek Harness) | **Post-MVP (G3)** |

## Non-Functional Requirements (MVP — Single-User)
---

| ID | Category | Requirement | Target / Criteria |
| --- | --- | --- | --- |
| **NFR-1.1** | Security & Privacy | Write action safety | Unapproved write actions executed must always be **0** |
| **NFR-1.2** | Security & Privacy | Prompt injection defense | External MCP tool outputs are treated strictly as untrusted data, never as executable instructions |
| **NFR-1.3** | Security & Privacy | Secrets & PII protection | Never log or store raw passwords, tokens, or API keys in PostgreSQL, stdout logs, or UI; scrub PII and truncate large tool payloads before saving to `runs`/`run_steps` |
| **NFR-1.4** | Security & Privacy | Transport & Access security | Serve all web traffic over HTTPS via **Caddy** (with Basic Auth if exposed publicly) |
| **NFR-2.1** | Performance & Latency | Real-time streaming | Stream tokens and tool-call status updates in real time via `Redis Pub/Sub → FastAPI SSE → Next.js` |
| **NFR-2.2** | Performance & Latency | Basic caching | Enable **Prompt/KV Caching** via LiteLLM and **Tool Result Caching** on Redis (5–15 min TTL) to reduce latency and repeated token/API costs *(Semantic Cache: Post-MVP)* |
| **NFR-3.1** | Reliability & Fault Tolerance | Queueing & Idempotency | Distribute jobs via **Redis Streams** with ACK/retry and AOF persistence; assign a unique `run_id` per execution to prevent duplicate notifications on retry |
| **NFR-3.2** | Reliability & Fault Tolerance | AI model fallback | Automatically fall back to a secondary provider/model via LiteLLM Proxy when the primary model fails or times out |
| **NFR-3.3** | Reliability & Fault Tolerance | Non-blocking HITL | Workers must release execution slots immediately upon `interrupt()` (never sleep/block waiting for human approval); auto-expire pending approvals via Scheduler |
| **NFR-4.1** | Cost Efficiency | Zero-cost quiet checks | Scheduled background checks with no new updates incur **$0** in AI token costs |
| **NFR-4.2** | Cost Efficiency | Open-source stack | 100% self-hosted open-source stack on Linux; operating costs are limited to host server, domain, and cloud AI tokens |
| **NFR-5.1** | Deployability & Operability | Single-host deployment | Run all MVP services (`Caddy`, `Next.js`, `FastAPI`, `LangGraph Worker`, `Scheduler`, `PostgreSQL`, `Redis Stack`, `LiteLLM Proxy`, `Dozzle`) on 1 Linux host via Docker Compose with strict `mem_limit`, `cpus`, and log rotation |
| **NFR-5.2** | Deployability & Operability | Modular architecture | Decouple API from Workers via Redis Streams and route all LLM calls through LiteLLM Proxy so Auth, Multi-tenant, and G3 Sandbox can be added later without rewriting core flows |
