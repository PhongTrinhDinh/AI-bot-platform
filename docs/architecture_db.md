## 1. Database Architecture Overview (`platform_db`)

See also: [Core Contracts](contracts.md) | [Requirements](requirements.md)

| Table Name | Columns | Description |
| --- | --- | --- |
| **`bots`** | `id`, `current_version_id`, `name`, `description`, `status`, `paused_reason`, `budget_limit`, `budget_period`, `litellm_key_id`, `created_at`, `updated_at` | Stores the main profile, status, and budget limits for each AI bot. |
| **`bot_versions`** | `id`, `bot_id`, `version_no`, `status`, `config`, `note`, `created_at` | Stores immutable configuration snapshots (prompts, models, tools) so every run can be traced to an exact version. |
| **`bot_triggers`** | `id`, `bot_id`, `connection_id`, `type`, `cron`, `timezone`, `enabled`, `next_run_at`, `created_at` | Defines when and how a bot starts (on-demand chat or scheduled cron jobs). |
| **`tools`** | `id`, `key`, `name`, `provider`, `mcp_server`, `access`, `risk_level`, `requires_approval`, `enabled` | Master registry of allowed MCP/API tools, their read/write permissions, and approval rules. |
| **`connections`** | `id`, `provider`, `external_account`, `external_id`, `scopes`, `can_write`, `access_token_enc`, `refresh_token_enc`, `expires_at`, `status`, `last_used_at` | Stores encrypted OAuth tokens and credentials for external services (Gmail, GitHub, Telegram, etc.). |
| **`watch_cursors`** | `id`, `bot_id`, `connection_id`, `source`, `last_seen_id`, `last_hash`, `checked_at` | Tracks the last checked state for background bots so they can detect changes with plain code ($0 AI cost). |
| **`conversations`** | `id`, `bot_id`, `title`, `created_at`, `updated_at` | Groups chat messages into distinct user-bot chat sessions. |
| **`messages`** | `id`, `conversation_id`, `run_id`, `role`, `content`, `created_at` | Stores individual chat messages (user, assistant, tool) with PII masked. |
| **`runs`** | `id`, `bot_id`, `bot_version_id`, `trigger_id`, `conversation_id`, `workflow_id`, `trigger_type`, `mode`, `status`, `idempotency_key`, `thread_id`, `input`, `total_input_tokens`, `total_output_tokens`, `total_cost`, `error_code`, `error_message`, `queued_at`, `started_at`, `finished_at` | Logs every bot execution (chat or background), including total token usage, cost, and final outcome. |
| **`run_steps`** | `id`, `run_id`, `step_no`, `type`, `name`, `agent_key`, `status`, `input_redacted`, `output_redacted`, `provider`, `model`, `is_local`, `data_left_platform`, `fallback_from`, `input_tokens`, `output_tokens`, `cost`, `latency_ms`, `trace_id`, `started_at`, `finished_at`, `error_message` | Records each individual step (LLM call, tool call, approval wait) inside a run for debugging and cost breakdown. |
| **`approvals`** | `id`, `run_id`, `step_id`, `tool_id`, `connection_id`, `action_type`, `proposed_payload`, `final_payload`, `status`, `expires_at`, `decided_at`, `executed_at`, `execution_result` | Manages Human-in-the-Loop (HITL) approval cards before any write action is executed. |
| **`notifications`** | `id`, `run_id`, `approval_id`, `connection_id`, `channel`, `kind`, `title`, `body`, `dedup_key`, `status`, `attempts`, `error_message`, `sent_at`, `read_at` | Tracks alerts and approval requests sent to the Web UI or external channels (e.g., Telegram) without duplicates. |
| **`eval_task_types`** | `id`, `key`, `scope`, `name`, `description` | Defines the categories of tasks being evaluated (e.g., `triage.classify`, `code.review`). |
| **`eval_datasets`** | `id`, `task_type_id`, `name`, `kind` | Groups test cases into named evaluation suites (golden, prompt injection, or regression sets). |
| **`eval_dataset_versions`** | `id`, `dataset_id`, `version_no`, `frozen`, `created_at` | Versions and freezes datasets so weekly and milestone benchmark comparisons stay consistent. |
| **`eval_cases`** | `id`, `dataset_version_id`, `input`, `expected`, `tags` | Stores individual test inputs and expected outputs inside a dataset version. |
| **`eval_rubrics`** | `id`, `task_type_id`, `name`, `version_no`, `judge_prompt`, `scale_min`, `scale_max` | Stores versioned scoring criteria and prompts used by LLM-as-judge evaluators. |
| **`eval_runs`** | `id`, `bot_version_id`, `dataset_version_id`, `rubric_id`, `method`, `judge_model`, `status`, `summary`, `started_at`, `finished_at` | Tracks a batch evaluation job testing a specific bot version against a dataset. |
| **`eval_results`** | `id`, `eval_run_id`, `run_id`, `step_id`, `case_id`, `metric`, `score`, `passed`, `details` | Stores granular pass/fail outcomes and numeric scores (1–5) for each evaluated run or test case. |
| **`human_ratings`** | `id`, `run_id`, `step_id`, `notification_id`, `label`, `note`, `created_at` | Captures user feedback (`helpful`, `noisy`, `inaccurate`) on live runs and notifications|

