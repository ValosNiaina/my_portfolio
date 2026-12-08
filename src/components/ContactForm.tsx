"use client";
import { useState } from "react";
import { isDemo, submitJson } from "@/lib/submit";

export function ContactForm() {
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [err, setErr] = useState("");
  if (state === "sent")
    return (
      <div>
        <p className="h2 mb-4">Thanks!</p>
        <p className="lead text-[var(--muted)]">I&apos;ll get back to you soon.</p>
        {isDemo && <p className="label mt-4">Demo site: nothing was actually sent.</p>}
      </div>
    );
  return (
    <form
      className="grid gap-8"
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        setState("sending");
        const r = await submitJson("/api/contact", Object.fromEntries(f));
        if (r.ok) setState("sent");
        else { setErr(r.error ?? "Something went wrong."); setState("error"); }
      }}
    >
      <label className="grid gap-1"><span className="label">01 · What&apos;s your name? *</span><input required minLength={2} name="name" className="field" autoComplete="name" /></label>
      <label className="grid gap-1"><span className="label">02 · Your email *</span><input required type="email" name="email" className="field" autoComplete="email" /></label>
      <label className="grid gap-1"><span className="label">03 · Your message *</span><textarea required minLength={10} name="message" className="field" /></label>
      <input name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
      <div className="flex items-center gap-6">
        <button className="btn btn-solid" disabled={state === "sending"}>{state === "sending" ? "Sending…" : "Send message →"}</button>
        {state === "error" && <p className="text-[#ff6b3d]">{err}</p>}
      </div>
    </form>
  );
}
