"use client";
/* eslint-disable @next/next/no-img-element -- thumbnails of the owner's own files */
import { useEffect, useState } from "react";
import { pickerMedia } from "@/lib/admin/media-actions";
import { Button, Input, useT, type Uploaded } from "@/components/admin/ui";

type Pick = { id: number; key: string; url: string; width: number | null; height: number | null; name: string; altEn: string };

/** "Choose from the library": reuse an image already uploaded instead of sending it again. */
export function MediaPickerButton({ onPick, disabled }: { onPick: (img: Uploaded) => void; disabled?: boolean }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [list, setList] = useState<Pick[] | null>(null);
  useEffect(() => {
    if (!open) return;
    let live = true;
    const h = window.setTimeout(async () => {
      const r = await pickerMedia({ q });
      if (live) setList(r.ok ? (r.data ?? []) : []);
    }, q ? 250 : 0);
    return () => { live = false; window.clearTimeout(h); };
  }, [open, q]);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open]);
  return (
    <>
      <Button type="button" variant="ghost" disabled={disabled} onClick={() => { setList(null); setOpen(true); }} data-testid="media-pick">{t("Choose from the library")}</Button>
      {open && (
        <div className="fixed inset-0 z-[150] bg-black/50 grid place-items-center p-3 sm:p-6" onClick={() => setOpen(false)}>
          <div role="dialog" aria-modal="true" aria-label={t("Choose from the library")} data-testid="media-picker" onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[820px] max-h-[88vh] flex flex-col rounded-2xl border border-[var(--line)] bg-[var(--bg-2)] shadow-[var(--shadow-lg)]">
            <div className="flex items-center gap-3 p-4 border-b border-[var(--line)]">
              <Input type="search" autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Search the library…")} aria-label={t("Search")} />
              <button type="button" onClick={() => setOpen(false)} aria-label={t("Close")} className="px-2 text-[22px] leading-none text-[var(--muted)]">×</button>
            </div>
            <div className="overflow-y-auto p-4">
              {list === null ? <p className="text-[var(--muted)]">{t("Loading…")}</p> : list.length === 0 ? <p className="text-[var(--muted)]">{t("No image in the library yet.")}</p> : (
                <ul className="grid gap-3 grid-cols-2 sm:grid-cols-3 md:grid-cols-4">
                  {list.map((m) => (
                    <li key={m.id}>
                      <button type="button" data-pick={m.key} className="w-full rounded-xl border border-[var(--line)] overflow-hidden hover:border-[var(--accent)] text-left"
                        onClick={() => { onPick({ url: m.url, key: m.key, width: m.width ?? 0, height: m.height ?? 0 }); setOpen(false); }}>
                        <div className="aspect-[4/3] grid place-items-center p-2" style={{ backgroundImage: "conic-gradient(#0000 25%, #8881 0 50%, #0000 0 75%, #8881 0)", backgroundSize: "16px 16px" }}>
                          <img src={m.url} alt={m.altEn} loading="lazy" className="max-h-full max-w-full object-contain" />
                        </div>
                        <p className="truncate text-[12px] p-2 border-t border-[var(--line)]">{m.name || m.key.split("/").pop()}</p>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
