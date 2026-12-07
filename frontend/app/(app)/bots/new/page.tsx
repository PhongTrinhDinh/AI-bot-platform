"use client";

import Link from "next/link";
import { useState } from "react";
import { CheckIcon, SendIcon } from "@/components/icons";
import { Avatar } from "@/components/ui";

// ponytail: scripted setup flow from the design; the steps don't call the backend yet.
export default function NewBotPage() {
  const [tg, setTg] = useState<"ask" | "done" | "skip">("ask");

  return (
    <main className="flex min-h-screen flex-col">
      <header className="flex h-[60px] flex-none items-center gap-2.5 border-b border-gray-100 px-5">
        <Avatar initials="NB" size="sm" muted />
        <h1 className="text-[15px] font-semibold">New bot</h1>
        <span className="rounded-full bg-gray-100 px-2.5 py-1 text-xs text-gray-600">Setting up</span>
      </header>

      <div className="mx-auto flex w-full max-w-[760px] flex-1 flex-col gap-5 px-5 py-6">
        <Say>
          <p>Hi! Let&apos;s set up a bot. What should it do? Pick a template to start.</p>
          <div className="flex flex-wrap gap-2">
            <span className="flex h-[34px] items-center rounded-full border border-brand bg-brand-soft px-3.5 text-sm font-semibold text-brand-dark">
              Work Reminder
            </span>
            <span className="flex h-[34px] items-center rounded-full border border-dashed border-gray-300 px-3.5 text-sm text-gray-500">Weekly Report · later</span>
            <span className="flex h-[34px] items-center rounded-full border border-dashed border-gray-300 px-3.5 text-sm text-gray-500">From scratch · later</span>
          </div>
        </Say>
        <div className="flex justify-end">
          <div className="rounded-[16px_16px_4px_16px] bg-gray-100 px-3.5 py-2.5 text-[15px]">Work Reminder</div>
        </div>

        <Say>
          <p>
            Good choice. Work Reminder reads new Gmail, finds what needs action, drafts replies for your approval and alerts you. First I need an AI model.
            Add your key in the secure box — never type keys into chat.
          </p>
          <Done title="Model key saved" detail="OpenAI ••••3f9a · encrypted" note="Secure card" />
        </Say>

        <Say>
          <p>Now connect Gmail so I can read new emails. I only ask to read — sending can be turned on later and always needs your approval.</p>
          <Done title="Gmail connected" detail="vietanh.cap@gmail.com · read only" note="Signed in with Google" />
        </Say>

        <Say>
          <p>Do you want alerts on Telegram too? Optional — you&apos;ll always see them here.</p>
          {tg === "ask" && (
            <div className="flex flex-col gap-3 rounded-xl border border-indigo-200 bg-white p-4">
              <p className="text-sm font-semibold">Connect Telegram</p>
              <p className="text-sm text-gray-700">
                Open{" "}
                <a href="#" className="text-brand hover:underline">
                  t.me/[your_bot_name]?start=K7Q2-9XLM
                </a>{" "}
                and press <strong>Start</strong>. The link works once, for 10 minutes.
              </p>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => setTg("done")} className="h-9 rounded-[10px] bg-brand px-3.5 text-sm font-semibold text-white hover:bg-brand-dark">
                  I pressed Start
                </button>
                <button type="button" onClick={() => setTg("skip")} className="h-9 rounded-[10px] border border-gray-300 bg-white px-3.5 text-sm hover:bg-gray-50">
                  Skip
                </button>
              </div>
            </div>
          )}
          {tg === "done" && <Done title="Telegram connected" detail="@vietanh" />}
          {tg === "skip" && (
            <div className="rounded-xl border border-gray-200 bg-[#fbfbfc] px-4 py-3.5 text-sm text-gray-600">Skipped — you can connect Telegram later in Settings.</div>
          )}
        </Say>

        {tg !== "ask" && (
          <Say>
            <p>I tested myself on your last 10 emails. Nothing was sent. Here&apos;s what I would do:</p>
            <div className="overflow-hidden rounded-xl border border-gray-200 text-sm">
              {[
                ["Q4 report draft?", "Draft reply · ask you", "text-orange-800"],
                ["Timesheet due Friday", "Deadline alert", "text-blue-800"],
                ["Server maintenance", "FYI alert", "text-gray-600"],
                ["6 newsletters and receipts", "Ignore", "text-gray-500"],
              ].map(([what, action, color], i) => (
                <div key={what} className={`flex justify-between gap-2 px-3.5 py-2.5 ${i ? "border-t border-gray-100" : ""}`}>
                  <span>{what}</span>
                  <span className={color}>{action}</span>
                </div>
              ))}
            </div>
            <p className="text-[13px] text-gray-600">
              Cost of this test: $0.004 · I&apos;ll check Gmail every 15 minutes. Change anything by telling me, or in the bot panel.
            </p>
            <Link
              href="/bots/work-reminder"
              className="flex h-10 items-center self-start rounded-[10px] bg-brand px-[18px] text-sm font-semibold text-white hover:bg-brand-dark"
            >
              Activate Work Reminder
            </Link>
          </Say>
        )}
      </div>

      <form className="mx-auto w-full max-w-[760px] flex-none px-5 pt-3 pb-5" onSubmit={(e) => e.preventDefault()}>
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-gray-200 px-3.5 py-3">
          <label htmlFor="nb-msg" className="sr-only">
            Message the setup assistant
          </label>
          <input id="nb-msg" placeholder="Ask anything, e.g. “ignore newsletters”…" className="min-w-0 flex-1 text-[15px] outline-none" />
          <button type="submit" aria-label="Send" className="flex size-[34px] items-center justify-center rounded-[10px] bg-brand text-white hover:bg-brand-dark">
            <SendIcon size={16} />
          </button>
        </div>
      </form>
    </main>
  );
}

function Say({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex gap-3">
      <Avatar initials="NB" size="sm" muted />
      <div className="flex min-w-0 flex-1 flex-col gap-2.5 text-[15px] leading-relaxed">{children}</div>
    </div>
  );
}

function Done({ title, detail, note }: { title: string; detail: string; note?: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-gray-200 bg-[#fbfbfc] px-4 py-3.5">
      <span className="flex items-center gap-2.5 text-sm">
        <CheckIcon className="text-green-800" strokeWidth={2.5} />
        <span>
          <strong className="font-semibold">{title}</strong> · {detail}
        </span>
      </span>
      {note && <span className="text-xs text-gray-500">{note}</span>}
    </div>
  );
}
