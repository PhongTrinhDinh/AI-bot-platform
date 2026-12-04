// ponytail: hard-coded demo data matching the design. Replace with FastAPI calls (/api/*) once the backend exists.
import type { ReactNode } from "react";

export type Bot = {
  id: string;
  name: string;
  initials: string;
  models: string;
  status: string;
  lastTime: string;
  lastLine: string;
  waiting: boolean;
};

export const bots: Bot[] = [
  {
    id: "work-reminder",
    name: "Work Reminder",
    initials: "WR",
    models: "gpt-5-mini · gpt-5",
    status: "Active · version 3 · every 15 min",
    lastTime: "10:15",
    lastLine: "Draft reply waiting in Inbox",
    waiting: true,
  },
];

export const currentUser = { username: "vietanh", initials: "VA", workspace: "Viet Anh's workspace" };

// Bot text is a ReactNode, never an HTML string: real bot output comes from emails, so raw HTML would be an XSS hole.
export type ChatMessage =
  | { kind: "bot"; time: string; body: ReactNode; tags?: { label: string; tone: "info" | "warn" }[]; rate?: boolean; approval?: string }
  | { kind: "user"; text: string }
  | { kind: "note"; text: string };

const B = ({ children }: { children: ReactNode }) => <strong className="font-semibold">{children}</strong>;

export const chatHistory: ChatMessage[] = [
  { kind: "note", text: "Today" },
  {
    kind: "bot",
    time: "09:16",
    body: (
      <>
        New deadline from <B>HR Team</B>: submit the monthly timesheet by <B>Fri 6 Dec, 17:00</B>. I&apos;ll remind you Friday at 09:00.
      </>
    ),
    tags: [
      { label: "Deadline", tone: "info" },
      { label: "High", tone: "warn" },
    ],
    rate: true,
  },
  {
    kind: "bot",
    time: "09:43",
    body: (
      <>
        <B>Tran Minh</B> asked if you can send the Q4 report draft by Friday. I drafted a short reply. It&apos;s waiting for your approval — nothing is
        sent until you say so.
      </>
    ),
    approval: "Re: Q4 report draft",
  },
  { kind: "user", text: "What else is urgent this week?" },
  {
    kind: "bot",
    time: "10:05",
    body: (
      <>
        Three things this week:
        <ol className="mt-1 list-decimal pl-5">
          <li>
            <B>Today 14:00</B> — demo planning with Lan (she asked you to confirm the time).
          </li>
          <li>
            <B>Fri 17:00</B> — monthly timesheet.
          </li>
          <li>
            <B>Fri, end of day</B> — Q4 report draft to Minh.
          </li>
        </ol>
      </>
    ),
  },
  { kind: "note", text: "Checked Gmail at 10:15 · nothing new · $0" },
];

export const agents = [
  {
    key: "triage",
    name: "Triage",
    summary: "Sorts each new email + urgency",
    tag: "Read-only",
    tone: "info",
    model: "gpt-5-mini (your key)",
    tools: "gmail.list_messages, gmail.get_message (read)",
    instructions:
      "Sort work emails for one person. Return category (action_needed, deadline, fyi, ignore), urgency, a one-line summary and any deadline. JSON only.",
  },
  {
    key: "action",
    name: "Action",
    summary: "Tasks, reminders, draft replies",
    tag: "Needs approval to send",
    tone: "warn",
    model: "gpt-5 (your key)",
    tools: "gmail.get_message (read), gmail.send_message (write, approval)",
    instructions:
      "For action_needed or deadline emails: write a short task, set a reminder before the deadline, and draft a reply if one is expected. Never send — propose for approval.",
  },
  {
    key: "notifier",
    name: "Notifier",
    summary: "Posts to this chat and Telegram",
    tag: "No AI",
    tone: "ok",
    model: "None (code)",
    tools: "notify.chat, notify.telegram",
    instructions: "One message per important email. High urgency first. Skip anything already sent.",
  },
] as const;

export const runs = [
  { time: "09:42", text: "3 new emails", result: "Waiting approval", tone: "warn" },
  { time: "09:27", text: "nothing new", result: "$0", tone: "muted" },
  { time: "09:15", text: "1 new email", result: "Done · $0.0008", tone: "ok" },
  { time: "08:45", text: "Gmail sign-in expired", result: "Failed", tone: "bad" },
] as const;

export const runSteps = [
  { label: "1. Check Gmail · code", detail: "0.3 s · $0" },
  { label: "2. Triage · gpt-5-mini", detail: "2,050 tok · 1.9 s · $0.0006" },
  { label: "3. Action · gpt-5", detail: "2,480 tok · 4.2 s · $0.0065" },
];

export type InboxItem = {
  status: "approval" | "expired" | "done";
  time: string;
  title: string;
  from: string;
  urgency: string;
  category: string;
  deadline: string;
  summary: string;
  to?: string;
  subject?: string;
  body?: string;
};

export const inboxItems: InboxItem[] = [
  {
    status: "approval",
    time: "9:42",
    title: "Reply to Minh about the Q4 report deadline",
    from: "Tran Minh",
    urgency: "High",
    category: "Action needed",
    deadline: "Fri 6 Dec",
    summary: "Minh asks if you can send the Q4 report draft by Friday so the team can review it on Monday.",
    to: "minh.tran@example.com",
    subject: "Re: Q4 report draft",
    body: "Hi Minh,\nYes, I will send the Q4 report draft by Friday afternoon.\nI will share the link here when it is ready.\nBest,\nViet Anh",
  },
  {
    status: "approval",
    time: "Yesterday",
    title: "Confirm meeting time with Lan",
    from: "Nguyen Lan",
    urgency: "Medium",
    category: "Action needed",
    deadline: "Thu 5 Dec",
    summary: "Lan suggests meeting Thursday at 2 pm or 4 pm to plan the demo.",
    to: "lan.nguyen@example.com",
    subject: "Re: Demo planning",
    body: "Hi Lan,\nThursday at 2 pm works for me.\nSee you then,\nViet Anh",
  },
  {
    status: "expired",
    time: "Tue",
    title: "Reply to the venue about the team dinner",
    from: "Pham Hoa",
    urgency: "Medium",
    category: "Action needed",
    deadline: "Wed 4 Dec",
    summary: "No answer in 24 hours, so the reply was not sent. The draft is kept if you want to send it yourself.",
  },
  {
    status: "done",
    time: "Mon",
    title: "Reply sent: leave request confirmed",
    from: "HR Team",
    urgency: "Medium",
    category: "Action needed",
    deadline: "—",
    summary: "You approved the reply on Monday at 10:05. Gmail message id recorded in the run log.",
  },
];
