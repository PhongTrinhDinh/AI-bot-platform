# Core Data & Messaging Contracts
---

Version: 1.0\
Last updated: 2026-12-04\
Applies to: `Next.js` (`web/`), `FastAPI` (`api/`), `Scheduler` (`scheduler/`), `LangGraph Worker`, and `PostgreSQL` (`platform_db`)\
See also: [Requirements](requirements.md) | [Database Architecture](architecture_db.md)

## End-to-End Flow

```mermaid
sequenceDiagram
    participant Web as "Next.js (Web UI)"
    participant API as "FastAPI"
    participant DB as "PostgreSQL (platform_db)"
    participant RS as "Redis Streams (task:bot)"
    participant PS as "Redis Pub/Sub (stream:run:<run_id>)"
    participant W as "LangGraph Worker"

    Web->>API: POST /api/chats/{id}/messages
    API->>DB: INSERT runs (status='queued') + user message
    API->>RS: XADD task:bot * data='{action:"start", run_id, ...}'
    API-->>Web: 202 Accepted {run_id}
    Web->>API: GET /api/runs/{run_id}/stream (SSE)
    API->>PS: SUBSCRIBE stream:run:{run_id}
    RS->>W: XREADGROUP GROUP workers
    W->>DB: SELECT bot_versions.config
    W->>PS: PUBLISH token / tool_start / tool_end
    PS-->>API: JSON event
    API-->>Web: SSE data: <exact JSON>
    alt Write tool triggers LangGraph interrupt()
        W->>DB: INSERT approvals (status='pending'), UPDATE runs (status='waiting_approval')
        W->>PS: PUBLISH approval_required + done (status='waiting_approval')
        W->>RS: XACK (releases worker slot immediately)
        Web->>API: POST /api/approvals/{approval_id}/decide
        API->>RS: XADD task:bot * data='{action:"resume", run_id, ...}'
    else Run completes normally
        W->>DB: INSERT assistant message, UPDATE runs (status='succeeded')
        W->>PS: PUBLISH done (status='succeeded')
        W->>RS: XACK
    end
```

---

## 1. `bot_versions.config` Schema (`JSONB`)

Immutable snapshot stored in `platform_db.bot_versions.config` on every bot edit (`FR-2.1`, `FR-2.2`). Once `bot_versions.status = 'live'`, this JSON object must never be mutated in place.

### Example

```json
{
  "schema_version": 1,
  "system_prompt": "You are a helpful Work Reminder assistant. Summarize urgent emails clearly.",
  "model_alias": "local-fast",
  "temperature": 0.2,
  "allowed_tools": [
    "gmail.list_messages",
    "gmail.send_message"
  ],
  "connection_ids": {
    "gmail": "7c9e6679-7425-40de-944b-e07fc1f90ae7",
    "telegram": "3f2504e0-4f89-11d3-9a0c-0305e82c3301"
  },
  "limits": {
    "max_steps": 10,
    "max_input_tokens": 16000,
    "max_output_tokens": 2048,
    "run_timeout_s": 120,
    "tool_timeout_s": 30,
    "approval_ttl_s": 86400
  },
  "notifications": {
    "channels": ["web", "telegram"]
  }
}
```

### Field Specification

| Field | Type | Required | Default | Description |
| :--- | :--- | :---: | :--- | :--- |
| `schema_version` | `int` | Yes | `1` | Contract version for forward-compatible parsing |
| `system_prompt` | `string` | Yes | — | Bot instructions passed as the system message |
| `model_alias` | `string` | Yes | `"local-fast"` | LiteLLM virtual model alias (e.g., `local-fast`, `cloud-default`) |
| `temperature` | `float` | No | `0.2` | Sampling temperature (`0.0` – `2.0`) |
| `allowed_tools` | `string[]` | Yes | `[]` | Allow-listed `tools.key` values (`FR-3.1`); empty means chat-only |
| `connection_ids` | `object` | No | `{}` | Map of `provider -> connections.id` UUID for OAuth/channel credentials |
| `limits.max_steps` | `int` | Yes | `10` | Maximum LangGraph tool/LLM iterations before aborting |
| `limits.max_input_tokens` | `int` | Yes | `16000` | Per-run input token cap |
| `limits.max_output_tokens` | `int` | Yes | `2048` | Max completion tokens per LLM call |
| `limits.run_timeout_s` | `int` | Yes | `120` | Hard execution timeout in seconds for the Worker |
| `limits.tool_timeout_s` | `int` | Yes | `30` | Timeout in seconds per MCP tool invocation |
| `limits.approval_ttl_s` | `int` | Yes | `86400` | Seconds before a `pending` HITL approval is auto-expired (`FR-5.2`) |
| `notifications.channels` | `string[]` | No | `["web"]` | Delivery channels for background runs (`web`, `telegram`) |

### Safety Rules
- **No secrets in `config`**: Never embed API keys, OAuth tokens, or passwords in `bot_versions.config` (`NFR-1.3`); reference `connections.id` instead.
- **Runtime tool guard**: Before invoking any tool, the Worker must verify `tool.key` is in `allowed_tools`, `tools.enabled = true`, and for `write` tools (`tools.requires_approval = true` and `connections.can_write = true`), pause via `interrupt()` (`NFR-1.1`).

