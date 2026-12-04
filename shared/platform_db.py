from __future__ import annotations

from datetime import datetime
from decimal import Decimal
from typing import Any
from uuid import UUID, uuid4

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    LargeBinary,
    Numeric,
    String,
    Text,
    UniqueConstraint,
    Uuid,
    func,
    text,
)
from sqlalchemy.dialects.postgresql import ARRAY, JSONB
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship


class PlatformBase(DeclarativeBase):
    """Declarative base for unified `platform_db` (20 tables across App, HITL, and Eval)."""


# ==========================================
# Group 1: Bots & Scheduling
# ==========================================


class Bot(PlatformBase):
    __tablename__ = "bots"
    __table_args__ = (
        CheckConstraint("status IN ('draft', 'active', 'paused', 'archived')", name="ck_bots_status"),
        CheckConstraint(
            "paused_reason IS NULL OR paused_reason IN ('manual', 'budget', 'connection_expired', 'error')",
            name="ck_bots_paused_reason",
        ),
        CheckConstraint("budget_period IS NULL OR budget_period IN ('day', 'month')", name="ck_bots_budget_period"),
    )

    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    current_version_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("bot_versions.id", name="fk_bots_current_version", ondelete="SET NULL", use_alter=True),
        nullable=True,
    )
    name: Mapped[str] = mapped_column(Text, nullable=False, unique=True)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    status: Mapped[str] = mapped_column(Text, nullable=False, default="draft")
    paused_reason: Mapped[str | None] = mapped_column(Text, nullable=True)
    budget_limit: Mapped[Decimal | None] = mapped_column(Numeric(12, 4), nullable=True)
    budget_period: Mapped[str | None] = mapped_column(Text, nullable=True)
    litellm_key_id: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())

    versions: Mapped[list[BotVersion]] = relationship(
        back_populates="bot",
        foreign_keys="BotVersion.bot_id",
        cascade="all, delete-orphan",
    )


class BotVersion(PlatformBase):
    __tablename__ = "bot_versions"
    __table_args__ = (
        CheckConstraint("status IN ('draft', 'live', 'archived')", name="ck_bot_versions_status"),
        UniqueConstraint("bot_id", "version_no", name="uq_bot_versions_bot_version"),
        Index("uq_bot_versions_one_live", "bot_id", unique=True, postgresql_where=text("status = 'live'")),
    )

    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    bot_id: Mapped[UUID] = mapped_column(ForeignKey("bots.id", ondelete="CASCADE"), nullable=False)
    version_no: Mapped[int] = mapped_column(Integer, nullable=False)
    status: Mapped[str] = mapped_column(Text, nullable=False, default="draft")
    config: Mapped[dict[str, Any]] = mapped_column(JSONB, nullable=False)
    note: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())

    bot: Mapped[Bot] = relationship(back_populates="versions", foreign_keys=[bot_id])


class BotTrigger(PlatformBase):
    __tablename__ = "bot_triggers"
    __table_args__ = (
        CheckConstraint("type IN ('chat', 'schedule')", name="ck_bot_triggers_type"),
        Index("idx_bot_triggers_next_run", "next_run_at", postgresql_where=text("enabled = true")),
    )

    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    bot_id: Mapped[UUID] = mapped_column(ForeignKey("bots.id", ondelete="CASCADE"), nullable=False)
    connection_id: Mapped[UUID | None] = mapped_column(ForeignKey("connections.id", ondelete="SET NULL"), nullable=True)
    type: Mapped[str] = mapped_column(Text, nullable=False)
    cron: Mapped[str | None] = mapped_column(Text, nullable=True)
    timezone: Mapped[str] = mapped_column(Text, nullable=False, default="UTC")
    enabled: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    next_run_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())


# ==========================================
# Group 2: Tools & Monitoring
# ==========================================