### Entity-Relationship Diagram

```mermaid
erDiagram
    %% Group 1 & 2: Bots, Scheduling, Tools & Monitoring
    bots ||--o{ bot_versions : "bot_id"
    bot_versions |o--o| bots : "current_version_id"
    bots ||--o{ bot_triggers : "bot_id"
    connections |o--o{ bot_triggers : "connection_id"
    bots ||--o{ watch_cursors : "bot_id"
    connections ||--o{ watch_cursors : "connection_id"

    %% Group 3: Chat & Execution
    bots ||--o{ conversations : "bot_id"
    conversations ||--o{ messages : "conversation_id"
    runs |o--o{ messages : "run_id"
    bots ||--o{ runs : "bot_id"
    bot_versions ||--o{ runs : "bot_version_id"
    bot_triggers |o--o{ runs : "trigger_id"
    conversations |o--o{ runs : "conversation_id"
    runs ||--o{ run_steps : "run_id"

    %% Group 4: HITL & Notifications
    runs ||--o{ approvals : "run_id"
    run_steps ||--o{ approvals : "step_id"
    tools ||--o{ approvals : "tool_id"
    connections ||--o{ approvals : "connection_id"
    runs |o--o{ notifications : "run_id"
    approvals |o--o{ notifications : "approval_id"
    connections |o--o{ notifications : "connection_id"

    %% Group 5: EvalDB
    eval_task_types ||--o{ eval_datasets : "task_type_id"
    eval_datasets ||--o{ eval_dataset_versions : "dataset_id"
    eval_dataset_versions ||--o{ eval_cases : "dataset_version_id"
    eval_task_types ||--o{ eval_rubrics : "task_type_id"
    bot_versions ||--o{ eval_runs : "bot_version_id"
    eval_dataset_versions ||--o{ eval_runs : "dataset_version_id"
    eval_rubrics |o--o{ eval_runs : "rubric_id"
    eval_runs ||--o{ eval_results : "eval_run_id"
    runs |o--o{ eval_results : "run_id"
    run_steps |o--o{ eval_results : "step_id"
    eval_cases |o--o{ eval_results : "case_id"
    runs ||--o{ human_ratings : "run_id"
    run_steps |o--o{ human_ratings : "step_id"
    notifications |o--o{ human_ratings : "notification_id"
```

---

## 2. Detailed Table Specifications

> **Implementation note:** All `enum` columns below are implemented in PostgreSQL as `TEXT` + `CHECK` constraints (`native_enum=False` in SQLAlchemy) rather than native `CREATE TYPE ... AS ENUM`, so enum values can evolve cleanly in Alembic migrations.

### Group 1: Bots & Scheduling

#### `bots`