---

## 2. Redis Streams Job Payload (`task:bot`)

- **Stream key**: `task:bot` (trimmed with `MAXLEN ~ 10000`)
- **Consumer group**: `workers` (`XREADGROUP GROUP workers <worker_id> COUNT 1 BLOCK 5000 STREAMS task:bot >`)
- **Wire encoding**: Pushed as a single Redis Stream field `data` holding the UTF-8 JSON string (`XADD task:bot MAXLEN ~ 10000 * data '<json>'`) to preserve `null`, numbers, and nested objects without string-coercion bugs.

### Example: `action: "start"`

```json
{
  "schema_version": 1,
  "action": "start",
  "run_id": "019393c4-7f10-7000-8000-000000000001",
  "workflow_id": null,
  "bot_id": "550e8400-e29b-41d4-a716-446655440000",
  "bot_version_id": "6ba7b810-9dad-11d1-80b4-00c04fd430c8",
  "agent_id": "work-reminder",
  "agent_version": "1",
  "thread_id": "conv:9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
  "mode": "live",
  "input": {
    "trigger_type": "chat",
    "conversation_id": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
    "message_id": "1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed",
    "user_message": "Check my unread urgent emails and reply to Alex."
  },
  "resume": null,
  "enqueued_at": "2026-12-04T10:00:00Z"
}
```

### Example: `action: "resume"` (After HITL Decision)

```json
{
  "schema_version": 1,
  "action": "resume",
  "run_id": "019393c4-7f10-7000-8000-000000000001",
  "workflow_id": null,
  "bot_id": "550e8400-e29b-41d4-a716-446655440000",
  "bot_version_id": "6ba7b810-9dad-11d1-80b4-00c04fd430c8",
  "agent_id": "work-reminder",
  "agent_version": "1",
  "thread_id": "conv:9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
  "mode": "live",
  "input": null,
  "resume": {
    "approval_id": "f47ac10b-58cc-4372-a567-0e02b2c3d479",
    "decision": "edited_approved",
    "final_payload": {
      "to": "alex@example.com",
      "subject": "Re: Q4 Report",
      "body": "Hi Alex, I will send it by 5 PM today."
    }
  },
  "enqueued_at": "2026-12-04T10:03:12Z"
}
```

### Field Specification

| Field | Type | Required | Description |
| :--- | :--- | :---: | :--- |
| `schema_version` | `int` | Yes | Contract version (`1`) |
| `action` | `string` | Yes | `"start"` (new run) or `"resume"` (continue paused HITL checkpoint) |
| `run_id` | `uuid` | Yes | Matches `runs.id`; bound to `shared.logger` correlation context |
| `workflow_id` | `uuid \| null` | No | Links multi-bot pipeline runs (G3); `null` for single-bot runs |
| `bot_id` | `uuid` | Yes | Matches `bots.id` |
| `bot_version_id` | `uuid` | Yes | Matches `bot_versions.id` (exact immutable config to execute) |
| `agent_id` | `string` | Yes | Bot/agent identifier for Layer 1 JSON logs & LiteLLM tags |
| `agent_version` | `string` | Yes | Stringified `bot_versions.version_no` for log filtering |
| `thread_id` | `string` | Yes | LangGraph PostgreSQL checkpointer thread key (e.g., `conv:<id>` or `run:<id>`) |
| `mode` | `string` | Yes | `"live"` or `"preview"` |
| `input` | `object \| null` | When `start` | Trigger metadata + `user_message` (or `null` when `action = "resume"`) |
| `resume` | `object \| null` | When `resume` | `{ approval_id, decision ("approved" \| "edited_approved" \| "rejected"), final_payload }` |
| `enqueued_at` | `string` | Yes | ISO-8601 UTC timestamp |

