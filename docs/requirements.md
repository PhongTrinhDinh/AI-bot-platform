# Functional Requirements Documents (RFD)
---

Version: 1.0\
Status: Draft\
Architecture baseline: Durable state + Ephemeral MicroVM (`smolvm`)

## Purpose & Scope
---

This document defines the functional and non-functional requirements for a web-based AI agent platform capable of creating, orchestrating, sandboxing, and monitoring autonomous agents.\
The system decouples agent state (stored durably in PostgreSQL) from tool execution (run inside ephemeral smolvm microVMs). This allows the platform to launch on a single bare-metal KVM server for early deployments and scale horizontally to thousands of concurrent agents without architectural rewrites.

## User Roles & Actors
---

| Actor | Role description |
|:-----:|:----------------:|
| Admin | Create, configure, preview-test, version-control, and roll back AI bots tailored to specific team workflows; manage user permissions (defining who can view, use, or edit each bot); set cost limits; and monitor quality and safety via an Evaluation Dashboard |
| End Users | Log in via email to access authorized bots (available through chat, scheduled runs, or specific events); customize safety settings (such as monitoring scope, execution schedules, "quiet hours," and notification channels); review and approve, edit, or reject "write action" tags; and evaluate the quality of the output (Helpful / Noisy / Inaccurate) directly within the interface |
| Agents | Execute tasks upon activation (via chat, schedules, tool-based events, or forwards from other bots); retrieve data from connected tools (read-only by default); return responses, files, or smart notifications; suggest approval tags when data entry is required; and log every execution to EvalDB |
| Evaluation System & LLM-as-Judge (System Actor) | Automatically log 100% of execution runs into EvalDB, perform rule-based safety and budget checks, evaluate output quality using an "LLM-as-judge" approach based on versioned rubrics, compare these results against human evaluations, and trigger alerts if a new bot version shows a decline in quality |
| External Tools & Notification Channels (External System) | Work tools connected via API/MCP (GitHub, Jira, Slack, Teams...) provide real-time data/events and receive write operations after approval; External notification channels (Telegram, Zalo, Slack, email) deliver alerts and digests to users |

## Tech stack
---

| Layer | Components & Tech | Core Responsibility |
| --- | --- | --- |
| **1. UI & Orchestration** | Next.js (App Router), FastAPI (Async) | Manage 5–10 agents, handle login, receive requests, check semantic cache, and stream live responses to the UI via SSE |
| **2. Communication Spine** | Redis Streams, Redis Pub/Sub | Separate the API from workers. Streams distribute heavy tasks reliably (with retries); Pub/Sub sends live tokens and tool status back to the API |
| **3. Execution Layer (Workers)** | LangGraph (Python), Node.js Sandbox, DeepSeek Harness (DSH) | LangGraph runs business workflows, RAG, and API calls. DSH handles autonomous shell, file, coding, and DevOps tasks inside isolated containers |
| **4. Data & Caching** | Redis Stack, PostgreSQL, Persistent Volume | 4 Redis cache layers (Session, Semantic, Tool Result, Prompt/KV) cut latency and token costs. PostgreSQL saves workflow checkpoints; Volume stores sandbox logs |
| **5. LLM Gateway & Optimization** | LiteLLM Proxy (Cloud + vLLM), Langfuse | LiteLLM manages API keys, budget caps, cloud/local routing, and fallbacks; Langfuse tracks observability |


## Functional Requirements
---