| Column | Type | Constraints | Description |
| --- | --- | --- | --- |
| `id` | `uuid` | `PK` | Unique identifier for the bot. |
| `current_version_id` | `uuid` | `FK → bot_versions(id)`, `NULLABLE` | Active live version (nullable to allow draft creation; uses `use_alter=True` for circular FK). |
| `name` | `text` | `UNIQUE`, `NOT NULL` | Display name of the bot. |
| `description` | `text` | `NULLABLE` | Short summary of what the bot does. |
| `status` | `enum` | `NOT NULL`, `DEFAULT 'draft'` | Lifecycle state: `draft`, `active`, `paused`, `archived`. |
| `paused_reason` | `enum` | `NULLABLE` | Reason if paused: `manual`, `budget`, `connection_expired`, `error`. |
| `budget_limit` | `numeric` | `NULLABLE` | Maximum allowed spend for this bot. |
| `budget_period` | `enum` | `NULLABLE` | Budget reset window: `day`, `month`. |
| `litellm_key_id` | `text` | `NULLABLE` | Reference ID to the bot's Virtual Key in LiteLLM Proxy for hard budget enforcement. |
| `created_at` | `timestamptz` | `NOT NULL`, `DEFAULT now()` | Creation timestamp. |
| `updated_at` | `timestamptz` | `NOT NULL`, `DEFAULT now()` | Last update timestamp. |

#### `bot_versions`

| Column | Type | Constraints | Description |
| --- | --- | --- | --- |
| `id` | `uuid` | `PK` | Unique identifier for the version. |
| `bot_id` | `uuid` | `FK → bots(id)`, `NOT NULL` | Parent bot. |
| `version_no` | `int` | `NOT NULL`, `UNIQUE(bot_id, version_no)` | Sequential version number per bot. |
| `status` | `enum` | `NOT NULL`, `DEFAULT 'draft'` | Version state: `draft`, `live`, `archived` (max 1 `live` per bot via Partial Unique Index). |
| `config` | `jsonb` | `NOT NULL` | Full bot configuration (system prompt, model alias, allowed tool keys, step/token limits). |
| `note` | `text` | `NULLABLE` | Optional changelog note for this version. |
| `created_at` | `timestamptz` | `NOT NULL`, `DEFAULT now()` | Creation timestamp (immutable once `live`). |

#### `bot_triggers`

| Column | Type | Constraints | Description |
| --- | --- | --- | --- |
| `id` | `uuid` | `PK` | Unique identifier for the trigger. |
| `bot_id` | `uuid` | `FK → bots(id)`, `NOT NULL` | Target bot to execute. |
| `connection_id` | `uuid` | `FK → connections(id)`, `NULLABLE` | Associated external connection if monitoring a tool. |
| `type` | `enum` | `NOT NULL` | Trigger mode: `chat`, `schedule`. |
| `cron` | `text` | `NULLABLE` | Cron expression for scheduled runs. |
| `timezone` | `text` | `DEFAULT 'UTC'` | Timezone used to evaluate the cron schedule. |
| `enabled` | `bool` | `NOT NULL`, `DEFAULT true` | Whether the trigger is active. |
| `next_run_at` | `timestamptz` | `NULLABLE`, `INDEXED` | Next scheduled execution time (scanned by the Scheduler). |
| `created_at` | `timestamptz` | `NOT NULL`, `DEFAULT now()` | Creation timestamp. |

---

### Group 2: Tools & Monitoring

#### `tools`