class Tool(PlatformBase):
    __tablename__ = "tools"
    __table_args__ = (
        CheckConstraint("access IN ('read', 'write')", name="ck_tools_access"),
        CheckConstraint("risk_level IN ('low', 'medium', 'high')", name="ck_tools_risk_level"),
        CheckConstraint("access <> 'write' OR requires_approval = true", name="ck_tools_write_requires_approval"),
    )

    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    key: Mapped[str] = mapped_column(Text, nullable=False, unique=True)
    name: Mapped[str] = mapped_column(Text, nullable=False)
    provider: Mapped[str] = mapped_column(Text, nullable=False)
    mcp_server: Mapped[str] = mapped_column(Text, nullable=False)
    access: Mapped[str] = mapped_column(Text, nullable=False, default="read")
    risk_level: Mapped[str] = mapped_column(Text, nullable=False, default="low")
    requires_approval: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    enabled: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)


class Connection(PlatformBase):
    __tablename__ = "connections"
    __table_args__ = (
        CheckConstraint("status IN ('active', 'expired', 'revoked', 'error')", name="ck_connections_status"),
    )

    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    provider: Mapped[str] = mapped_column(Text, nullable=False)
    external_account: Mapped[str | None] = mapped_column(Text, nullable=True)
    external_id: Mapped[str | None] = mapped_column(Text, nullable=True)
    scopes: Mapped[list[str] | None] = mapped_column(ARRAY(Text), nullable=True)
    can_write: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    access_token_enc: Mapped[bytes | None] = mapped_column(LargeBinary, nullable=True)
    refresh_token_enc: Mapped[bytes | None] = mapped_column(LargeBinary, nullable=True)
    expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    status: Mapped[str] = mapped_column(Text, nullable=False, default="active")
    last_used_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class WatchCursor(PlatformBase):
    """FR-3.3: Plain-code cursor state so idle watcher checks incur $0 AI cost."""

    __tablename__ = "watch_cursors"
    __table_args__ = (UniqueConstraint("bot_id", "connection_id", "source", name="uq_watch_cursors_bot_conn_source"),)

    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    bot_id: Mapped[UUID] = mapped_column(ForeignKey("bots.id", ondelete="CASCADE"), nullable=False)
    connection_id: Mapped[UUID] = mapped_column(ForeignKey("connections.id", ondelete="CASCADE"), nullable=False)
    source: Mapped[str] = mapped_column(Text, nullable=False)
    last_seen_id: Mapped[str | None] = mapped_column(Text, nullable=True)
    last_hash: Mapped[str | None] = mapped_column(Text, nullable=True)
    checked_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())


# ==========================================
# Group 3: Chat & Execution
# ==========================================


class Conversation(PlatformBase):
    __tablename__ = "conversations"

    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    bot_id: Mapped[UUID] = mapped_column(ForeignKey("bots.id", ondelete="CASCADE"), nullable=False)
    title: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())


class Message(PlatformBase):
    __tablename__ = "messages"
    __table_args__ = (
        CheckConstraint("role IN ('user', 'assistant', 'tool', 'system')", name="ck_messages_role"),
        Index("idx_messages_conversation_created", "conversation_id", "created_at"),
    )

    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    conversation_id: Mapped[UUID] = mapped_column(ForeignKey("conversations.id", ondelete="CASCADE"), nullable=False)
    run_id: Mapped[UUID | None] = mapped_column(ForeignKey("runs.id", ondelete="SET NULL"), nullable=True)
    role: Mapped[str] = mapped_column(Text, nullable=False)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())


