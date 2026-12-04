"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { primaryBtn, TextField } from "@/components/ui";

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  return (
    <form
      noValidate
      className="flex w-full max-w-[400px] flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        // ponytail: no backend yet; any non-empty username and password logs in. Call Better Auth sign-in here.
        if (!username || !password) return setError("Enter your username and password.");
        router.push("/bots/work-reminder");
      }}
    >
      <div className="flex flex-col gap-2">
        <h1 className="font-display text-3xl font-semibold">Welcome back</h1>
        <p className="text-[15px] text-slate-600">Log in to see what your bots found.</p>
      </div>

      {error && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-800">
          {error}
        </div>
      )}

      <TextField id="li-username" label="Username" autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} />
      <TextField
        id="li-password"
        label="Password"
        type="password"
        autoComplete="current-password"
        placeholder="Your password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
      />

      <label className="flex items-center gap-2.5 text-sm text-slate-600">
        <input type="checkbox" defaultChecked className="size-[18px] accent-brand" />
        Keep me logged in for 7 days
      </label>

      <button type="submit" className={primaryBtn}>
        Log in
      </button>
      <p className="text-[13px] leading-normal text-slate-500">Forgot your password? Ask the platform admin to reset it.</p>
      <p className="text-center text-sm text-slate-600">
        New here?{" "}
        <Link href="/signup" className="text-brand hover:underline">
          Create an account
        </Link>
      </p>
    </form>
  );
}