| Column | Type | Constraints | Description |
| --- | --- | --- | --- |
| `id` | `uuid` | `PK` | Unique identifier for the tool. |
| `key` | `text` | `UNIQUE`, `NOT NULL` | Canonical tool identifier (e.g., `gmail.list_messages`, `gmail.send_message`). |
| `name` | `text` | `NOT NULL` | Human-readable tool name. |
| `provider` | `text` | `NOT NULL` | Service provider (e.g., `gmail`, `github`, `telegram`). |
| `mcp_server` | `text` | `NOT NULL` | Target MCP server name handling this tool. |
| `access` | `enum` | `NOT NULL`, `DEFAULT 'read'` | Permission type: `read`, `write`. |
| `risk_level` | `enum` | `NOT NULL`, `DEFAULT 'low'` | Risk classification: `low`, `medium`, `high`. |
| `requires_approval` | `bool` | `NOT NULL`, `DEFAULT false`, `CHECK (access <> 'write' OR requires_approval = true)` | Must be `true` for all `write` tools to enforce HITL. |
| `enabled` | `bool` | `NOT NULL`, `DEFAULT true` | Global kill-switch for the tool. |

#### `connections`

| Column | Type | Constraints | Description |
| --- | --- | --- | --- |
| `id` | `uuid` | `PK` | Unique identifier for the connection. |
| `provider` | `text` | `NOT NULL` | External service name (e.g., `gmail`, `github`, `telegram`). |
| `external_account` | `text` | `NULLABLE` | Connected email or username for UI display. |
| `external_id` | `text` | `NULLABLE` | External target ID (e.g., Telegram `chat_id`). |
| `scopes` | `text[]` | `NULLABLE` | Granted OAuth permission scopes. |
| `can_write` | `bool` | `NOT NULL`, `DEFAULT false` | Explicit opt-in flag; defaults to read-only. |
| `access_token_enc` | `bytea` | `NULLABLE` | Encrypted access token (never logged or returned to UI). |
| `refresh_token_enc` | `bytea` | `NULLABLE` | Encrypted refresh token. |
| `expires_at` | `timestamptz` | `NULLABLE` | Token expiration timestamp. |
| `status` | `enum` | `NOT NULL`, `DEFAULT 'active'` | Connection state: `active`, `expired`, `revoked`, `error`. |
| `last_used_at` | `timestamptz` | `NULLABLE` | Last time a bot used this connection. |

#### `watch_cursors`

| Column | Type | Constraints | Description |
| --- | --- | --- | --- |
| `id` | `uuid` | `PK` | Unique identifier for the cursor. |
| `bot_id` | `uuid` | `FK → bots(id)`, `NOT NULL` | Watcher bot owning this cursor. |
| `connection_id` | `uuid` | `FK → connections(id)`, `NOT NULL` | Connection being polled. |
| `source` | `text` | `NOT NULL`, `UNIQUE(bot_id, connection_id, source)` | Resource stream being watched (e.g., `gmail.history`, `github.issues`). |
| `last_seen_id` | `text` | `NULLABLE` | Last processed external ID (e.g., Gmail `historyId`). |
| `last_hash` | `text` | `NULLABLE` | Content hash for change detection when no cursor ID exists. |
| `checked_at` | `timestamptz` | `NOT NULL`, `DEFAULT now()` | Timestamp of the last plain-code check. |

---

### Group 3: Chat & Execution

#### `conversations`

| Column | Type | Constraints | Description |
| --- | --- | --- | --- |
| `id` | `uuid` | `PK` | Unique identifier for the chat session. |
| `bot_id` | `uuid` | `FK → bots(id)`, `NOT NULL` | Bot participating in the conversation. |
| `title` | `text` | `NULLABLE` | Auto-generated or user-edited chat title. |
| `created_at` | `timestamptz` | `NOT NULL`, `DEFAULT now()` | Creation timestamp. |
| `updated_at` | `timestamptz` | `NOT NULL`, `DEFAULT now()` | Last message timestamp. |

#### `messages`

| Column | Type | Constraints | Description |
| --- | --- | --- | --- |
| `id` | `uuid` | `PK` | Unique identifier for the message. |
| `conversation_id` | `uuid` | `FK → conversations(id)`, `NOT NULL` | Parent conversation. |
| `run_id` | `uuid` | `FK → runs(id)`, `NULLABLE` | Run that generated this message (null for user prompts if pre-queued). |
| `role` | `enum` | `NOT NULL` | Sender role: `user`, `assistant`, `tool`, `system`. |
| `content` | `text` | `NOT NULL` | Message body (PII-masked). |
| `created_at` | `timestamptz` | `NOT NULL`, `DEFAULT now()` | Creation timestamp. |

