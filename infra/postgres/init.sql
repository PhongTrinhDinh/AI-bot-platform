-- Separate infrastructure databases on the shared PostgreSQL cluster
-- Note: platform_db is created automatically via POSTGRES_DB=platform_db (holds all 20 app + eval tables)
CREATE DATABASE litellm_db;
CREATE DATABASE langfuse_db;

-- Non-superuser role for FastAPI, Scheduler, and Workers
DO $$
BEGIN
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'app_user') THEN
        CREATE ROLE app_user LOGIN PASSWORD 'change_me_app_db_password' NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
    END IF;
END
$$;

GRANT CONNECT ON DATABASE platform_db TO app_user;

\connect platform_db

-- ==========================================
-- Group 1: Bots & Scheduling
-- ==========================================

CREATE TABLE IF NOT EXISTS bots (
    id UUID PRIMARY KEY,
    current_version_id UUID,
    name TEXT NOT NULL UNIQUE,
    description TEXT,
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'paused', 'archived')),
    paused_reason TEXT CHECK (paused_reason IS NULL OR paused_reason IN ('manual', 'budget', 'connection_expired', 'error')),
    budget_limit NUMERIC(12, 4),
    budget_period TEXT CHECK (budget_period IS NULL OR budget_period IN ('day', 'month')),
    litellm_key_id TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS bot_versions (
    id UUID PRIMARY KEY,
    bot_id UUID NOT NULL REFERENCES bots (id) ON DELETE CASCADE,
    version_no INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'live', 'archived')),
    config JSONB NOT NULL,
    note TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_bot_versions_bot_version UNIQUE (bot_id, version_no)
);

ALTER TABLE bots
    DROP CONSTRAINT IF EXISTS fk_bots_current_version,
    ADD CONSTRAINT fk_bots_current_version FOREIGN KEY (current_version_id) REFERENCES bot_versions (id) ON DELETE SET NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_bot_versions_one_live ON bot_versions (bot_id) WHERE status = 'live';

-- ==========================================
-- Group 2: Tools & Monitoring
-- ==========================================

CREATE TABLE IF NOT EXISTS tools (
    id UUID PRIMARY KEY,
    key TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    provider TEXT NOT NULL,
    mcp_server TEXT NOT NULL,
    access TEXT NOT NULL DEFAULT 'read' CHECK (access IN ('read', 'write')),
    risk_level TEXT NOT NULL DEFAULT 'low' CHECK (risk_level IN ('low', 'medium', 'high')),
    requires_approval BOOLEAN NOT NULL DEFAULT FALSE,
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    CONSTRAINT ck_tools_write_requires_approval CHECK (access <> 'write' OR requires_approval = TRUE)
);