### Reliability & Idempotency Rules (`NFR-3.1`, `NFR-3.3`)
- **Correlation binding**: Workers immediately call `log_context_from_payload(job)` from [logger.py](file:///f:/Personal/PROJECTS/BlueOC/AI_Bot_Platform_New/shared/logger.py#L67-L74) on dequeue.
- **Idempotency**: Before executing `action: "start"`, the Worker checks `runs.status`. If not `queued`, it `XACK`s and skips duplicate execution.
- **Non-blocking HITL**: On `interrupt()`, the Worker persists `approvals`, sets `runs.status = 'waiting_approval'`, publishes `approval_required` + `done`, and **`XACK`s immediately** so its slot is freed.
- **Crash recovery**: Workers periodically run `XAUTOCLAIM task:bot workers <worker_id> <idle_ms>` (where `idle_ms = (run_timeout_s + 30) * 1000`) to reclaim jobs from crashed workers.

---

## 3. Redis Pub/Sub → FastAPI SSE Event Payload (`stream:run:<run_id>`)

- **Pub/Sub channel**: `stream:run:<run_id>`
- **SSE pass-through**: FastAPI subscribes to `stream:run:<run_id>` and forwards each JSON message verbatim as an SSE frame:

```text
id: 4
event: tool_start
data: {"seq":4,"ts":"2026-12-04T10:00:01.120Z","run_id":"019393c4-7f10-7000-8000-000000000001","type":"tool_start","data":{"step_id":"...","step_no":2,"tool_key":"gmail.list_messages","input_redacted":{"q":"is:unread"}}}

```

### Common Event Envelope

| Field | Type | Required | Description |
| :--- | :--- | :---: | :--- |
| `seq` | `int` | Yes | Monotonic counter (`1..N`) per Worker pass (used as SSE `id:`) |
| `ts` | `string` | Yes | ISO-8601 UTC timestamp |
| `run_id` | `uuid` | Yes | Matches `runs.id` |
| `type` | `string` | Yes | `"token"` \| `"tool_start"` \| `"tool_end"` \| `"approval_required"` \| `"error"` \| `"done"` |
| `data` | `object` | Yes | Event-specific payload (PII-scrubbed & truncated per `NFR-1.3`) |

### Per-Type `data` Payloads

1. **`token`** (streamed LLM delta)
   ```json
   {
     "seq": 1,
     "ts": "2026-12-04T10:00:00.450Z",
     "run_id": "019393c4-7f10-7000-8000-000000000001",
     "type": "token",
     "data": {
       "delta": "Checking your ",
       "agent_key": "triage"
     }
   }
   ```

2. **`tool_start`** (MCP tool invocation started)
   ```json
   {
     "seq": 4,
     "ts": "2026-12-04T10:00:01.120Z",
     "run_id": "019393c4-7f10-7000-8000-000000000001",
     "type": "tool_start",
     "data": {
       "step_id": "2c9e6679-7425-40de-944b-e07fc1f90ae1",
       "step_no": 2,
       "tool_key": "gmail.list_messages",
       "input_redacted": { "q": "is:unread", "max_results": 10 }
     }
   }
   ```

3. **`tool_end`** (MCP tool invocation finished)
   ```json
   {
     "seq": 5,
     "ts": "2026-12-04T10:00:01.580Z",
     "run_id": "019393c4-7f10-7000-8000-000000000001",
     "type": "tool_end",
     "data": {
       "step_id": "2c9e6679-7425-40de-944b-e07fc1f90ae1",
       "step_no": 2,
       "tool_key": "gmail.list_messages",
       "status": "succeeded",
       "latency_ms": 460,
       "cached": false,
       "output_redacted": { "count": 2, "preview": "[REDACTED_PII]..." }
     }
   }
   ```

4. **`approval_required`** (HITL `interrupt()` triggered; Next.js renders Approval Card)
   ```json
   {
     "seq": 7,
     "ts": "2026-12-04T10:00:02.900Z",
     "run_id": "019393c4-7f10-7000-8000-000000000001",
     "type": "approval_required",
     "data": {
       "approval_id": "f47ac10b-58cc-4372-a567-0e02b2c3d479",
       "step_id": "8a9e6679-7425-40de-944b-e07fc1f90ae9",
       "tool_key": "gmail.send_message",
       "action_type": "gmail.send_message",
       "proposed_payload": {
         "to": "alex@example.com",
         "subject": "Re: Q4 Report",
         "body": "Hi Alex, I will send it tomorrow."
       },
       "expires_at": "2026-12-05T10:00:02Z"
     }
   }
   ```

5. **`error`** (runtime or tool failure)
   ```json
   {
     "seq": 8,
     "ts": "2026-12-04T10:00:03.100Z",
     "run_id": "019393c4-7f10-7000-8000-000000000001",
     "type": "error",
     "data": {
       "code": "TOOL_TIMEOUT",
       "message": "gmail.list_messages timed out after 30s",
       "recoverable": false
     }
   }
   ```

6. **`done`** (terminal event for the current Worker pass)
   ```json
   {
     "seq": 9,
     "ts": "2026-12-04T10:00:03.250Z",
     "run_id": "019393c4-7f10-7000-8000-000000000001",
     "type": "done",
     "data": {
       "status": "succeeded",
       "message_id": "4d9e6679-7425-40de-944b-e07fc1f90ae4",
       "usage": {
         "input_tokens": 820,
         "output_tokens": 145,
         "cost_usd": "0.000210",
         "latency_ms": 2800
       }
     }
   }
   ```

### SSE Lifecycle & Late-Subscriber Safeguard
- **Always end with `done`**: Every Worker pass must publish `done` as its final event—with `status: "waiting_approval"` after `approval_required`, `status: "failed"` after `error`, or `status: "succeeded"`/`"cancelled"`—so FastAPI knows deterministically when to `UNSUBSCRIBE` and close the SSE response.
- **Subscribe-before-query**: When Next.js connects to `GET /api/runs/{run_id}/stream`, FastAPI must `SUBSCRIBE stream:run:<run_id>` **before** querying `runs.status` in PostgreSQL. If `runs.status` is already terminal (`succeeded`, `waiting_approval`, `failed`, `cancelled`), FastAPI synthesizes and sends the `done` event immediately and closes the stream so late subscribers never hang.
