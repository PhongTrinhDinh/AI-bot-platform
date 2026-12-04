from __future__ import annotations

from contextlib import contextmanager
from contextvars import ContextVar
from datetime import datetime, timezone
import json
import logging
import os
import sys
from typing import Any, Iterator, Mapping
from uuid import UUID

_run_id: ContextVar[str | None] = ContextVar("run_id", default=None)
_workflow_id: ContextVar[str | None] = ContextVar("workflow_id", default=None)
_agent_id: ContextVar[str | None] = ContextVar("agent_id", default=None)
_agent_version: ContextVar[str | None] = ContextVar("agent_version", default=None)

_STANDARD_RECORD_ATTRS = frozenset(logging.LogRecord("", 0, "", 0, "", (), None).__dict__.keys()) | {
    "message",
    "asctime",
}
_SECRET_SUBSTRINGS = ("password", "secret", "token", "api_key", "authorization", "encryption_key", "oauth", "refresh")


def _to_str(val: str | UUID | None) -> str | None:
    return str(val) if val is not None else None


def bind_log_context(
    *,
    run_id: str | UUID | None = None,
    workflow_id: str | UUID | None = None,
    agent_id: str | None = None,
    agent_version: str | None = None,
) -> None:
    """Bind correlation IDs for the current async task (e.g., in FastAPI middleware)."""
    if run_id is not None:
        _run_id.set(_to_str(run_id))
    if workflow_id is not None:
        _workflow_id.set(_to_str(workflow_id))
    if agent_id is not None:
        _agent_id.set(agent_id)
    if agent_version is not None:
        _agent_version.set(agent_version)


@contextmanager
def log_context(
    *,
    run_id: str | UUID | None = None,
    workflow_id: str | UUID | None = None,
    agent_id: str | None = None,
    agent_version: str | None = None,
) -> Iterator[dict[str, str | None]]:
    """Scoped correlation context for Worker / Scheduler stream job handling."""
    tokens = (
        _run_id.set(_to_str(run_id) if run_id is not None else _run_id.get()),
        _workflow_id.set(_to_str(workflow_id) if workflow_id is not None else _workflow_id.get()),
        _agent_id.set(agent_id if agent_id is not None else _agent_id.get()),
        _agent_version.set(agent_version if agent_version is not None else _agent_version.get()),
    )
    try:
        yield get_log_context()
    finally:
        for var, token in zip((_run_id, _workflow_id, _agent_id, _agent_version), tokens):
            var.reset(token)


def log_context_from_payload(payload: Mapping[str, Any]) -> Any:
    """Bind correlation context directly from a Redis Stream message or HTTP JSON payload."""
    return log_context(
        run_id=payload.get("run_id"),
        workflow_id=payload.get("workflow_id"),
        agent_id=payload.get("agent_id"),
        agent_version=payload.get("agent_version"),
    )


def get_log_context() -> dict[str, str | None]:
    """Return correlation fields to attach to Redis Stream XADD payloads or HTTP headers."""
    return {
        "run_id": _run_id.get(),
        "workflow_id": _workflow_id.get(),
        "agent_id": _agent_id.get(),
        "agent_version": _agent_version.get(),
    }


def litellm_metadata(**extra: Any) -> dict[str, Any]:
    """Build metadata for langchain-openai `extra_body={'metadata': litellm_metadata()}`."""
    ctx = get_log_context()
    agent = ctx["agent_id"]
    version = ctx["agent_version"] or "unknown"
    meta: dict[str, Any] = {
        **ctx,
        "trace_id": ctx["workflow_id"] or ctx["run_id"],
        "session_id": ctx["run_id"],
        "tags": [f"{agent}:{version}"] if agent else [],
    }
    meta.update(extra)
    return meta


def _redact(key: str, value: Any) -> Any:
    lower = key.lower()
    if any(s in lower for s in _SECRET_SUBSTRINGS):
        return "[REDACTED]"
    return value


class JsonLogFormatter(logging.Formatter):
    """Single-line JSON formatter guaranteeing correlation IDs on every log line."""

    def __init__(self, service: str) -> None:
        super().__init__()
        self.service = service

    def format(self, record: logging.LogRecord) -> str:
        payload: dict[str, Any] = {
            "ts": datetime.fromtimestamp(record.created, tz=timezone.utc).isoformat(),
            "level": record.levelname,
            "service": self.service,
            "logger": record.name,
            "msg": record.getMessage(),
            **get_log_context(),
        }
        for key, value in record.__dict__.items():
            if key not in _STANDARD_RECORD_ATTRS and key not in payload and not key.startswith("_"):
                payload[key] = _redact(key, value)
        if record.exc_info:
            payload["error"] = self.formatException(record.exc_info)
        return json.dumps(payload, default=str, ensure_ascii=False)


def get_logger(name: str) -> logging.Logger:
    """Return a standard logger configured to emit through the root JSON formatter."""
    return logging.getLogger(name)


def setup_json_logging(service: str | None = None, level: str | None = None) -> None:
    """Configure root + Uvicorn loggers and uncaught exception hook for Docker json-file."""
    svc = service or os.getenv("SERVICE_NAME", "app")
    lvl = (level or os.getenv("LOG_LEVEL", "INFO")).upper()
    handler = logging.StreamHandler(sys.stdout)
    handler.setFormatter(JsonLogFormatter(service=svc))

    root = logging.getLogger()
    root.handlers.clear()
    root.addHandler(handler)
    root.setLevel(lvl)

    for name in ("uvicorn", "uvicorn.error", "uvicorn.access"):
        uv_logger = logging.getLogger(name)
        uv_logger.handlers.clear()
        uv_logger.propagate = True

    def _log_uncaught(exc_type: type[BaseException], exc_value: BaseException, exc_tb: Any) -> None:
        if issubclass(exc_type, KeyboardInterrupt):
            sys.__excepthook__(exc_type, exc_value, exc_tb)
            return
        root.critical("unhandled_exception", exc_info=(exc_type, exc_value, exc_tb))

    sys.excepthook = _log_uncaught