CREATE TABLE IF NOT EXISTS connections (
    id UUID PRIMARY KEY,
    provider TEXT NOT NULL,
    external_account TEXT,
    external_id TEXT,
    scopes TEXT[],
    can_write BOOLEAN NOT NULL DEFAULT FALSE,
    access_token_enc BYTEA,
    refresh_token_enc BYTEA,
    expires_at TIMESTAMPTZ,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'expired', 'revoked', 'error')),
    last_used_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS bot_triggers (
    id UUID PRIMARY KEY,
    bot_id UUID NOT NULL REFERENCES bots (id) ON DELETE CASCADE,
    connection_id UUID REFERENCES connections (id) ON DELETE SET NULL,
    type TEXT NOT NULL CHECK (type IN ('chat', 'schedule')),
    cron TEXT,
    timezone TEXT NOT NULL DEFAULT 'UTC',
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    next_run_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_bot_triggers_next_run ON bot_triggers (next_run_at) WHERE enabled = TRUE;

CREATE TABLE IF NOT EXISTS watch_cursors (
    id UUID PRIMARY KEY,
    bot_id UUID NOT NULL REFERENCES bots (id) ON DELETE CASCADE,
    connection_id UUID NOT NULL REFERENCES connections (id) ON DELETE CASCADE,
    source TEXT NOT NULL,
    last_seen_id TEXT,
    last_hash TEXT,
    checked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_watch_cursors_bot_conn_source UNIQUE (bot_id, connection_id, source)
);

-- ==========================================
-- Group 3: Chat & Execution
-- ==========================================

CREATE TABLE IF NOT EXISTS conversations (
    id UUID PRIMARY KEY,
    bot_id UUID NOT NULL REFERENCES bots (id) ON DELETE CASCADE,
    title TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS runs (
    id UUID PRIMARY KEY,
    bot_id UUID NOT NULL REFERENCES bots (id) ON DELETE CASCADE,
    bot_version_id UUID NOT NULL REFERENCES bot_versions (id),
    trigger_id UUID REFERENCES bot_triggers (id) ON DELETE SET NULL,
    conversation_id UUID REFERENCES conversations (id) ON DELETE SET NULL,
    workflow_id UUID,
    trigger_type TEXT NOT NULL CHECK (trigger_type IN ('chat', 'schedule', 'manual')),
    mode TEXT NOT NULL DEFAULT 'live' CHECK (mode IN ('live', 'preview')),
    status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'running', 'waiting_approval', 'succeeded', 'failed', 'cancelled')),
    idempotency_key TEXT UNIQUE,
    thread_id TEXT,
    input JSONB,
    total_input_tokens INTEGER NOT NULL DEFAULT 0,
    total_output_tokens INTEGER NOT NULL DEFAULT 0,
    total_cost NUMERIC(12, 6) NOT NULL DEFAULT 0,
    error_code TEXT,
    error_message TEXT,
    queued_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    started_at TIMESTAMPTZ,
    finished_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_runs_bot_queued ON runs (bot_id, queued_at DESC);
CREATE INDEX IF NOT EXISTS idx_runs_workflow_id ON runs (workflow_id);

CREATE TABLE IF NOT EXISTS messages (
    id UUID PRIMARY KEY,
    conversation_id UUID NOT NULL REFERENCES conversations (id) ON DELETE CASCADE,
    run_id UUID REFERENCES runs (id) ON DELETE SET NULL,
    role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'tool', 'system')),
    content TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_messages_conversation_created ON messages (conversation_id, created_at);

CREATE TABLE IF NOT EXISTS run_steps (
    id UUID PRIMARY KEY,
    run_id UUID NOT NULL REFERENCES runs (id) ON DELETE CASCADE,
    step_no INTEGER NOT NULL,
    type TEXT NOT NULL CHECK (type IN ('llm', 'tool', 'check', 'approval_wait', 'notify')),
    name TEXT NOT NULL,
    agent_key TEXT,
    status TEXT NOT NULL CHECK (status IN ('running', 'succeeded', 'failed', 'skipped')),
    input_redacted JSONB,
    output_redacted JSONB,
    provider TEXT,
    model TEXT,
    is_local BOOLEAN NOT NULL DEFAULT FALSE,
    data_left_platform BOOLEAN NOT NULL DEFAULT FALSE,
    fallback_from TEXT,
    input_tokens INTEGER NOT NULL DEFAULT 0,
    output_tokens INTEGER NOT NULL DEFAULT 0,
    cost NUMERIC(12, 6) NOT NULL DEFAULT 0,
    latency_ms INTEGER,
    trace_id TEXT,
    started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    finished_at TIMESTAMPTZ,
    error_message TEXT,
    CONSTRAINT uq_run_steps_run_step_no UNIQUE (run_id, step_no)
);

-- ==========================================
-- Group 4: HITL & Notifications
-- ==========================================

CREATE TABLE IF NOT EXISTS approvals (
    id UUID PRIMARY KEY,
    run_id UUID NOT NULL REFERENCES runs (id) ON DELETE CASCADE,
    step_id UUID NOT NULL REFERENCES run_steps (id) ON DELETE CASCADE,
    tool_id UUID NOT NULL REFERENCES tools (id),
    connection_id UUID NOT NULL REFERENCES connections (id),
    action_type TEXT NOT NULL,
    proposed_payload JSONB NOT NULL,
    final_payload JSONB,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'edited_approved', 'rejected', 'expired', 'cancelled', 'executed', 'failed')),
    expires_at TIMESTAMPTZ NOT NULL,
    decided_at TIMESTAMPTZ,
    executed_at TIMESTAMPTZ,
    execution_result JSONB
);

CREATE INDEX IF NOT EXISTS idx_approvals_pending_expires ON approvals (expires_at) WHERE status = 'pending';