#### `runs`

| Column | Type | Constraints | Description |
| --- | --- | --- | --- |
| `id` | `uuid` | `PK` | Unique execution ID (`run_id`, used as correlation ID across logs). |
| `bot_id` | `uuid` | `FK → bots(id)`, `NOT NULL` | Executed bot. |
| `bot_version_id` | `uuid` | `FK → bot_versions(id)`, `NOT NULL` | Exact bot version executed. |
| `trigger_id` | `uuid` | `FK → bot_triggers(id)`, `NULLABLE` | Trigger that initiated the run. |
| `conversation_id` | `uuid` | `FK → conversations(id)`, `NULLABLE` | Associated chat session (if triggered via chat). |
| `workflow_id` | `uuid` | `NULLABLE`, `INDEXED` | Links multiple runs belonging to the same multi-agent pipeline (G3). |
| `trigger_type` | `enum` | `NOT NULL` | Origin: `chat`, `schedule`, `manual`. |
| `mode` | `enum` | `NOT NULL`, `DEFAULT 'live'` | Execution mode: `live`, `preview`. |
| `status` | `enum` | `NOT NULL`, `DEFAULT 'queued'` | State: `queued`, `running`, `waiting_approval`, `succeeded`, `failed`, `cancelled`. |
| `idempotency_key` | `text` | `UNIQUE`, `NULLABLE` | Prevents duplicate execution on Redis Streams retries. |
| `thread_id` | `text` | `NULLABLE` | LangGraph checkpoint thread identifier. |
| `input` | `jsonb` | `NULLABLE` | Initial run payload (redacted). |
| `total_input_tokens` | `int` | `DEFAULT 0` | Sum of input tokens across all steps. |
| `total_output_tokens` | `int` | `DEFAULT 0` | Sum of output tokens across all steps. |
| `total_cost` | `numeric` | `DEFAULT 0` | Total USD cost of the run. |
| `error_code` | `text` | `NULLABLE` | Machine-readable error code if failed. |
| `error_message` | `text` | `NULLABLE` | Human-readable error summary. |
| `queued_at` | `timestamptz` | `NOT NULL`, `DEFAULT now()` | Time pushed to Redis Streams. |
| `started_at` | `timestamptz` | `NULLABLE` | Time picked up by a Worker. |
| `finished_at` | `timestamptz` | `NULLABLE` | Time completed, failed, or cancelled. |

#### `run_steps`

| Column | Type | Constraints | Description |
| --- | --- | --- | --- |
| `id` | `uuid` | `PK` | Unique identifier for the step. |
| `run_id` | `uuid` | `FK → runs(id)`, `NOT NULL` | Parent run. |
| `step_no` | `int` | `NOT NULL`, `UNIQUE(run_id, step_no)` | Sequential step order within the run. |
| `type` | `enum` | `NOT NULL` | Step kind: `llm`, `tool`, `check`, `approval_wait`, `notify`. |
| `name` | `text` | `NOT NULL` | Node or tool name (e.g., `gmail.list_messages`). |
| `agent_key` | `text` | `NULLABLE` | Sub-agent identifier when a bot runs multiple agents (e.g., `triage`, `action`, `notifier`). |
| `status` | `enum` | `NOT NULL` | State: `running`, `succeeded`, `failed`, `skipped`. |
| `input_redacted` | `jsonb` | `NULLABLE` | Sanitized/truncated step input. |
| `output_redacted` | `jsonb` | `NULLABLE` | Sanitized/truncated step output. |
| `provider` | `text` | `NULLABLE` | LLM provider used (e.g., `openai`, `anthropic`, `ollama`). |
| `model` | `text` | `NULLABLE` | Model name used. |
| `is_local` | `bool` | `DEFAULT false` | `true` if served by local Ollama/vLLM. |
| `data_left_platform` | `bool` | `DEFAULT false` | `true` if payload was sent to an external cloud LLM. |
| `fallback_from` | `text` | `NULLABLE` | Original model name if LiteLLM triggered a fallback. |
| `input_tokens` | `int` | `DEFAULT 0` | Input tokens consumed in this step. |
| `output_tokens` | `int` | `DEFAULT 0` | Output tokens generated in this step. |
| `cost` | `numeric` | `DEFAULT 0` | USD cost for this step. |
| `latency_ms` | `int` | `NULLABLE` | Execution duration in milliseconds. |
| `trace_id` | `text` | `NULLABLE` | External trace ID (for Langfuse in M3). |
| `started_at` | `timestamptz` | `NOT NULL`, `DEFAULT now()` | Step start time. |
| `finished_at` | `timestamptz` | `NULLABLE` | Step end time. |
| `error_message` | `text` | `NULLABLE` | Error details if step failed. |