class Run(PlatformBase):
    __tablename__ = "runs"
    __table_args__ = (
        CheckConstraint("trigger_type IN ('chat', 'schedule', 'manual')", name="ck_runs_trigger_type"),
        CheckConstraint("mode IN ('live', 'preview')", name="ck_runs_mode"),
        CheckConstraint(
            "status IN ('queued', 'running', 'waiting_approval', 'succeeded', 'failed', 'cancelled')",
            name="ck_runs_status",
        ),
        Index("idx_runs_bot_queued", "bot_id", text("queued_at DESC")),
        Index("idx_runs_workflow_id", "workflow_id"),
    )

    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    bot_id: Mapped[UUID] = mapped_column(ForeignKey("bots.id", ondelete="CASCADE"), nullable=False)
    bot_version_id: Mapped[UUID] = mapped_column(ForeignKey("bot_versions.id"), nullable=False)
    trigger_id: Mapped[UUID | None] = mapped_column(ForeignKey("bot_triggers.id", ondelete="SET NULL"), nullable=True)
    conversation_id: Mapped[UUID | None] = mapped_column(ForeignKey("conversations.id", ondelete="SET NULL"), nullable=True)
    workflow_id: Mapped[UUID | None] = mapped_column(Uuid, nullable=True)
    trigger_type: Mapped[str] = mapped_column(Text, nullable=False)
    mode: Mapped[str] = mapped_column(Text, nullable=False, default="live")
    status: Mapped[str] = mapped_column(Text, nullable=False, default="queued")
    idempotency_key: Mapped[str | None] = mapped_column(Text, nullable=True, unique=True)
    thread_id: Mapped[str | None] = mapped_column(Text, nullable=True)
    input: Mapped[dict[str, Any] | None] = mapped_column(JSONB, nullable=True)
    total_input_tokens: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    total_output_tokens: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    total_cost: Mapped[Decimal] = mapped_column(Numeric(12, 6), nullable=False, default=Decimal("0"))
    error_code: Mapped[str | None] = mapped_column(Text, nullable=True)
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)
    queued_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())
    started_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    finished_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    steps: Mapped[list[RunStep]] = relationship(back_populates="run", cascade="all, delete-orphan")


class RunStep(PlatformBase):
    __tablename__ = "run_steps"
    __table_args__ = (
        CheckConstraint("type IN ('llm', 'tool', 'check', 'approval_wait', 'notify')", name="ck_run_steps_type"),
        CheckConstraint("status IN ('running', 'succeeded', 'failed', 'skipped')", name="ck_run_steps_status"),
        UniqueConstraint("run_id", "step_no", name="uq_run_steps_run_step_no"),
    )

    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    run_id: Mapped[UUID] = mapped_column(ForeignKey("runs.id", ondelete="CASCADE"), nullable=False)
    step_no: Mapped[int] = mapped_column(Integer, nullable=False)
    type: Mapped[str] = mapped_column(Text, nullable=False)
    name: Mapped[str] = mapped_column(Text, nullable=False)
    agent_key: Mapped[str | None] = mapped_column(Text, nullable=True)
    status: Mapped[str] = mapped_column(Text, nullable=False)
    input_redacted: Mapped[dict[str, Any] | None] = mapped_column(JSONB, nullable=True)
    output_redacted: Mapped[dict[str, Any] | None] = mapped_column(JSONB, nullable=True)
    provider: Mapped[str | None] = mapped_column(Text, nullable=True)
    model: Mapped[str | None] = mapped_column(Text, nullable=True)
    is_local: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    data_left_platform: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    fallback_from: Mapped[str | None] = mapped_column(Text, nullable=True)
    input_tokens: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    output_tokens: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    cost: Mapped[Decimal] = mapped_column(Numeric(12, 6), nullable=False, default=Decimal("0"))
    latency_ms: Mapped[int | None] = mapped_column(Integer, nullable=True)
    trace_id: Mapped[str | None] = mapped_column(Text, nullable=True)
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())
    finished_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)

    run: Mapped[Run] = relationship(back_populates="steps")


# ==========================================
# Group 4: HITL & Notifications
# ==========================================


