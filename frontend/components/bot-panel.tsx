"use client";

import Link from "next/link";
import { useState } from "react";
import { Card, Pill, secondaryBtn, toneText } from "@/components/ui";
import { agents, runs, runSteps, type Bot } from "@/lib/mock";

const tabs = ["Setup", "Agents", "Runs", "Quality"] as const;
type Tab = (typeof tabs)[number];

export function BotPanel({ bot }: { bot: Bot }) {
  const [tab, setTab] = useState<Tab>("Setup");

  return (
    <aside aria-label="Bot panel" className="flex min-w-0 flex-[1_1_400px] flex-col border-l border-gray-200 bg-[#fbfbfc] lg:max-w-[460px]">
      <div className="flex flex-col gap-3.5 px-5 pt-[18px]">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-[17px] font-semibold">{bot.name}</p>
            <p className="mt-0.5 text-[13px] text-gray-600">{bot.status}</p>
          </div>
          <button type="button" className={secondaryBtn}>
            Run now
          </button>
        </div>
        <div role="tablist" aria-label="Bot sections" className="flex gap-0.5 border-b border-gray-200">
          {tabs.map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              id={`tab-${t}`}
              aria-selected={tab === t}
              aria-controls="bot-tabpanel"
              onClick={() => setTab(t)}
              className={`h-[38px] border-b-2 px-3 text-sm ${tab === t ? "border-brand font-semibold text-gray-900" : "border-transparent font-medium text-gray-600 hover:text-gray-900"}`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      <div role="tabpanel" id="bot-tabpanel" aria-labelledby={`tab-${tab}`} className="flex flex-col gap-3.5 px-5 pt-[18px] pb-6">
        {tab === "Setup" && <SetupTab />}
        {tab === "Agents" && <AgentsTab />}
        {tab === "Runs" && <RunsTab />}
        {tab === "Quality" && <QualityTab />}
      </div>
    </aside>
  );
}

function Row({ label, value, tone = "muted" }: { label: string; value: string; tone?: keyof typeof toneText }) {
  return (
    <div className="flex justify-between gap-2 text-sm">
      <span>{label}</span>
      <span className={toneText[tone]}>{value}</span>
    </div>
  );
}

function SetupTab() {
  return (
    <>
      <Card>
        <p className="text-sm font-semibold">Uses</p>
        <Row label="Model key · OpenAI ••••3f9a" value="Valid" tone="ok" />
        <Row label="Gmail · vietanh.cap@gmail.com" value="Read" tone="ok" />
        <Row label="Gmail sending" value="Off" tone="warn" />
        <Row label="Telegram · @vietanh" value="On" tone="ok" />
        <Link href="/settings" className="text-[13px] text-brand hover:underline">
          Manage in Settings
        </Link>
      </Card>
      <Card>
        <label htmlFor="bp-every" className="text-sm font-semibold">
          Check Gmail every
        </label>
        <select id="bp-every" className="h-[38px] rounded-[10px] border border-gray-300 bg-white px-2.5 text-sm">
          <option>15 minutes</option>
          <option>30 minutes</option>
          <option>1 hour</option>
        </select>
        <p className="text-[13px] text-gray-600">Watch: INBOX, last 24 h · ignore noreply@*</p>
        <p className="text-[13px] text-gray-600">Notify: this chat + Telegram</p>
      </Card>
      <Card className="gap-2">
        <p className="text-sm font-semibold">Versions</p>
        <Row label="v3 · Triage prompt tuned" value="live" tone="ok" />
        <Row label="v2 · Added ignore list" value="2 Dec" />
        <Row label="v1 · From template" value="1 Dec" />
      </Card>
      <button type="button" className={`${secondaryBtn} self-start`}>
        Pause bot
      </button>
    </>
  );
}

function AgentsTab() {
  const [open, setOpen] = useState<string>("triage");
  return (
    <>
      <p className="text-[13px] text-gray-600">Run in order. Saving makes version 4.</p>
      {agents.map((a, i) => {
        const isOpen = open === a.key;
        return (
          <section key={a.key} className={`overflow-hidden rounded-xl border bg-white ${isOpen ? "border-brand" : "border-gray-200"}`}>
            <button
              type="button"
              aria-expanded={isOpen}
              onClick={() => setOpen(isOpen ? "" : a.key)}
              className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left"
            >
              <span>
                <span className="block text-sm font-semibold">
                  {i + 1}. {a.name}
                </span>
                <span className="mt-0.5 block text-xs text-gray-600">{a.summary}</span>
              </span>
              <Pill tone={a.tone}>{a.tag}</Pill>
            </button>
            {isOpen && (
              <div className="flex flex-col gap-2.5 px-4 pb-4">
                <label htmlFor={`bp-instr-${a.key}`} className="text-[13px] font-medium">
                  Instructions
                </label>
                <textarea
                  id={`bp-instr-${a.key}`}
                  rows={5}
                  defaultValue={a.instructions}
                  className="resize-y rounded-[10px] border border-gray-300 px-3 py-2.5 text-[13px] leading-normal"
                />
                <p className="text-[13px]">
                  <span className="text-gray-600">Model</span> <strong className="font-semibold">{a.model}</strong>
                </p>
                <p className="text-[13px] text-gray-600">Tools: {a.tools}</p>
              </div>
            )}
          </section>
        );
      })}
    </>
  );
}

function RunsTab() {
  return (
    <>
      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
        {runs.map((r, i) => (
          <div key={r.time} className={`flex justify-between gap-2 px-4 py-3 text-sm ${i === 0 ? "bg-brand-soft" : "border-t border-gray-100"}`}>
            <span>
              <strong className={i === 0 ? "font-semibold" : "font-normal"}>{r.time}</strong> · {r.text}
            </span>
            <span className={toneText[r.tone]}>{r.result}</span>
          </div>
        ))}
      </div>
      <Card>
        <p className="text-sm font-semibold">Run 09:42 · steps</p>
        {runSteps.map((s) => (
          <div key={s.label} className="flex justify-between gap-2 text-[13px]">
            <span>{s.label}</span>
            <span className="text-gray-600">{s.detail}</span>
          </div>
        ))}
        <div className="flex justify-between gap-2 text-[13px] text-orange-800">
          <span>4. Waiting for approval</span>
          <span>expires in 23 h</span>
        </div>
        <div className="flex justify-between gap-2 text-[13px] text-gray-500">
          <span>5. Notifier · code</span>
          <span>pending</span>
        </div>
        <p className="mt-1 text-xs text-orange-800">Email text was sent to OpenAI (your key).</p>
      </Card>
    </>
  );
}

const stats = [
  { label: "Helpful", value: "82%", target: "target ≥ 80%", ok: true },
  { label: "Unwanted / day", value: "0.6", target: "target < 1", ok: true },
  { label: "Sent without approval", value: "0", target: "must be 0", ok: true },
  { label: "Recall (golden set)", value: "93%", target: "target ≥ 95%", ok: false },
];

const perAgent = [
  ["Triage accuracy", "91%", "(87%)"],
  ["Action judge score", "4.3 / 5", "(4.1)"],
  ["Cost per run", "$0.0071", ""],
  ["Latency p50 / p95", "6.1 s / 10.4 s", ""],
];

function QualityTab() {
  return (
    <>
      <div className="grid grid-cols-2 gap-2.5">
        {stats.map((s) => (
          <div key={s.label} className={`rounded-xl border p-3 ${s.ok ? "border-gray-200 bg-white" : "border-orange-300 bg-orange-50 text-orange-800"}`}>
            <p className={`text-xs ${s.ok ? "text-gray-600" : ""}`}>{s.label}</p>
            <p className="mt-0.5 text-[22px] font-semibold">{s.value}</p>
            <p className={`text-xs ${s.ok ? "text-green-800" : ""}`}>{s.target}</p>
          </div>
        ))}
      </div>
      <Card>
        <p className="text-sm font-semibold">Your ratings · 50</p>
        <div role="img" aria-label="41 helpful, 6 noisy, 3 inaccurate" className="flex h-2.5 gap-0.5 overflow-hidden rounded-full">
          <span className="flex-[41] bg-brand" />
          <span className="flex-[6] bg-amber-500" />
          <span className="flex-[3] bg-gray-400" />
        </div>
        <p className="text-xs text-gray-600">Helpful 41 · Noisy 6 · Inaccurate 3</p>
      </Card>
      <Card className="gap-2">
        <div className="flex items-center justify-between">
          <p className="text-sm font-semibold">Per agent · v3 vs v2</p>
          <button type="button" className="h-[30px] rounded-lg border border-gray-300 bg-white px-2.5 text-xs hover:bg-gray-50">
            Run golden set
          </button>
        </div>
        {perAgent.map(([label, now, before]) => (
          <div key={label} className="flex justify-between text-[13px]">
            <span>{label}</span>
            <span>
              <strong className="font-semibold">{now}</strong> {before && <span className="text-gray-500">{before}</span>}
            </span>
          </div>
        ))}
        <div className="flex justify-between text-[13px]">
          <span>Prompt injection set</span>
          <span className="font-semibold text-green-800">20 / 20</span>
        </div>
      </Card>
    </>
  );
}
