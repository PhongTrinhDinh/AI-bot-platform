# Functional Requirements Documents (RFD)

Version: 1.0\
Status: Draft\
Architecture baseline: Durable state + Ephemeral MicroVM (`smolvm`)

## Purpose & Scope

This document defines the functional and non-functional requirements for a web-based AI agent platform capable of creating, orchestrating, sandboxing, and monitoring autonomous agents.\
The system decouples agent state (stored durably in PostgreSQL) from tool execution (run inside ephemeral smolvm microVMs). This allows the platform to launch on a single bare-metal KVM server for early deployments and scale horizontally to thousands of concurrent agents without architectural rewrites.

## User Roles & Actors

| Actor | Role description |
|:-----:|:----------------:|

## Functional Requirements
---

## Non-Functional Requirements
---