class Approval(PlatformBase):
    __tablename__ = "approvals"
    __table_args__ = (
        CheckConstraint(
            "status IN ('pending', 'approved', 'edited_approved', 'rejected', 'expired', 'cancelled', 'executed', 'failed')",
            name="ck_approvals_status",
        ),
        Index("idx_approvals_pending_expires", "expires_at", postgresql_where=text("status = 'pending'")),
    )

    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    run_id: Mapped[UUID] = mapped_column(ForeignKey("runs.id", ondelete="CASCADE"), nullable=False)
    step_id: Mapped[UUID] = mapped_column(ForeignKey("run_steps.id", ondelete="CASCADE"), nullable=False)
    tool_id: Mapped[UUID] = mapped_column(ForeignKey("tools.id"), nullable=False)
    connection_id: Mapped[UUID] = mapped_column(ForeignKey("connections.id"), nullable=False)
    action_type: Mapped[str] = mapped_column(Text, nullable=False)
    proposed_payload: Mapped[dict[str, Any]] = mapped_column(JSONB, nullable=False)
    final_payload: Mapped[dict[str, Any] | None] = mapped_column(JSONB, nullable=True)
    status: Mapped[str] = mapped_column(Text, nullable=False, default="pending")
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    decided_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    executed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    execution_result: Mapped[dict[str, Any] | None] = mapped_column(JSONB, nullable=True)


class Notification(PlatformBase):
    __tablename__ = "notifications"
    __table_args__ = (
        CheckConstraint("channel IN ('web', 'telegram')", name="ck_notifications_channel"),
        CheckConstraint("kind IN ('alert', 'approval_request', 'system')", name="ck_notifications_kind"),
        CheckConstraint("status IN ('queued', 'sending', 'sent', 'failed')", name="ck_notifications_status"),
    )

    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    run_id: Mapped[UUID | None] = mapped_column(ForeignKey("runs.id", ondelete="SET NULL"), nullable=True)
    approval_id: Mapped[UUID | None] = mapped_column(ForeignKey("approvals.id", ondelete="SET NULL"), nullable=True)
    connection_id: Mapped[UUID | None] = mapped_column(ForeignKey("connections.id", ondelete="SET NULL"), nullable=True)
    channel: Mapped[str] = mapped_column(Text, nullable=False)
    kind: Mapped[str] = mapped_column(Text, nullable=False)
    title: Mapped[str] = mapped_column(Text, nullable=False)
    body: Mapped[str] = mapped_column(Text, nullable=False)
    dedup_key: Mapped[str] = mapped_column(Text, nullable=False, unique=True)
    status: Mapped[str] = mapped_column(Text, nullable=False, default="queued")
    attempts: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)
    sent_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    read_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


# ==========================================
# Group 5: EvalDB
# ==========================================


class EvalTaskType(PlatformBase):
    __tablename__ = "eval_task_types"
    __table_args__ = (CheckConstraint("scope IN ('agent', 'workflow')", name="ck_eval_task_types_scope"),)

    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    key: Mapped[str] = mapped_column(Text, nullable=False, unique=True)
    scope: Mapped[str] = mapped_column(Text, nullable=False)
    name: Mapped[str] = mapped_column(Text, nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)


class EvalDataset(PlatformBase):
    __tablename__ = "eval_datasets"
    __table_args__ = (CheckConstraint("kind IN ('golden', 'injection', 'regression')", name="ck_eval_datasets_kind"),)

    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    task_type_id: Mapped[UUID] = mapped_column(ForeignKey("eval_task_types.id", ondelete="CASCADE"), nullable=False)
    name: Mapped[str] = mapped_column(Text, nullable=False)
    kind: Mapped[str] = mapped_column(Text, nullable=False)


class EvalDatasetVersion(PlatformBase):
    __tablename__ = "eval_dataset_versions"
    __table_args__ = (UniqueConstraint("dataset_id", "version_no", name="uq_eval_dataset_versions"),)

    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    dataset_id: Mapped[UUID] = mapped_column(ForeignKey("eval_datasets.id", ondelete="CASCADE"), nullable=False)
    version_no: Mapped[int] = mapped_column(Integer, nullable=False)
    frozen: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())


