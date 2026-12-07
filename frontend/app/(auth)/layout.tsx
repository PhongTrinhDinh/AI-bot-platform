import { BotIcon, CheckIcon } from "@/components/icons";

const points = [
  "Read-only by default — write actions wait for you",
  "Use your own model key, or our private local model",
  "Your data stays in your workspace",
];

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-wrap bg-slate-50">
      <section className="flex flex-[1_1_520px] flex-col justify-between gap-12 bg-slate-900 px-8 py-14 text-slate-200 sm:px-16">
        <div className="flex items-center gap-3">
          <span className="flex size-9 items-center justify-center rounded-[10px] bg-brand text-white">
            <BotIcon size={20} />
          </span>
          <span className="font-display text-xl font-semibold text-white">Bot Platform</span>
        </div>
        <div className="flex max-w-[520px] flex-col gap-7">
          <p className="font-display text-4xl leading-tight font-semibold text-white sm:text-[44px]">
            Build your own AI bots. Stay in control of every action.
          </p>
          <p className="text-[17px] leading-relaxed text-slate-300">
            Create multi-agent bots that read your work tools, sort what matters and remind you. Nothing is sent without your approval.
          </p>
          <ul className="flex flex-col gap-4 text-[15px]">
            {points.map((p) => (
              <li key={p} className="flex items-start gap-3">
                <CheckIcon size={20} className="flex-none text-[#7da2ff]" />
                {p}
              </li>
            ))}
          </ul>
        </div>
        <p className="text-[13px] text-slate-400">Work Reminder template included: Triage → Action → Notifier</p>
      </section>
      <main className="flex min-w-0 flex-[999_1_560px] items-center justify-center px-6 py-12">{children}</main>
    </div>
  );
}
