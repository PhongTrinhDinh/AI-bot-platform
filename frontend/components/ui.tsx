import type { ReactNode } from "react";

export type Tone = "info" | "warn" | "ok" | "bad" | "muted";

const toneClass: Record<Tone, string> = {
  info: "text-blue-800 bg-indigo-50",
  warn: "text-orange-800 bg-orange-100",
  ok: "text-green-800 bg-green-100",
  bad: "text-red-700 bg-red-100",
  muted: "text-slate-600 bg-slate-100",
};

export const toneText: Record<Tone, string> = {
  info: "text-blue-800",
  warn: "text-orange-800",
  ok: "text-green-800",
  bad: "text-red-700",
  muted: "text-gray-600",
};

export function Pill({ tone = "muted", children }: { tone?: Tone; children: ReactNode }) {
  return <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold ${toneClass[tone]}`}>{children}</span>;
}

export function Avatar({ initials, size = "md", muted }: { initials: string; size?: "sm" | "md"; muted?: boolean }) {
  const s = size === "sm" ? "size-[30px] rounded-[9px] text-[11px]" : "size-9 rounded-[10px] text-[13px]";
  return (
    <span className={`${s} flex flex-none items-center justify-center font-semibold ${muted ? "bg-gray-200 text-gray-700" : "bg-bot text-blue-900"}`}>
      {initials}
    </span>
  );
}

export function Card({ className = "", children }: { className?: string; children: ReactNode }) {
  return <section className={`flex flex-col gap-2.5 rounded-xl border border-gray-200 bg-white px-4 py-3.5 ${className}`}>{children}</section>;
}

export function EmptyState({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2.5 rounded-xl border border-dashed border-slate-300 bg-white p-7 text-center">
      <span className="text-slate-400">{icon}</span>
      <p className="text-base font-semibold">{title}</p>
      <p className="text-sm text-slate-600">{children}</p>
    </div>
  );
}

export function TextField({
  id,
  label,
  hint,
  error,
  children,
  ...input
}: React.InputHTMLAttributes<HTMLInputElement> & { id: string; label: string; hint?: string; error?: string; children?: ReactNode }) {
  const msg = error ?? hint;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <input
        id={id}
        {...input}
        aria-invalid={error ? true : undefined}
        aria-describedby={msg ? `${id}-msg` : undefined}
        className={`${inputClass} ${error ? "border-red-400" : ""}`}
      />
      {children}
      {msg && (
        <span id={`${id}-msg`} className={`text-xs ${error ? "text-red-700" : "text-slate-500"}`}>
          {msg}
        </span>
      )}
    </div>
  );
}

export const inputClass = "h-11 rounded-lg border border-slate-300 bg-white px-3.5 text-[15px]";
export const primaryBtn =
  "inline-flex h-12 items-center justify-center rounded-lg bg-brand px-4 text-[15px] font-semibold text-white hover:bg-brand-dark disabled:opacity-50";
export const secondaryBtn =
  "inline-flex h-9 items-center justify-center rounded-[10px] border border-gray-300 bg-white px-3.5 text-[13px] hover:bg-gray-50";
