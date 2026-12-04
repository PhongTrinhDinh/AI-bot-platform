# Frontend (Next.js)

Web app for the AI Bot Platform, built from the "G1 app screens" design canvas.

Stack (pinned per `docs/overview.md`): Next.js 16.5 (App Router, Turbopack), React 19.3, TypeScript 6.0, Tailwind CSS 4.3.

## Run

```bash
pnpm install
pnpm dev        # http://localhost:3000 (Caddy proxies / here, /api/* to FastAPI on :8000)
pnpm test       # validation unit tests (node:test)
pnpm lint
pnpm build
```

## Pages

| Route | Screen |
| --- | --- |
| `/signup`, `/login` | Sign up, log in |
| `/bots/[botId]` | Chat with a bot; the panel button opens Setup / Agents / Runs / Quality |
| `/bots/new` | New bot setup in chat (Work Reminder template) |
| `/inbox` | Approvals: approve, edit & approve, reject, rate |
| `/settings` | Model keys, connections, account, your data |

## Not wired yet

All data comes from `lib/mock.tsx` and nothing calls the backend. Search the code for `ponytail:` comments to find each place to connect:
login and sign-up (Better Auth), chat streaming (SSE), approval decisions, and settings actions.