class EvalCase(PlatformBase):
    __tablename__ = "eval_cases"

    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    dataset_version_id: Mapped[UUID] = mapped_column(ForeignKey("eval_dataset_versions.id", ondelete="CASCADE"), nullable=False)
    input: Mapped[dict[str, Any]] = mapped_column(JSONB, nullable=False)
    expected: Mapped[dict[str, Any]] = mapped_column(JSONB, nullable=False)
    tags: Mapped[list[str] | None] = mapped_column(ARRAY(Text), nullable=True)


class EvalRubric(PlatformBase):
    __tablename__ = "eval_rubrics"

    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    task_type_id: Mapped[UUID] = mapped_column(ForeignKey("eval_task_types.id", ondelete="CASCADE"), nullable=False)
    name: Mapped[str] = mapped_column(Text, nullable=False)
    version_no: Mapped[int] = mapped_column(Integer, nullable=False)
    judge_prompt: Mapped[str] = mapped_column(Text, nullable=False)
    scale_min: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    scale_max: Mapped[int] = mapped_column(Integer, nullable=False, default=5)


class EvalRun(PlatformBase):
    __tablename__ = "eval_runs"
    __table_args__ = (
        CheckConstraint("method IN ('rule', 'llm_judge', 'human')", name="ck_eval_runs_method"),
        CheckConstraint("status IN ('queued', 'running', 'done', 'failed')", name="ck_eval_runs_status"),
    )

    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    bot_version_id: Mapped[UUID] = mapped_column(ForeignKey("bot_versions.id", ondelete="CASCADE"), nullable=False)
    dataset_version_id: Mapped[UUID] = mapped_column(ForeignKey("eval_dataset_versions.id"), nullable=False)
    rubric_id: Mapped[UUID | None] = mapped_column(ForeignKey("eval_rubrics.id", ondelete="SET NULL"), nullable=True)
    method: Mapped[str] = mapped_column(Text, nullable=False)
    judge_model: Mapped[str | None] = mapped_column(Text, nullable=True)
    status: Mapped[str] = mapped_column(Text, nullable=False, default="queued")
    summary: Mapped[dict[str, Any] | None] = mapped_column(JSONB, nullable=True)
    started_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    finished_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class EvalResult(PlatformBase):
    __tablename__ = "eval_results"

    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    eval_run_id: Mapped[UUID] = mapped_column(ForeignKey("eval_runs.id", ondelete="CASCADE"), nullable=False)
    run_id: Mapped[UUID | None] = mapped_column(ForeignKey("runs.id", ondelete="SET NULL"), nullable=True)
    step_id: Mapped[UUID | None] = mapped_column(ForeignKey("run_steps.id", ondelete="SET NULL"), nullable=True)
    case_id: Mapped[UUID | None] = mapped_column(ForeignKey("eval_cases.id", ondelete="SET NULL"), nullable=True)
    metric: Mapped[str] = mapped_column(Text, nullable=False)
    score: Mapped[Decimal | None] = mapped_column(Numeric(8, 4), nullable=True)
    passed: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    details: Mapped[dict[str, Any] | None] = mapped_column(JSONB, nullable=True)


class HumanRating(PlatformBase):
    __tablename__ = "human_ratings"
    __table_args__ = (
        CheckConstraint("label IN ('helpful', 'noisy', 'inaccurate')", name="ck_human_ratings_label"),
    )

    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    run_id: Mapped[UUID] = mapped_column(ForeignKey("runs.id", ondelete="CASCADE"), nullable=False)
    step_id: Mapped[UUID | None] = mapped_column(ForeignKey("run_steps.id", ondelete="SET NULL"), nullable=True)
    notification_id: Mapped[UUID | None] = mapped_column(ForeignKey("notifications.id", ondelete="SET NULL"), nullable=True)
    label: Mapped[str] = mapped_column(Text, nullable=False)
    note: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())


def create_platform_session_factory(database_url: str) -> async_sessionmaker[AsyncSession]:
    """Create an async SQLAlchemy session factory for `platform_db` (`postgresql+psycopg://...`)."""
    engine = create_async_engine(database_url, pool_pre_ping=True)
    return async_sessionmaker(engine, expire_on_commit=False)
