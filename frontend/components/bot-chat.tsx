"use client";

import Link from "next/link";
import { useState } from "react";
import { BotPanel } from "@/components/bot-panel";
import { InboxIcon, PanelIcon, PlusIcon, SendIcon } from "@/components/icons";
import { Avatar, Pill } from "@/components/ui";
import { chatHistory, type Bot, type ChatMessage } from "@/lib/mock";

export function BotChat({ bot }: { bot: Bot }) {
  const [panelOpen, setPanelOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>(chatHistory);
  const [draft, setDraft] = useState("");

  const send = () => {
    const text = draft.trim();
    if (!text) return;
    // ponytail: no worker yet, so the bot never answers. Stream the reply over SSE once the API exists.
    setMessages([...messages, { kind: "user", text }]);
    setDraft("");
  };

  return (
    <div className="flex min-h-screen flex-wrap">
      <main className="flex min-w-0 flex-[999_1_440px] flex-col">
        <header className="flex h-[60px] flex-none items-center justify-between gap-3 border-b border-gray-100 px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <Avatar initials={bot.initials} size="sm" />
            <h1 className="text-[15px] font-semibold">{bot.name}</h1>
            {!panelOpen && <span className="rounded-full bg-gray-100 px-2.5 py-1 text-xs whitespace-nowrap text-gray-600">{bot.models}</span>}
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label="New thread"
              onClick={() => setMessages([])}
              className="flex size-9 items-center justify-center rounded-[10px] text-gray-700 hover:bg-gray-100"
            >
              <PlusIcon />
            </button>
            <button
              type="button"
              aria-label={panelOpen ? "Close bot panel" : "Open bot panel"}
              aria-expanded={panelOpen}
              onClick={() => setPanelOpen(!panelOpen)}
              className={`flex size-9 items-center justify-center rounded-[10px] ${panelOpen ? "bg-brand-soft text-brand-dark" : "text-gray-700 hover:bg-gray-100"}`}
            >
              <PanelIcon />
            </button>
          </div>
        </header>

        <div className="mx-auto flex w-full max-w-[760px] flex-1 flex-col gap-[22px] px-5 py-6">
          {messages.map((m, i) => (
            <Message key={i} m={m} bot={bot} />
          ))}
        </div>

        <div className="mx-auto w-full max-w-[760px] flex-none px-5 pt-3 pb-5">
          <form
            className="flex flex-col gap-2 rounded-2xl border border-gray-200 bg-white px-3 py-2.5"
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
          >
            <label htmlFor="composer" className="sr-only">
              Message {bot.name}
            </label>
            <textarea
              id="composer"
              rows={2}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  send();
                }
              }}
              placeholder={`Message ${bot.name}…`}
              className="resize-none text-[15px] leading-normal outline-none"
            />
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-gray-500">/run · /pause · /setup</span>
              <button type="submit" aria-label="Send" className="flex size-[34px] items-center justify-center rounded-[10px] bg-brand text-white hover:bg-brand-dark">
                <SendIcon size={16} />
              </button>
            </div>
          </form>
        </div>
      </main>
      {panelOpen && <BotPanel bot={bot} />}
    </div>
  );
}

function Message({ m, bot }: { m: ChatMessage; bot: Bot }) {
  const [rating, setRating] = useState<string | null>(null);

  if (m.kind === "note") return <p className="text-center text-xs text-gray-500">{m.text}</p>;
  if (m.kind === "user")
    return (
      <div className="flex justify-end">
        <div className="max-w-[460px] rounded-[16px_16px_4px_16px] bg-gray-100 px-3.5 py-2.5 text-[15px] leading-relaxed whitespace-pre-line">{m.text}</div>
      </div>
    );

  return (
    <div className="flex gap-3">
      <Avatar initials={bot.initials} size="sm" />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <p className="text-xs text-gray-500">
          {bot.name} · {m.time}
        </p>
        <div className="text-[15px] leading-relaxed">{m.body}</div>
        {m.tags && (
          <div className="flex flex-wrap items-center gap-1.5">
            {m.tags.map((t) => (
              <Pill key={t.label} tone={t.tone}>
                {t.label}
              </Pill>
            ))}
            <a href="#" className="text-xs text-brand hover:underline">
              Open email
            </a>
          </div>
        )}
        {m.approval && (
          <Link
            href="/inbox"
            className="flex items-center gap-2.5 self-start rounded-xl border border-orange-200 bg-orange-50 px-3.5 py-3 text-sm text-orange-900 hover:bg-orange-100"
          >
            <InboxIcon className="text-orange-800" />
            <span>
              <strong className="font-semibold">Send email</strong> · {m.approval}
            </span>
            <span className="font-semibold text-orange-800">Review in Inbox</span>
          </Link>
        )}
        {m.rate && (
          <div role="group" aria-label="Rate this alert" className="flex gap-1">
            {["Helpful", "Noisy", "Inaccurate"].map((r) => (
              <button
                key={r}
                type="button"
                aria-pressed={rating === r}
                onClick={() => setRating(r)}
                className={`h-7 rounded-full border px-2.5 text-xs ${rating === r ? "border-brand bg-brand-soft text-brand-dark" : "border-gray-200 bg-white text-gray-700 hover:bg-gray-50"}`}
              >
                {r}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
