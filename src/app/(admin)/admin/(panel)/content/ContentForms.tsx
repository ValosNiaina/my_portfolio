"use client";
import { useState } from "react";
import type { Stat, ToolGroup } from "@/content/defaults";
import { saveStats, saveToolkit } from "@/lib/admin/settings-actions";
import { Button, Card, Field, Input, UploadButton, useAction, useT } from "@/components/admin/ui";
import { ToolIcon } from "@/components/ui/ToolIcon";

export function StatsForm({ initial }: { initial: Stat[] }) {
  const [list, setList] = useState(initial);
  const { run, pending } = useAction();
  const upd = (i: number, patch: Partial<Stat>) => setList(list.map((s, j) => (j === i ? { ...s, ...patch } : s)));
  return (
    <Card title="By the numbers" actions={list.length < 8 && <Button variant="ghost" onClick={() => setList([...list, { value: 0, prefix: "", suffix: "", labelEn: "", labelFr: "" }])}>Add figure</Button>}>
      <div className="grid gap-4">
        {list.map((s, i) => (
          <div key={i} className="grid gap-3 grid-cols-[60px_100px_60px] sm:grid-cols-[60px_100px_60px_1fr_1fr_auto] items-end">
            <Field label="Prefix"><Input value={s.prefix} maxLength={3} onChange={(e) => upd(i, { prefix: e.target.value })} placeholder="+" /></Field>
            <Field label="Value"><Input type="number" min={0} value={s.value} onChange={(e) => upd(i, { value: Number(e.target.value) || 0 })} /></Field>
            <Field label="Suffix"><Input value={s.suffix} maxLength={3} onChange={(e) => upd(i, { suffix: e.target.value })} placeholder="%" /></Field>
            <Field label="Label · EN" className="col-span-3 sm:col-span-1"><Input value={s.labelEn} onChange={(e) => upd(i, { labelEn: e.target.value })} /></Field>
            <Field label="Label · FR" className="col-span-3 sm:col-span-1"><Input value={s.labelFr} onChange={(e) => upd(i, { labelFr: e.target.value })} /></Field>
            <Button variant="ghost" className="col-span-3 sm:col-span-1" onClick={() => setList(list.filter((_, j) => j !== i))}>Remove</Button>
          </div>
        ))}
        <div><Button disabled={pending} onClick={() => run(() => saveStats(list), "Figures saved.")}>{pending ? "Saving…" : "Save figures"}</Button></div>
      </div>
    </Card>
  );
}

export function ToolkitForm({ initial }: { initial: ToolGroup[] }) {
  const [groups, setGroups] = useState(initial);
  const { run, pending } = useAction();
  const setG = (gi: number, patch: Partial<ToolGroup>) => setGroups(groups.map((g, j) => (j === gi ? { ...g, ...patch } : g)));
  const tr = useT();
  return (
    <Card title="My toolkit" actions={<Button variant="ghost" onClick={() => setGroups([...groups, { groupEn: "", groupFr: "", items: [] }])}>Add group</Button>}>
      <p className="text-[13px] text-[var(--muted)] mb-5">
        {tr("Icon: a")} <a className="underline" href="https://simpleicons.org" target="_blank" rel="noreferrer">Simple Icons</a> {tr("slug (e.g.")} <code>figma</code>, <code>react</code>),{" "}
        {tr("a 2-letter code shown as an app tile (e.g.")} <code>Ps</code>), {tr("or upload a monochrome logo you are allowed to use.")}
      </p>
      <div className="grid gap-6">
        {groups.map((g, gi) => (
          <div key={gi} className="rounded-lg border border-[var(--line)] p-4 grid gap-4">
            <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] items-end">
              <Field label="Group · EN"><Input value={g.groupEn} onChange={(e) => setG(gi, { groupEn: e.target.value })} /></Field>
              <Field label="Group · FR"><Input value={g.groupFr} onChange={(e) => setG(gi, { groupFr: e.target.value })} /></Field>
              <Button variant="ghost" onClick={() => setGroups(groups.filter((_, j) => j !== gi))}>Remove group</Button>
            </div>
            {g.items.map((t, ti) => {
              const setT = (patch: Partial<typeof t>) => setG(gi, { items: g.items.map((x, k) => (k === ti ? { ...x, ...patch } : x)) });
              return (
                <div key={ti} className="grid gap-3 grid-cols-[40px_1fr] sm:grid-cols-[40px_1fr_1fr_auto_auto] items-center">
                  <span className="text-[var(--ink)]"><ToolIcon icon={t.icon} name={t.name} className="h-7 w-7" /></span>
                  <Input aria-label={tr("Tool name")} placeholder={tr("Name")} value={t.name} onChange={(e) => setT({ name: e.target.value })} />
                  <Input aria-label={tr("Icon")} placeholder={tr("Icon slug, code or URL")} value={t.icon} onChange={(e) => setT({ icon: e.target.value })} className="col-span-2 sm:col-span-1" />
                  <UploadButton folder="tools" label="Upload logo" onUploaded={(img) => setT({ icon: img.url })} />
                  <Button variant="ghost" onClick={() => setG(gi, { items: g.items.filter((_, k) => k !== ti) })}>Remove</Button>
                </div>
              );
            })}
            <div><Button variant="ghost" onClick={() => setG(gi, { items: [...g.items, { name: "", icon: "" }] })}>Add tool</Button></div>
          </div>
        ))}
        <div><Button disabled={pending} onClick={() => run(() => saveToolkit(groups), "Toolkit saved.")}>{pending ? "Saving…" : "Save toolkit"}</Button></div>
      </div>
    </Card>
  );
}
