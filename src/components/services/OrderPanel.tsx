"use client";
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useState } from "react";
import { allServices, formatPrice } from "@/content/services";
import { isDemo, submitJson } from "@/lib/submit";
import { ease, easeOut } from "@/lib/motion";

type Item = (typeof allServices)[number];

export function OrderPanel({
  open, onClose, items, total, onRemove, onDone,
}: {
  open: boolean; onClose: () => void; items: Item[]; total: number;
  onRemove: (id: string) => void; onDone: () => void;
}) {
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [err, setErr] = useState("");
  const [ref, setRef] = useState("");

  // reset a finished order only when the panel is reopened
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    if (open) setState((s) => (s === "sent" ? "idle" : s));
  }, [open]);

  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open, onClose]);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setState("sending");
    const res = await submitJson("/api/order", {
      name: f.get("name"), email: f.get("email"), company: f.get("company"),
      deadline: f.get("deadline"), budgetNote: f.get("budgetNote"), message: f.get("message"),
      website: f.get("website"), serviceIds: items.map((i) => i.id),
    });
    if (res.ok) { setRef(res.ref ?? ""); setState("sent"); onDone(); }
    else { setErr(res.error ?? "Something went wrong."); setState("error"); }
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[60]" initial="c" animate="o" exit="c">
          <motion.button
            aria-label="Close order"
            className="absolute inset-0 bg-black/60 cursor-default"
            variants={{ c: { opacity: 0 }, o: { opacity: 1 } }}
            transition={{ duration: 0.5 }}
            onClick={onClose}
          />
          <motion.aside
            role="dialog" aria-modal="true" aria-label="Order"
            className="absolute right-0 top-0 h-full w-full md:w-[min(720px,60vw)] bg-[var(--bg-2)] overflow-y-auto"
            variants={{ c: { x: "100%" }, o: { x: "0%" } }}
            transition={{ duration: 0.8, ease }}
            data-lenis-prevent
          >
            <div className="p-[var(--pad)] pt-8">
              <div className="flex justify-between items-center mb-12">
                <p className="label">Order a service</p>
                <button className="btn !h-11 !px-5 !text-[14px]" onClick={onClose}>Close</button>
              </div>

              {state === "sent" ? (
                <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease: easeOut }}>
                  <h2 className="h2 mb-6">Thank you.</h2>
                  <p className="lead text-[var(--muted)] mb-4">Your order {ref && <strong className="text-[var(--ink)]">{ref}</strong>} is in. I&apos;ll reply within 48 hours.</p>
                  {isDemo && <p className="label">Demo site: nothing was actually sent.</p>}
                </motion.div>
              ) : (
                <>
                  <h2 className="h2 mb-10">Your order</h2>
                  <ul className="mb-4">
                    {items.map((s) => (
                      <li key={s.id} className="rule py-4 flex items-center justify-between gap-4">
                        <div>
                          <p className="font-medium">{s.name}</p>
                          <p className="label">{s.categoryTitle}</p>
                        </div>
                        <div className="flex items-center gap-4">
                          <span className="tabular-nums whitespace-nowrap">{formatPrice(s.price)}</span>
                          <button className="label hover:text-[var(--ink)] h-11" onClick={() => onRemove(s.id)} aria-label={`Remove ${s.name}`}>Remove</button>
                        </div>
                      </li>
                    ))}
                  </ul>
                  <div className="rule pt-4 flex justify-between items-baseline mb-14">
                    <span className="label">Total (fixed price)</span>
                    <span className="h3 tabular-nums">{formatPrice(total)}</span>
                  </div>

                  {items.length === 0 ? (
                    <p className="text-[var(--muted)]">Your order is empty. Add a service to continue.</p>
                  ) : (
                    <form onSubmit={submit} className="grid gap-6 md:grid-cols-2">
                      <label className="grid gap-1"><span className="label">Name *</span><input required minLength={2} name="name" className="field" autoComplete="name" /></label>
                      <label className="grid gap-1"><span className="label">Email *</span><input required type="email" name="email" className="field" autoComplete="email" /></label>
                      <label className="grid gap-1"><span className="label">Company</span><input name="company" className="field" autoComplete="organization" /></label>
                      <label className="grid gap-1"><span className="label">Deadline</span><input name="deadline" className="field" placeholder="e.g. End of March" /></label>
                      <label className="grid gap-1 md:col-span-2"><span className="label">Anything about budget or scope</span><input name="budgetNote" className="field" /></label>
                      <label className="grid gap-1 md:col-span-2"><span className="label">Project details *</span><textarea required minLength={10} name="message" className="field" /></label>
                      <input name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
                      <div className="md:col-span-2 flex flex-wrap items-center gap-6 mt-4">
                        <button className="btn btn-solid" disabled={state === "sending"}>
                          {state === "sending" ? "Sending…" : `Send order · ${formatPrice(total)}`}
                        </button>
                        {state === "error" && <p className="text-[#ff6b3d]">{err}</p>}
                      </div>
                    </form>
                  )}
                </>
              )}
            </div>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