---

### Group 4: HITL & Notifications

#### `approvals`

| Column | Type | Constraints | Description |
| --- | --- | --- | --- |
| `id` | `uuid` | `PK` | Unique identifier for the approval request. |
| `run_id` | `uuid` | `FK → runs(id)`, `NOT NULL` | Paused run waiting for approval. |
| `step_id` | `uuid` | `FK → run_steps(id)`, `NOT NULL` | Specific step that triggered `interrupt()`. |
| `tool_id` | `uuid` | `FK → tools(id)`, `NOT NULL` | Write tool requested. |
| `connection_id` | `uuid` | `FK → connections(id)`, `NOT NULL` | Target external account for the write action. |
| `action_type` | `text` | `NOT NULL` | Action identifier (matches `tools.key`, kept as `text` for extensibility). |
| `proposed_payload` | `jsonb` | `NOT NULL` | Exact arguments proposed by the bot. |
| `final_payload` | `jsonb` | `NULLABLE` | Final arguments after user edits (if `edited_approved`). |
| `status` | `enum` | `NOT NULL`, `DEFAULT 'pending'` | State: `pending`, `approved`, `edited_approved`, `rejected`, `expired`, `cancelled`, `executed`, `failed`. |
| `expires_at` | `timestamptz` | `NOT NULL`, `INDEXED` | Deadline after which the Scheduler auto-expires the request. |
| `decided_at` | `timestamptz` | `NULLABLE` | Timestamp of user decision. |
| `executed_at` | `timestamptz` | `NULLABLE` | Timestamp when the approved write action ran. |
| `execution_result` | `jsonb` | `NULLABLE` | Response returned by the external tool after execution. |

#### `notifications`

| Column | Type | Constraints | Description |
| --- | --- | --- | --- |
| `id` | `uuid` | `PK` | Unique identifier for the notification. |
| `run_id` | `uuid` | `FK → runs(id)`, `NULLABLE` | Source run. |
| `approval_id` | `uuid` | `FK → approvals(id)`, `NULLABLE` | Linked approval card (if kind is `approval_request`). |
| `connection_id` | `uuid` | `FK → connections(id)`, `NULLABLE` | External channel connection (e.g., Telegram). |
| `channel` | `enum` | `NOT NULL` | Delivery channel: `web`, `telegram`. |
| `kind` | `enum` | `NOT NULL` | Notification type: `alert`, `approval_request`, `system`. |
| `title` | `text` | `NOT NULL` | Short headline. |
| `body` | `text` | `NOT NULL` | Notification message body. |
| `dedup_key` | `text` | `UNIQUE`, `NOT NULL` | Deduplication key (derived from `run_id` + `channel`) to prevent duplicate alerts. |
| `status` | `enum` | `NOT NULL`, `DEFAULT 'queued'` | Delivery state: `queued`, `sending`, `sent`, `failed`. |
| `attempts` | `int` | `DEFAULT 0` | Number of delivery attempts. |
| `error_message` | `text` | `NULLABLE` | Failure reason if delivery failed. |
| `sent_at` | `timestamptz` | `NULLABLE` | Delivery timestamp. |
| `read_at` | `timestamptz` | `NULLABLE` | Timestamp when read in Web UI. |

