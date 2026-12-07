"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { primaryBtn, TextField } from "@/components/ui";
import { checkSignup, passwordStrength } from "@/lib/validate";

export default function SignupPage() {
  const router = useRouter();
  const [form, setForm] = useState({ username: "", password: "", confirm: "", terms: false });
  const [touched, setTouched] = useState(false);
  const errors = touched ? checkSignup(form) : {};
  const strength = passwordStrength(form.password);

  return (
    <form
      noValidate
      className="flex w-full max-w-[420px] flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        setTouched(true);
        // ponytail: no backend yet, so a valid form just moves on. Call Better Auth sign-up here.
        if (Object.keys(checkSignup(form)).length === 0) router.push("/bots/new");
      }}
    >
      <div className="flex flex-col gap-2">
        <h1 className="font-display text-3xl font-semibold">Create your account</h1>
        <p className="text-[15px] text-slate-600">You get a personal workspace. You can invite a team later.</p>
      </div>

      <TextField
        id="su-username"
        label="Username"
        autoComplete="username"
        placeholder="vietanh"
        hint="3–30 characters: letters, numbers and _"
        error={errors.username}
        value={form.username}
        onChange={(e) => setForm({ ...form, username: e.target.value })}
      />

      <TextField
        id="su-password"
        label="Password"
        type="password"
        autoComplete="new-password"
        placeholder="At least 8 characters"
        error={errors.password}
        value={form.password}
        onChange={(e) => setForm({ ...form, password: e.target.value })}
      >
        {form.password && (
          <div className="flex items-center gap-1.5">
            {[1, 2, 3].map((n) => (
              <div key={n} className={`h-1 flex-1 rounded-sm ${n <= strength.level ? "bg-brand" : "bg-slate-200"}`} />
            ))}
            <span className="ml-1.5 text-xs text-slate-600">{strength.label}</span>
          </div>
        )}
      </TextField>

      <TextField
        id="su-confirm"
        label="Confirm password"
        type="password"
        autoComplete="new-password"
        placeholder="Type it again"
        error={errors.confirm}
        value={form.confirm}
        onChange={(e) => setForm({ ...form, confirm: e.target.value })}
      />

      <p className="rounded-lg bg-slate-100 px-3.5 py-3 text-[13px] leading-normal text-slate-600">
        No email needed. There is no automatic password reset yet, so keep your password safe.
      </p>

      <div className="flex flex-col gap-1">
        <label className="flex items-start gap-2.5 text-[13px] leading-normal text-slate-600">
          <input
            type="checkbox"
            className="mt-px size-[18px] flex-none accent-brand"
            checked={form.terms}
            onChange={(e) => setForm({ ...form, terms: e.target.checked })}
          />
          <span>
            I agree to the{" "}
            <a href="#" className="text-brand hover:underline">
              Terms
            </a>{" "}
            and the{" "}
            <a href="#" className="text-brand hover:underline">
              Privacy notice
            </a>
            , including how my data is processed.
          </span>
        </label>
        {errors.terms && <p className="text-[13px] text-red-700">{errors.terms}</p>}
      </div>

      <button type="submit" className={primaryBtn}>
        Create account
      </button>
      <p className="text-center text-sm text-slate-600">
        Already have an account?{" "}
        <Link href="/login" className="text-brand hover:underline">
          Log in
        </Link>
      </p>
    </form>
  );
}
