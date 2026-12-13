"use client";
import Link from "next/link";
import { useState } from "react";
import { deleteProject, deleteSampleProjects, moveProject, setProjectStatus } from "@/lib/admin/project-actions";
import { Badge, Button, useAction, useConfirm, useT } from "@/components/admin/ui";

type Item = { id: number; title: string; slug: string; status: "draft" | "published"; date: string; category: string; cover: string | null; images: number; sample: boolean; isCase: boolean; results: number };

export function ProjectsTable({ items, canReorder = true }: { items: Item[]; canReorder?: boolean }) {
  const { run, pending } = useAction();
  const confirm = useConfirm();
  const t = useT();
  const [order, setOrder] = useState(items);
  // keep local order in sync when the server list changes (adds/deletes)
  const [sig, setSig] = useState(items.map((i) => `${i.id}:${i.status}`).join());
  const nsig = items.map((i) => `${i.id}:${i.status}`).join();
  if (nsig !== sig) { setSig(nsig); setOrder(items); }

  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= order.length) return;
    const next = [...order];
    [next[i], next[j]] = [next[j], next[i]];
    setOrder(next);
    run(() => moveProject({ ids: next.map((x) => x.id) }), "Order saved.");
  };

  return (
    <ul className="grid gap-3">
      {order.map((p, i) => (
        <li key={p.id} className="flex flex-wrap items-center gap-4 rounded-xl border border-[var(--line)] bg-[var(--bg-2)] p-3">
          <div className={`flex flex-col ${canReorder ? "" : "hidden"}`}>
            <button aria-label={t("Move up")} className="px-2 disabled:opacity-30" disabled={i === 0 || pending} onClick={() => move(i, -1)}>▲</button>
            <button aria-label={t("Move down")} className="px-2 disabled:opacity-30" disabled={i === order.length - 1 || pending} onClick={() => move(i, 1)}>▼</button>
          </div>
          <div className="h-16 w-24 shrink-0 rounded-md bg-[var(--line)] overflow-hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {p.cover && <img src={p.cover} alt="" className="h-full w-full object-cover" />}
          </div>
          <div className="flex-1 min-w-[180px]">
            <Link href={`/admin/projects/${p.id}`} className="font-medium hover:underline">{p.title}</Link>
            <p className="text-[13px] text-[var(--muted)]">{p.category} · {p.date || t("no date")} · {t(p.images === 1 ? "{n} image" : "{n} images", { n: p.images })}</p>
          </div>
          {p.isCase && <Badge tone="info">{p.results ? t("Case study · {n} results", { n: p.results }) : t("Case study")}</Badge>}
          {p.sample && <Badge tone="warn">Sample</Badge>}
          <Badge tone={p.status === "published" ? "ok" : "muted"}>{p.status === "published" ? "Published" : "Draft"}</Badge>
          <div className="flex flex-wrap gap-2">
            <Button variant="ghost" disabled={pending}
              onClick={() => run(() => setProjectStatus({ id: p.id, status: p.status === "published" ? "draft" : "published" }), p.status === "published" ? "Unpublished." : "Published.")}>
              {p.status === "published" ? t("Unpublish") : t("Publish")}
            </Button>
            <Link href={`/admin/projects/${p.id}`} className="inline-flex items-center h-10 px-4 rounded-lg border border-[var(--line)] hover:border-[var(--accent)] text-[14px]">{t("Edit")}</Link>
            <Button variant="danger" disabled={pending} onClick={async () => {
              if (await confirm(t("Delete “{title}” and its images permanently?", { title: p.title }))) run(() => deleteProject({ id: p.id }), "Project deleted.");
            }}>{t("Delete")}</Button>
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Banner shown while the example projects are still on the site. */
export function SampleNotice({ count }: { count: number }) {
  const { run, pending } = useAction();
  const confirm = useConfirm();
  const t = useT();
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[var(--line)] bg-[var(--bg-2)] p-4">
      <p className="text-[14px] max-w-[60ch]">
        {t(count === 1 ? "{n} example project is shown on the website so the Work page looks complete." : "{n} example projects are shown on the website so the Work page looks complete.", { n: count })}{" "}
        {t("Their brands and texts are fictional. Replace them with your real projects, then remove them.")}
      </p>
      <Button variant="danger" disabled={pending} onClick={async () => {
        if (await confirm(t("Delete the {n} example projects? Your own projects are not affected.", { n: count }))) run(() => deleteSampleProjects({}), "Example projects removed.");
      }}>{t("Delete all examples")}</Button>
    </div>
  );
}