CREATE TABLE IF NOT EXISTS notifications (
    id UUID PRIMARY KEY,
    run_id UUID REFERENCES runs (id) ON DELETE SET NULL,
    approval_id UUID REFERENCES approvals (id) ON DELETE SET NULL,
    connection_id UUID REFERENCES connections (id) ON DELETE SET NULL,
    channel TEXT NOT NULL CHECK (channel IN ('web', 'telegram')),
    kind TEXT NOT NULL CHECK (kind IN ('alert', 'approval_request', 'system')),
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    dedup_key TEXT NOT NULL UNIQUE,
    status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'sending', 'sent', 'failed')),
    attempts INTEGER NOT NULL DEFAULT 0,
    error_message TEXT,
    sent_at TIMESTAMPTZ,
    read_at TIMESTAMPTZ
);

-- ==========================================
-- Group 5: EvalDB
-- ==========================================

CREATE TABLE IF NOT EXISTS eval_task_types (
    id UUID PRIMARY KEY,
    key TEXT NOT NULL UNIQUE,
    scope TEXT NOT NULL CHECK (scope IN ('agent', 'workflow')),
    name TEXT NOT NULL,
    description TEXT
);

CREATE TABLE IF NOT EXISTS eval_datasets (
    id UUID PRIMARY KEY,
    task_type_id UUID NOT NULL REFERENCES eval_task_types (id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    kind TEXT NOT NULL CHECK (kind IN ('golden', 'injection', 'regression'))
);

CREATE TABLE IF NOT EXISTS eval_dataset_versions (
    id UUID PRIMARY KEY,
    dataset_id UUID NOT NULL REFERENCES eval_datasets (id) ON DELETE CASCADE,
    version_no INTEGER NOT NULL,
    frozen BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_eval_dataset_versions UNIQUE (dataset_id, version_no)
);

CREATE TABLE IF NOT EXISTS eval_cases (
    id UUID PRIMARY KEY,
    dataset_version_id UUID NOT NULL REFERENCES eval_dataset_versions (id) ON DELETE CASCADE,
    input JSONB NOT NULL,
    expected JSONB NOT NULL,
    tags TEXT[]
);

CREATE TABLE IF NOT EXISTS eval_rubrics (
    id UUID PRIMARY KEY,
    task_type_id UUID NOT NULL REFERENCES eval_task_types (id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    version_no INTEGER NOT NULL,
    judge_prompt TEXT NOT NULL,
    scale_min INTEGER NOT NULL DEFAULT 1,
    scale_max INTEGER NOT NULL DEFAULT 5
);

CREATE TABLE IF NOT EXISTS eval_runs (
    id UUID PRIMARY KEY,
    bot_version_id UUID NOT NULL REFERENCES bot_versions (id) ON DELETE CASCADE,
    dataset_version_id UUID NOT NULL REFERENCES eval_dataset_versions (id),
    rubric_id UUID REFERENCES eval_rubrics (id) ON DELETE SET NULL,
    method TEXT NOT NULL CHECK (method IN ('rule', 'llm_judge', 'human')),
    judge_model TEXT,
    status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'running', 'done', 'failed')),
    summary JSONB,
    started_at TIMESTAMPTZ,
    finished_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS eval_results (
    id UUID PRIMARY KEY,
    eval_run_id UUID NOT NULL REFERENCES eval_runs (id) ON DELETE CASCADE,
    run_id UUID REFERENCES runs (id) ON DELETE SET NULL,
    step_id UUID REFERENCES run_steps (id) ON DELETE SET NULL,
    case_id UUID REFERENCES eval_cases (id) ON DELETE SET NULL,
    metric TEXT NOT NULL,
    score NUMERIC(8, 4),
    passed BOOLEAN,
    details JSONB
);

CREATE TABLE IF NOT EXISTS human_ratings (
    id UUID PRIMARY KEY,
    run_id UUID NOT NULL REFERENCES runs (id) ON DELETE CASCADE,
    step_id UUID REFERENCES run_steps (id) ON DELETE SET NULL,
    notification_id UUID REFERENCES notifications (id) ON DELETE SET NULL,
    label TEXT NOT NULL CHECK (label IN ('helpful', 'noisy', 'inaccurate')),
    note TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

GRANT USAGE ON SCHEMA public TO app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO app_user;