---

### Group 5: EvalDB

#### `eval_task_types`

| Column | Type | Constraints | Description |
| --- | --- | --- | --- |
| `id` | `uuid` | `PK` | Unique identifier for the task type. |
| `key` | `text` | `UNIQUE`, `NOT NULL` | Machine key (e.g., `triage.classify`, `reminder.extract`). |
| `scope` | `enum` | `NOT NULL` | Evaluation level: `agent`, `workflow`. |
| `name` | `text` | `NOT NULL` | Display name. |
| `description` | `text` | `NULLABLE` | Description of what this task evaluates. |

#### `eval_datasets`

| Column | Type | Constraints | Description |
| --- | --- | --- | --- |
| `id` | `uuid` | `PK` | Unique identifier for the dataset. |
| `task_type_id` | `uuid` | `FK → eval_task_types(id)`, `NOT NULL` | Target task type. |
| `name` | `text` | `NOT NULL` | Dataset name. |
| `kind` | `enum` | `NOT NULL` | Dataset purpose: `golden`, `injection`, `regression`. |

#### `eval_dataset_versions`

| Column | Type | Constraints | Description |
| --- | --- | --- | --- |
| `id` | `uuid` | `PK` | Unique identifier for the dataset version. |
| `dataset_id` | `uuid` | `FK → eval_datasets(id)`, `NOT NULL` | Parent dataset. |
| `version_no` | `int` | `NOT NULL`, `UNIQUE(dataset_id, version_no)` | Sequential version number. |
| `frozen` | `bool` | `NOT NULL`, `DEFAULT false` | Locks cases from modification once `true`. |
| `created_at` | `timestamptz` | `NOT NULL`, `DEFAULT now()` | Creation timestamp. |

#### `eval_cases`

| Column | Type | Constraints | Description |
| --- | --- | --- | --- |
| `id` | `uuid` | `PK` | Unique identifier for the test case. |
| `dataset_version_id` | `uuid` | `FK → eval_dataset_versions(id)`, `NOT NULL` | Parent dataset version. |
| `input` | `jsonb` | `NOT NULL` | Test input payload. |
| `expected` | `jsonb` | `NOT NULL` | Expected output or assertion criteria. |
| `tags` | `text[]` | `NULLABLE` | Labels for filtering (e.g., `edge_case`, `pii`). |

#### `eval_rubrics`

| Column | Type | Constraints | Description |
| --- | --- | --- | --- |
| `id` | `uuid` | `PK` | Unique identifier for the rubric. |
| `task_type_id` | `uuid` | `FK → eval_task_types(id)`, `NOT NULL` | Target task type. |
| `name` | `text` | `NOT NULL` | Rubric name. |
| `version_no` | `int` | `NOT NULL` | Immutable rubric version number. |
| `judge_prompt` | `text` | `NOT NULL` | System prompt template for LLM-as-judge. |
| `scale_min` | `int` | `NOT NULL`, `DEFAULT 1` | Minimum score value. |
| `scale_max` | `int` | `NOT NULL`, `DEFAULT 5` | Maximum score value. |

#### `eval_runs`

| Column | Type | Constraints | Description |
| --- | --- | --- | --- |
| `id` | `uuid` | `PK` | Unique identifier for the evaluation batch. |
| `bot_version_id` | `uuid` | `FK → bot_versions(id)`, `NOT NULL` | Bot version being evaluated. |
| `dataset_version_id` | `uuid` | `FK → eval_dataset_versions(id)`, `NOT NULL` | Dataset version used. |
| `rubric_id` | `uuid` | `FK → eval_rubrics(id)`, `NULLABLE` | Rubric used (required for `llm_judge`). |
| `method` | `enum` | `NOT NULL` | Scoring method: `rule`, `llm_judge`, `human`. |
| `judge_model` | `text` | `NULLABLE` | Model name used for LLM-as-judge. |
| `status` | `enum` | `NOT NULL`, `DEFAULT 'queued'` | State: `queued`, `running`, `done`, `failed`. |
| `summary` | `jsonb` | `NULLABLE` | Aggregated metrics (pass rate, average score, p95 latency). |
| `started_at` | `timestamptz` | `NULLABLE` | Batch start time. |
| `finished_at` | `timestamptz` | `NULLABLE` | Batch completion time. |

