"use client";

import Link from "next/link";
import { useState } from "react";
import { InboxIcon } from "@/components/icons";
import { EmptyState, Pill, type Tone } from "@/components/ui";
import { inboxItems, type InboxItem } from "@/lib/mock";

type Status = InboxItem["status"] | "rejected";
type Decision = "approved" | "rejected";

const statusPill: Record<Status, { label: string; tone: Tone }> = {
  approval: { label: "Needs approval", tone: "warn" },
  expired: { label: "Expired", tone: "muted" },
  done: { label: "Sent", tone: "ok" },
  rejected: { label: "Rejected", tone: "muted" },
};

const filters: { label: string; match: (s: Status) => boolean }[] = [
  { label: "All", match: () => true },
  { label: "Needs approval", match: (s) => s === "approval" },
  { label: "Done", match: (s) => s === "done" || s === "rejected" },
  { label: "Expired", match: (s) => s === "expired" },
];

export default function InboxPage() {
  const [filter, setFilter] = useState(0);
  const [sel, setSel] = useState(0);
  const [editing, setEditing] = useState(false);
  const [edited, setEdited] = useState<Record<number, string>>({});
  const [decided, setDecided] = useState<Record<number, Decision>>({});
  const [rated, setRated] = useState<Record<number, string>>({});

  // ponytail: decisions live in page state only. POST them to the approvals API so the worker can send.
  const statusOf = (i: number): Status => (decided[i] === "approved" ? "done" : (decided[i] ?? inboxItems[i].status));
  const visible = inboxItems.map((_, i) => i).filter((i) => filters[filter].match(statusOf(i)));
  const waiting = inboxItems.filter((_, i) => statusOf(i) === "approval").length;
  const cur = inboxItems[sel];
  const dec = decided[sel];
  const needsApproval = cur.status === "approval" && !dec;

  const decide = (d: Decision) => {
    setDecided({ ...decided, [sel]: d });
    setEditing(false);
  };

  return (
    <main className="flex flex-col gap-5 px-6 py-8 sm:px-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Inbox</h1>
          <p className="mt-1.5 text-sm text-slate-600">Actions your bots want to take. Nothing is sent until you approve it.</p>
        </div>
        <div role="group" aria-label="Filter" className="flex flex-wrap gap-1.5">
          {filters.map((f, i) => (
            <button
              key={f.label}
              type="button"
              aria-pressed={filter === i}
              onClick={() => setFilter(i)}
              className={`h-[34px] rounded-full border px-3 text-[13px] ${filter === i ? "border-brand bg-brand-soft font-semibold text-brand-dark" : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"}`}
            >
              {f.label}
              {i === 1 && waiting > 0 && ` · ${waiting}`}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-start gap-5">
        <section aria-label="Alerts" className="flex-[1_1_340px] overflow-hidden rounded-xl border border-slate-200 bg-white lg:max-w-[440px]">
          {visible.length === 0 ? (
            <EmptyState icon={<InboxIcon size={32} strokeWidth={1.6} />} title="All clear">
              Nothing here right now.
            </EmptyState>
          ) : (
            visible.map((i) => {
              const it = inboxItems[i];
              const p = statusPill[statusOf(i)];
              return (
                <button
                  key={i}
                  type="button"
                  aria-current={i === sel}
                  onClick={() => {
                    setSel(i);
                    setEditing(false);
                  }}
                  className={`flex w-full flex-col gap-1.5 border-b border-slate-100 px-4 py-3.5 text-left ${i === sel ? "bg-brand-soft" : "bg-white hover:bg-slate-50"}`}
                >
                  <span className="flex w-full items-center justify-between gap-2">
                    <Pill tone={p.tone}>{p.label}</Pill>
                    <span className="text-xs text-slate-500">{it.time}</span>
                  </span>
                  <span className="text-sm leading-snug font-semibold text-slate-900">{it.title}</span>
                  <span className="text-[13px] text-slate-600">
                    {it.from} · {it.urgency}
                  </span>
                </button>
              );
            })
          )}
        </section>

        <section aria-label="Details" className="flex min-w-0 flex-[999_1_460px] flex-col gap-[18px] rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-[19px] leading-snug font-semibold">{cur.title}</h2>
              <p className="mt-1 text-[13px] text-slate-500">
                From {cur.from} · Work Reminder v3 ·{" "}
                <Link href="/bots/work-reminder" className="text-brand hover:underline">
                  see run
                </Link>
              </p>
            </div>
            <Pill tone={statusPill[statusOf(sel)].tone}>{statusPill[statusOf(sel)].label}</Pill>
          </div>

          <div className="grid grid-cols-3 gap-3">
            {[
              ["Category", cur.category],
              ["Urgency", cur.urgency],
              ["Deadline", cur.deadline],
            ].map(([k, v]) => (
              <div key={k} className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <p className="text-xs text-slate-500">{k}</p>
                <p className="mt-0.5 text-sm font-semibold">{v}</p>
              </div>
            ))}
          </div>

          <div>
            <p className="mb-1 text-[13px] font-semibold text-slate-700">Summary</p>
            <p className="text-sm leading-relaxed text-slate-700">{cur.summary}</p>
          </div>

          {needsApproval && (
            <div className="overflow-hidden rounded-xl border border-orange-300">
              <div className="flex flex-wrap items-center justify-between gap-2 bg-orange-50 px-4 py-3 text-orange-800">
                <span className="text-sm font-semibold">Approval needed · Send email</span>
                <span className="text-xs">Expires in 23 h · then cancelled</span>
              </div>
              <div className="flex flex-col gap-2.5 p-4 text-sm">
                <p>
                  <span className="inline-block w-16 text-slate-500">To</span>
                  {cur.to}
                </p>
                <p>
                  <span className="inline-block w-16 text-slate-500">Subject</span>
                  {cur.subject}
                </p>
                {editing ? (
                  <>
                    <label htmlFor="ap-body" className="text-[13px] text-slate-600">
                      Edit the reply, then approve
                    </label>
                    <textarea
                      id="ap-body"
                      rows={6}
                      value={edited[sel] ?? cur.body}
                      onChange={(e) => setEdited({ ...edited, [sel]: e.target.value })}
                      className="resize-y rounded-lg border border-brand px-3.5 py-3 leading-relaxed"
                    />
                  </>
                ) : (
                  <p className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-3 leading-relaxed whitespace-pre-line">{edited[sel] ?? cur.body}</p>
                )}
                <div className="flex flex-wrap gap-2.5 pt-1">
                  <button type="button" onClick={() => decide("approved")} className="h-[42px] rounded-lg bg-brand px-[18px] font-semibold text-white hover:bg-brand-dark">
                    {editing ? "Approve edited reply" : "Approve & send"}
                  </button>
                  {!editing && (
                    <button type="button" onClick={() => setEditing(true)} className="h-[42px] rounded-lg border border-slate-300 bg-white px-4 font-medium hover:bg-slate-50">
                      Edit &amp; approve
                    </button>
                  )}
                  <button type="button" onClick={() => decide("rejected")} className="h-[42px] rounded-lg border border-red-200 bg-white px-4 font-medium text-red-700 hover:bg-red-50">
                    Reject
                  </button>
                </div>
              </div>
            </div>
          )}

          {dec && (
            <div role="status" className={`rounded-[10px] px-4 py-3.5 text-sm font-semibold ${dec === "approved" ? "bg-green-100 text-green-800" : "bg-slate-100 text-slate-700"}`}>
              {dec === "approved" ? "Approved — the email was sent from your Gmail and logged." : "Rejected — nothing was sent. The action was cancelled and logged."}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3.5">
            <span className="text-sm text-slate-700">Was this alert useful?</span>
            <div role="group" aria-label="Rate this alert" className="flex flex-wrap gap-2">
              {["Helpful", "Noisy", "Inaccurate"].map((r) => (
                <button
                  key={r}
                  type="button"
                  aria-pressed={rated[sel] === r}
                  onClick={() => setRated({ ...rated, [sel]: r })}
                  className={`h-9 rounded-full border px-3.5 text-[13px] font-medium ${rated[sel] === r ? "border-brand bg-brand-soft text-brand-dark" : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"}`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
