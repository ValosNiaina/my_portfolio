"use client";
import { useState } from "react";
import { deleteFaq, reorderFaqs, saveFaq, setFaqPublished } from "@/lib/admin/faq-actions";
import { Badge, Bilingual, Button, Card, Empty, Toggle, useAction, useConfirm, useT } from "@/components/admin/ui";

type Q = {
  id: number | null; questionEn: string; questionFr: string; answerEn: string; answerFr: string;
  categoryEn: string; categoryFr: string; onHome: boolean; published: boolean;
};
const blank: Q = { id: null, questionEn: "", questionFr: "", answerEn: "", answerFr: "", categoryEn: "", categoryFr: "", onHome: false, published: false };
const langs = (q: Q) => [q.questionFr && q.answerFr && "FR", q.questionEn && q.answerEn && "EN"].filter(Boolean).join(" · ");

export function FaqManager({ items }: { items: (Q & { id: number })[] }) {
  const [edit, setEdit] = useState<Q | null>(null);
  const [cat, setCat] = useState("");
  const { run, pending, fields } = useAction();
  const confirm = useConfirm();
  const t = useT();
  const published = items.filter((q) => q.published).length;
  const onHome = items.filter((q) => q.published && q.onHome).length;
  const cats = [...new Set(items.map((q) => q.categoryFr || q.categoryEn).filter(Boolean))];
  const shown = cat ? items.filter((q) => (q.categoryFr || q.categoryEn) === cat) : items;

  const move = (i: number, d: number) => {
    const ids = items.map((q) => q.id);
    [ids[i], ids[i + d]] = [ids[i + d], ids[i]];
    run(() => reorderFaqs({ ids }), "Order saved.");
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_500px] items-start">
      <div className="grid gap-3 min-w-0">
        <div className="flex flex-wrap items-center gap-3">
          <Button onClick={() => setEdit({ ...blank })} data-testid="faq-add">Add a question</Button>
          <span className="text-[13px] text-[var(--muted)]">{t("{n} published of {total}", { n: published, total: items.length })} · {t("{n} on the home page", { n: onHome })}</span>
        </div>
        {cats.length > 0 && (
          <div className="flex flex-wrap gap-2" data-testid="faq-filters">
            {["", ...cats].map((c) => (
              <button key={c || "all"} type="button" onClick={() => setCat(c)} aria-pressed={cat === c}
                className={`h-8 px-3 rounded-full border text-[13px] ${cat === c ? "border-[var(--accent)] bg-[var(--soft)] text-[var(--soft-ink)]" : "border-[var(--line)] text-[var(--muted)]"}`}>
                {c || t("All")}
              </button>
            ))}
          </div>
        )}
        {items.length === 0 ? (
          <Empty text="No questions yet. Write the questions clients really ask you (delivery times, payment, revisions, files delivered)." />
        ) : (
          <ul className="grid gap-2" aria-label={t("Questions, in display order")}>
            {shown.map((q) => {
              const i = items.indexOf(q);
              return (
                <li key={q.id} className="rounded-xl border border-[var(--line)] bg-[var(--bg-2)] p-3 flex flex-wrap items-start gap-3" data-testid="faq-row">
                  {!cat && (
                    <span className="inline-flex flex-col leading-none">
                      <button type="button" aria-label={t("Move up")} disabled={i === 0 || pending} onClick={() => move(i, -1)} className="px-1.5 py-0.5 disabled:opacity-25">▲</button>
                      <button type="button" aria-label={t("Move down")} disabled={i === items.length - 1 || pending} onClick={() => move(i, 1)} className="px-1.5 py-0.5 disabled:opacity-25">▼</button>
                    </span>
                  )}
                  <div className="flex-1 min-w-[180px]">
                    <p className="font-medium">{q.questionFr || q.questionEn}</p>
                    <p className="text-[13px] text-[var(--muted)] line-clamp-2 mt-1">{q.answerFr || q.answerEn}</p>
                    <div className="flex flex-wrap items-center gap-2 mt-2">
                      <Badge tone={q.published ? "ok" : "muted"}>{q.published ? "Published" : "Hidden"}</Badge>
                      {q.onHome && <Badge tone="info">Home page</Badge>}
                      {(q.categoryFr || q.categoryEn) && <Badge tone="muted">{q.categoryFr || q.categoryEn}</Badge>}
                      <span className="text-[12px] text-[var(--muted)]">{langs(q)}</span>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="ghost" className="!h-8" onClick={() => setEdit({ ...q })}>Edit</Button>
                    <Button variant="ghost" className="!h-8" disabled={pending}
                      onClick={() => run(() => setFaqPublished({ id: q.id, published: !q.published }), q.published ? "Unpublished." : "Published.")}>
                      {q.published ? "Unpublish" : "Publish"}
                    </Button>
                    <Button variant="danger" className="!h-8" disabled={pending} onClick={async () => {
                      if (await confirm(t("Delete this question?"))) { run(() => deleteFaq({ id: q.id }), "Deleted."); if (edit?.id === q.id) setEdit(null); }
                    }}>Delete</Button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        {cat && <p className="text-[12px] text-[var(--muted)]">{t("Show all questions to change the order.")}</p>}
      </div>

      {edit && (
        <Card title={edit.id ? "Edit question" : "New question"} className="lg:sticky lg:top-6">
          <div className="grid gap-4" data-testid="faq-editor">
            <Bilingual label="Question" en={edit.questionEn} fr={edit.questionFr} errorEn={fields.questionEn} errorFr={fields.questionFr}
              onEn={(v) => setEdit({ ...edit, questionEn: v })} onFr={(v) => setEdit({ ...edit, questionFr: v })} />
            <Bilingual label="Answer" multiline rows={6} en={edit.answerEn} fr={edit.answerFr} errorEn={fields.answerEn} errorFr={fields.answerFr}
              hint="Plain text. Line breaks are kept."
              onEn={(v) => setEdit({ ...edit, answerEn: v })} onFr={(v) => setEdit({ ...edit, answerFr: v })} />
            <Bilingual label="Category (optional)" en={edit.categoryEn} fr={edit.categoryFr}
              hint="Questions with the same category are grouped together."
              onEn={(v) => setEdit({ ...edit, categoryEn: v })} onFr={(v) => setEdit({ ...edit, categoryFr: v })} />
            <p className="text-[12px] text-[var(--muted)]">{t("If one language is empty, visitors in that language see the other one.")}</p>
            <Toggle checked={edit.onHome} onChange={(v) => setEdit({ ...edit, onHome: v })} label="Also show on the home page" />
            <Toggle checked={edit.published} onChange={(v) => setEdit({ ...edit, published: v })} label="Published on the website" />
            <div className="flex gap-2">
              <Button disabled={pending} onClick={() => run(() => saveFaq(edit), "Question saved.", () => setEdit(null))}>{pending ? "Saving…" : "Save"}</Button>
              <Button variant="ghost" onClick={() => setEdit(null)}>Cancel</Button>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}