#### `eval_results`

| Column | Type | Constraints | Description |
| --- | --- | --- | --- |
| `id` | `uuid` | `PK` | Unique identifier for the result row. |
| `eval_run_id` | `uuid` | `FK → eval_runs(id)`, `NOT NULL` | Parent evaluation batch. |
| `run_id` | `uuid` | `FK → runs(id)`, `NULLABLE` | Executed run being scored. |
| `step_id` | `uuid` | `FK → run_steps(id)`, `NULLABLE` | Specific step scored (if agent-level). |
| `case_id` | `uuid` | `FK → eval_cases(id)`, `NULLABLE` | Corresponding test case from the dataset. |
| `metric` | `text` | `NOT NULL` | Metric name (e.g., `accuracy`, `no_unapproved_write`). |
| `score` | `numeric` | `NULLABLE` | Numeric score (e.g., 1–5). |
| `passed` | `bool` | `NULLABLE` | Boolean pass/fail result. |
| `details` | `jsonb` | `NULLABLE` | Judge reasoning or rule-check diagnostics. |

#### `human_ratings`

| Column | Type | Constraints | Description |
| --- | --- | --- | --- |
| `id` | `uuid` | `PK` | Unique identifier for the rating. |
| `run_id` | `uuid` | `FK → runs(id)`, `NOT NULL` | Rated run. |
| `step_id` | `uuid` | `FK → run_steps(id)`, `NULLABLE` | Optional specific step rated. |
| `notification_id` | `uuid` | `FK → notifications(id)`, `NULLABLE` | Linked notification if rated from an alert. |
| `label` | `enum` | `NOT NULL` | User feedback: `helpful`, `noisy`, `inaccurate`. |
| `note` | `text` | `NULLABLE` | Optional free-text feedback. |
| `created_at` | `timestamptz` | `NOT NULL`, `DEFAULT now()` | Submission timestamp.

 |

---

## 3. Mandatory Indexes & Constraints

| Index / Constraint | Target Table | Definition | Purpose |
| --- | --- | --- | --- |
| `uq_bot_versions_one_live` | `bot_versions` | `UNIQUE (bot_id) WHERE status = 'live'` | Prevents race conditions from creating two live versions for the same bot. |
| `idx_bot_triggers_next_run` | `bot_triggers` | `INDEX (next_run_at) WHERE enabled = true` | Speeds up Scheduler cron polling without full-table scans. |
| `idx_approvals_pending_expires` | `approvals` | `INDEX (expires_at) WHERE status = 'pending'` | Speeds up Scheduler auto-expiration sweeps for timed-out approvals. |
| `idx_messages_conversation_created` | `messages` | `INDEX (conversation_id, created_at)` | Speeds up ordered chat history loading per conversation. |
| `idx_runs_bot_queued` | `runs` | `INDEX (bot_id, queued_at DESC)` | Speeds up per-bot run history queries in the Web UI. |
| `uq_watch_cursors_bot_conn_source` | `watch_cursors` | `UNIQUE (bot_id, connection_id, source)` | Enables idempotent `UPSERT` polling without duplicate cursor rows. |
| `ck_tools_write_requires_approval` | `tools` | `CHECK (access <> 'write' OR requires_approval = true)` | Enforces HITL at the database level for all write-capable tools (`NFR-1.1`). |
| `fk_bots_current_version` | `bots` | `FOREIGN KEY (current_version_id) REFERENCES bot_versions(id)` (`use_alter=True`) | Resolves circular dependency between `bots` and `bot_versions` during migrations. |