| ID | Category | Requirement | Description | Milestone / Scope |
| --- | --- | --- | --- | --- |
| **FR-1.1** | Access & Workspace | Web login | Users open the self-hosted web app in a browser and sign in with email | M1 |
| **FR-1.2** | Access & Workspace | Role-based access | Admins create, configure, test, version, and set view/use/edit permissions per bot. Members only use assigned bots and adjust safe settings (what to watch, schedule, quiet hours, notification channel) | M1 |
| **FR-2.1** | Bot Management | Template Gallery | Provide ready-to-use bot templates, starting with **Work Reminder** (M1–M2) and adding at least 2 more types (e.g., Q&A, Weekly Report, Code Review) | M1–M3 |
| **FR-2.2** | Bot Management | No-code setup | Define and edit instructions, connected tools, triggers, output format, and usage limits using plain language or simple settings | M1 |
| **FR-2.3** | Bot Management | Versioning & Rollback | Automatically save a new version on every config edit and allow one-click rollback to any previous version | M3 |
| **FR-3.1** | Integrations & Triggers | Connect work tools | One-click connection to API/MCP-supported tools (GitHub, Jira, Slack, Teams, etc.) via an explicit allow-list (no web scraping) | M1–M2 |
| **FR-3.2** | Integrations & Triggers | Flexible triggers | Run bots in 4 ways: on demand in chat, on a schedule, on tool events/webhooks, or via hand-off from another bot | M1–M2 |
| **FR-3.3** | Integrations & Triggers | Zero-waste monitoring | Background watcher bots check for changes using plain code first and only call AI when new updates are found | M2 |
| **FR-4.1** | Execution & Outputs | Multiple output formats | Return real-time streaming chat replies, generated files/reports, short notifications, or hand-offs to the next bot | M1–M3 |
| **FR-4.2** | Execution & Outputs | Multi-channel alerts | Send notifications in the web app and to external channels (Telegram, Zalo, Slack, or email) | M2 |
| **FR-4.3** | Execution & Outputs | Anti-spam & Quiet hours | Deduplicate alerts, group multiple updates into one digest, and hold alerts during quiet hours to send as a summary afterward | M2 |
| **FR-5.1** | Write Actions & Approvals | Read-only by default | All bot tool connections start in read-only mode by default | M1–M2 |
| **FR-5.2** | Write Actions & Approvals | Explicit approval cards | When a bot proposes a write action (posting comments, updating tickets, editing files), pause and send an approval card showing the exact change | M2 |
| **FR-5.3** | Write Actions & Approvals | Approval handling | Users can **Approve**, **Edit & Approve**, or **Reject**. Actions run only after approval; rejected, ignored, or expired requests are auto-cancelled and logged | M2 |
| **FR-6.1** | Testing & Evaluation | Safe Preview Test | Test bots with recent data in a sandbox before going live (no external alerts, no real writes) | M1 |
| **FR-6.2** | Testing & Evaluation | Run history & EvalDB | Log 100% of live and test runs to EvalDB, including model/tool steps, approvals, costs, and outcomes | M1 |
| **FR-6.3** | Testing & Evaluation | Multi-method evaluation | Combine automated rule-based checks, LLM-as-judge (1–5 scale with versioned rubric), and user ratings (**Helpful / Noisy / Inaccurate** with optional notes) | M1–M4 |
| **FR-6.4** | Testing & Evaluation | Evaluation Dashboard | Show per-bot/version metrics (recall, unwanted alerts/day, Helpful rate, cost, p95 latency), safety stats, local vs. cloud comparison, judge–human agreement, and failed run details | M2–M4 |
| **FR-6.5** | Testing & Evaluation | Quality drop alerts | Automatically flag new bot versions that score lower than the previous version on test sets so owners can roll back | M3 |
| **FR-7.1** | AI Models & Cost | Hybrid model support (G2) | Support both cloud models and locally hosted LLMs (e.g., Ollama/vLLM) through an LLM gateway | M3 |
| **FR-7.2** | AI Models & Cost | Routing & Fallback | Default to fast, low-cost, or local models for simple tasks; automatically switch to cloud models when needed or if local models fail/slow down | M3 |
| **FR-7.3** | AI Models & Cost | Budget caps | Set per-bot usage/cost limits; automatically pause the bot and alert the owner when the cap is reached | M3 |
| **FR-8.1** | AI Software Factory (G3) | Role-based multi-bot pipeline | Chain specialized bots (spec, coder, tester, reviewer) into an automated software delivery pipeline | M4 (Optional) |
| **FR-8.2** | AI Software Factory (G3) | Workflow-level evaluation | Link role-bot runs via `workflow_id` to score both individual agents and the full pipeline in EvalDB and the dashboard | M4 (Optional) |

## Non-Functional Requirements
---

| ID | Category | Requirement | Target / Criteria |
| --- | --- | --- | --- |
| **NFR-1.1** | Security & Privacy | Write action safety | Unapproved write actions executed must always be **0** |
| **NFR-1.2** | Security & Privacy | Prompt injection defense | External tool content is treated strictly as data, never as commands; **100%** pass rate on the 20-case prompt injection test set |
| **NFR-1.3** | Security & Privacy | Secrets & PII protection | Never store or display passwords, tokens, or API keys in EvalDB, logs, or UI; trim tool outputs and mask PII; never use real customer data in test sets without consent |
| **NFR-1.4** | Security & Privacy | Execution isolation & HTTPS | All web traffic uses HTTPS (Caddy); autonomous shell/file/code tasks run in isolated Docker containers |
| **NFR-2.1** | Accuracy & Quality | Recall | Work Reminder bot catches at least **95%** of relevant updates on the golden test set. |
| **NFR-2.2** | Accuracy & Quality | Noise control | Fewer than **1 unwanted alert per user per day** |
| **NFR-2.3** | Accuracy & Quality | User satisfaction & Judge health | At least **80%** of rated live runs marked **Helpful**; at least **80%** agreement between LLM-as-judge and human ratings (proposed for M4) |
| **NFR-3.1** | Usability | Fast onboarding | A new user can log in, create, test, and activate a bot from a template in **under 10 minutes** without help |
| **NFR-4.1** | Performance & Latency | Real-time streaming | Stream chat responses in real time via SSE + Redis Pub/Sub |
| **NFR-4.2** | Performance & Latency | Latency tracking & caching | Track **p50, p95** latency and event-to-alert time; use multi-tier caching (Session, Semantic, Tool Result, Prompt/KV) to cut latency and token costs |
| **NFR-5.1** | Reliability & Fault Tolerance | Queueing & Idempotency | Distribute background jobs via Redis Streams with ACK/retry; assign each run a unique `run_id` and ensure safe retries (no duplicate alerts) |
| **NFR-5.2** | Reliability & Fault Tolerance | Expired tool connections | Auto-pause the bot and notify the user once to reconnect when a tool sign-in expires |
| **NFR-5.3** | Reliability & Fault Tolerance | AI model fallback | Automatically fall back to a cloud model (if allowed) or retry later when the local LLM is down or too slow |
| **NFR-6.1** | Cost Efficiency | Zero-cost quiet checks | Background checks with no new changes incur **$0** in AI costs |
| **NFR-6.2** | Cost Efficiency | Open-source stack | All self-hosted tools must be free and open source (Docker Engine on Linux); costs are limited to server, domain, and cloud AI tokens |
| **NFR-7.1** | Deployability & Scalability | Single-host deployment | Run all v1 services (web, API, worker, PostgreSQL/EvalDB, Redis, LiteLLM, Caddy) on a single Linux host with Docker Compose |
| **NFR-7.2** | Deployability & Scalability | Modular architecture | Decouple API and Workers via a queue and route all LLM calls through a gateway for easy scaling later |
| **NFR-7.3** | Deployability & Scalability | Reproducible evaluation | Version all test sets, bot configs, and LLM-as-judge rubrics/prompts for consistent weekly and milestone comparisons |