"use client";

import { useState } from "react";
import { Pill } from "@/components/ui";

const box = "flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gray-200 px-4 py-3.5";
const smallBtn = "h-8 rounded-lg border border-gray-300 bg-white px-3 text-[13px] hover:bg-gray-50";
const dangerBtn = "h-8 rounded-lg border border-red-200 bg-white px-3 text-[13px] text-red-700 hover:bg-red-50";
const field = "h-10 rounded-[10px] border border-gray-300 bg-white px-3";

const sections = [
  ["keys", "Model keys"],
  ["connections", "Connections"],
  ["account", "Account"],
  ["data", "Your data"],
];

// ponytail: every button here is visual only until the settings API exists.
export default function SettingsPage() {
  const [sendOn, setSendOn] = useState(false);

  return (
    <main className="px-6 py-8 sm:px-10">
      <div className="mx-auto flex max-w-[760px] flex-col gap-7">
        <div className="flex flex-col gap-3.5">
          <h1 className="text-2xl font-semibold">Settings</h1>
          <nav aria-label="Settings sections" className="flex flex-wrap gap-1.5">
            {sections.map(([id, label]) => (
              <a key={id} href={`#${id}`} className="flex h-8 items-center rounded-full bg-gray-100 px-3 text-[13px] hover:bg-gray-200">
                {label}
              </a>
            ))}
          </nav>
        </div>

        <section id="keys" className="flex flex-col gap-3">
          <h2 className="text-[17px] font-semibold">Model keys</h2>
          <div className={box}>
            <span className="text-sm">
              <strong className="font-semibold">My OpenAI key</strong> · OpenAI · <code className="font-mono">••••3f9a</code> · used by Work Reminder
            </span>
            <span className="flex items-center gap-2">
              <Pill tone="ok">Valid</Pill>
              <button type="button" className={smallBtn}>
                Replace
              </button>
            </span>
          </div>
          <form className="flex flex-col gap-3 rounded-xl border border-dashed border-gray-300 p-4" onSubmit={(e) => e.preventDefault()}>
            <p className="text-sm font-semibold">Add a key</p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="k-prov" className="text-[13px] font-medium">
                  Provider
                </label>
                <select id="k-prov" className={field}>
                  <option>Anthropic</option>
                  <option>OpenAI</option>
                  <option>Google</option>
                  <option>DeepSeek</option>
                  <option>OpenAI-compatible</option>
                </select>
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="k-label" className="text-[13px] font-medium">
                  Label
                </label>
                <input id="k-label" placeholder="e.g. Work key" className={field} />
              </div>
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="k-key" className="text-[13px] font-medium">
                API key
              </label>
              <div className="flex flex-wrap gap-2">
                <input id="k-key" type="password" autoComplete="off" placeholder="Paste key" className={`${field} flex-[1_1_260px]`} />
                <button type="submit" className="h-10 rounded-[10px] bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-dark">
                  Test and save
                </button>
              </div>
            </div>
            <p className="text-xs text-gray-600">Stored encrypted. After saving, only the last 4 characters are shown.</p>
          </form>
          <div className={`${box} text-gray-600`}>
            <span className="text-sm">
              <strong className="font-semibold text-gray-900">Platform local model</strong> · no key, data stays on our servers
            </span>
            <Pill>Coming in G2</Pill>
          </div>
        </section>

        <section id="connections" className="flex flex-col gap-3">
          <h2 className="text-[17px] font-semibold">Connections</h2>
          <div className="flex flex-col gap-3 rounded-xl border border-gray-200 px-4 py-3.5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-sm">
                <strong className="font-semibold">Gmail</strong> · vietanh.cap@gmail.com
              </span>
              <button type="button" className={dangerBtn}>
                Disconnect
              </button>
            </div>
            <label className="flex cursor-pointer items-center justify-between gap-4">
              <span>
                <span className="block text-sm font-medium">Allow sending email</span>
                <span className="mt-0.5 block text-xs text-gray-600">Every email still waits for your approval in Inbox.</span>
              </span>
              <input type="checkbox" role="switch" checked={sendOn} onChange={() => setSendOn(!sendOn)} className="peer sr-only" />
              <span
                aria-hidden="true"
                className={`relative h-6 w-11 flex-none rounded-full transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand ${sendOn ? "bg-brand" : "bg-gray-300"}`}
              >
                <span className={`absolute top-[3px] size-[18px] rounded-full bg-white transition-all ${sendOn ? "left-[23px]" : "left-[3px]"}`} />
              </span>
            </label>
          </div>
          <div className={box}>
            <span className="text-sm">
              <strong className="font-semibold">Telegram</strong> · @vietanh · alerts and approval cards
            </span>
            <button type="button" className={smallBtn}>
              Disconnect
            </button>
          </div>
          <div className={`${box} border-dashed border-gray-300 text-gray-600`}>
            <span className="text-sm">Zalo, Google Calendar, Slack</span>
            <Pill>Later</Pill>
          </div>
        </section>

        <section id="account" className="flex flex-col gap-3">
          <h2 className="text-[17px] font-semibold">Account</h2>
          <form className="flex flex-col gap-3 rounded-xl border border-gray-200 p-4" onSubmit={(e) => e.preventDefault()}>
            <p className="text-sm">
              <strong className="font-semibold">vietanh</strong> · Personal workspace · joined 1 Dec 2026
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {[
                ["a-cur", "Current password", "current-password"],
                ["a-new", "New password", "new-password"],
                ["a-conf", "Confirm", "new-password"],
              ].map(([id, label, ac]) => (
                <div key={id} className="flex flex-col gap-1.5">
                  <label htmlFor={id} className="text-[13px] font-medium">
                    {label}
                  </label>
                  <input id={id} type="password" autoComplete={ac} className={field} />
                </div>
              ))}
            </div>
            <button type="submit" className="h-[38px] self-end rounded-[10px] bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-dark">
              Update password
            </button>
          </form>
          <div className="overflow-hidden rounded-xl border border-gray-200 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <span>
                <strong className="font-semibold">This browser</strong> · Chrome on Windows · now
              </span>
              <span className="text-xs text-green-800">Current</span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 px-4 py-3">
              <span>Safari on iPhone · 2 days ago</span>
              <button type="button" className="h-[30px] rounded-lg border border-gray-300 bg-white px-2.5 text-xs hover:bg-gray-50">
                Log out
              </button>
            </div>
          </div>
        </section>

        <section id="data" className="flex flex-col gap-3">
          <h2 className="text-[17px] font-semibold">Your data</h2>
          <p className="text-sm leading-relaxed text-gray-600">
            Run history and alerts are kept 90 days. Emails stay in your Gmail; we keep short, masked summaries. Keys and tokens are encrypted.
          </p>
          <div className={box}>
            <span className="text-sm">
              <strong className="font-semibold">Export my data</strong> · bots, runs, alerts, ratings (JSON)
            </span>
            <button type="button" className={smallBtn}>
              Request export
            </button>
          </div>
          <div className={`${box} border-red-200`}>
            <span className="text-sm">
              <strong className="font-semibold text-red-800">Delete account</strong> · removes everything, can&apos;t be undone
            </span>
            <button type="button" className={dangerBtn}>
              Delete…
            </button>
          </div>
        </section>
      </div>
    </main>
  );
}
