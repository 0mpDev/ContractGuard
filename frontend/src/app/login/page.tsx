"use client";

import api, { errorMessage } from "@/lib/api";
import { homePathFor, saveSession, useSession, type Session } from "@/lib/auth";
import { LockKeyhole, Mail, UserRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

type Mode = "login" | "register";

export default function LoginPage() {
  const router = useRouter();
  const session = useSession();
  const [mode, setMode] = useState<Mode>("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Already signed in? Skip the form.
  useEffect(() => {
    if (session) router.replace(homePathFor(session.user.role));
  }, [session, router]);

  const switchMode = (next: Mode) => {
    setMode(next);
    setError("");
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");

    if (mode === "register" && password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }

    try {
      setSubmitting(true);

      const response =
        mode === "login"
          ? await api.post<{ access_token: string; user: Session["user"] }>("/auth/login", { email, password })
          : await api.post<{ access_token: string; user: Session["user"] }>("/auth/register", { name, email, password });

      saveSession({ token: response.data.access_token, user: response.data.user });
      router.replace(homePathFor(response.data.user.role));
    } catch (err: unknown) {
      setError(errorMessage(err, mode === "login" ? "Sign in failed." : "Could not create the account."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="grid min-h-screen bg-[var(--background)] text-slate-950 lg:grid-cols-[1fr_520px]">
      <section className="hidden border-r border-blue-100 bg-[var(--ink-blue)] px-12 py-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div>
          <div className="flex items-center gap-3">
            <img
  src="\carrier_logo.jpeg"
  alt="Carrier"
  className="h-14 w-18 rounded-lg object-contain bg-white p-1"
/>
<div>
  <p className="text-3xl font-black">Contract Guard</p>
  <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-100">Contract Risk Intelligence</p>
</div>
          </div>
<h1 className="mt-20 max-w-2xl text-5xl font-black leading-tight">
  AI-powered contract intelligence<br />
   Analyze risk, review clauses, and make faster decisions.
</h1>
         
        </div>

        <div className="grid grid-cols-3 gap-4">
         {[
  { label: "AI Clause Analysis", detail: "Instant risk detection" },
  { label: "Risk Scoring", detail: "0–100 risk intelligence" },
  { label: "Manager Approval", detail: "Full governance chain" },
].map((item) => (
  <div className="rounded-lg border border-white/20 bg-white/10 p-4" key={item.label}>
    <p className="text-sm font-black">{item.label}</p>
    <p className="mt-1 text-xs text-blue-200">{item.detail}</p>
  </div>
))}
        </div>
      </section>

      <section className="flex items-center justify-center px-5 py-10">
        <form
          className="w-full max-w-md rounded-lg border border-blue-100 bg-white p-6 shadow-sm sm:p-8"
          noValidate
          onSubmit={submit}
        >
          <p className="text-xs font-black uppercase tracking-[0.16em] text-[var(--carrier-blue)]">
            {mode === "login" ? "Secure sign in" : "New analyst account"}
          </p>
          <h2 className="mt-2 text-3xl font-black text-[var(--ink-blue)]">
            {mode === "login" ? "Welcome back" : "Create your account"}
          </h2>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            {mode === "login"
              ? "Sign in with your ContractGuard account. Your role decides which workspace opens."
              : "New accounts are created as Analysts. Manager accounts are set up by an administrator."}
          </p>

          <div className="mt-7 space-y-4">
            {mode === "register" ? (
              <label className="block">
                <span className="text-xs font-black uppercase tracking-[0.14em] text-slate-500">Full name</span>
                <span className="mt-2 flex h-12 items-center gap-3 rounded-lg border border-blue-100 px-3">
                  <UserRound size={18} className="text-[var(--carrier-blue)]" />
                  <input
                    autoComplete="name"
                    className="min-w-0 flex-1 outline-none"
                    maxLength={80}
                    onChange={(event) => setName(event.target.value)}
                    required
                    type="text"
                    value={name}
                  />
                </span>
              </label>
            ) : null}

            <label className="block">
              <span className="text-xs font-black uppercase tracking-[0.14em] text-slate-500">Email</span>
              <span className="mt-2 flex h-12 items-center gap-3 rounded-lg border border-blue-100 px-3">
                <Mail size={18} className="text-[var(--carrier-blue)]" />
                <input
                  autoComplete="email"
                  className="min-w-0 flex-1 outline-none"
                  onChange={(event) => setEmail(event.target.value)}
                  required
                  type="email"
                  value={email}
                />
              </span>
            </label>

            <label className="block">
              <span className="text-xs font-black uppercase tracking-[0.14em] text-slate-500">Password</span>
              <span className="mt-2 flex h-12 items-center gap-3 rounded-lg border border-blue-100 px-3">
                <LockKeyhole size={18} className="text-[var(--carrier-blue)]" />
                <input
                  autoComplete={mode === "login" ? "current-password" : "new-password"}
                  className="min-w-0 flex-1 outline-none"
                  maxLength={72}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                  type="password"
                  value={password}
                />
              </span>
              {mode === "register" ? (
                <span className="mt-1 block text-xs text-slate-500">At least 8 characters.</span>
              ) : null}
            </label>

            {error ? (
              <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-700" role="alert">
                {error}
              </p>
            ) : null}

            <button
              className="h-12 w-full rounded-lg bg-[var(--carrier-blue)] font-black text-white transition hover:bg-[var(--ink-blue)] disabled:cursor-not-allowed disabled:opacity-60"
              disabled={submitting || !email || !password || (mode === "register" && !name.trim())}
              type="submit"
            >
              {submitting ? "Please wait..." : mode === "login" ? "Sign in" : "Create account"}
            </button>

            <p className="text-center text-sm text-slate-600">
              {mode === "login" ? "New here?" : "Already have an account?"}{" "}
              <button
                className="font-black text-[var(--carrier-blue)] hover:underline"
                onClick={() => switchMode(mode === "login" ? "register" : "login")}
                type="button"
              >
                {mode === "login" ? "Create an account" : "Sign in"}
              </button>
            </p>
          </div>
        </form>
      </section>
    </main>
  );
}
