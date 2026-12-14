"use client";
/* eslint-disable @next/next/no-img-element -- the owner's own deliverables, shown as uploaded */
import Link from "next/link";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  addDeliverable, addVersion, createReviewLink, deleteClientProject, deleteDeliverable, deleteVersion, disableReviewLink,
  emailReviewLink, replyComment, resolveComment, setClientProjectStatus, updateDeliverable,
} from "@/lib/admin/review-actions";
import { Badge, Button, Card, Field, Input, PageHead, Select, Textarea, uploadFile, useAction, useConfirm, useDateLocale, useT, useToast } from "@/components/admin/ui";
import { DELIVERABLE, OVERALL } from "../status";
import { DetailsForm } from "../ProjectForms";

type VersionV = { id: number; number: number; url: string; kind: string; mime: string; bytes: number; width: number | null; height: number | null; name: string; note: string; createdAt: string };
type CommentV = { id: number; versionId: number | null; author: string; authorName: string; body: string; x: number | null; y: number | null; resolvedAt: string | null; createdAt: string };
type DeliverableV = { id: number; title: string; description: string; status: string; versions: VersionV[]; comments: CommentV[] };
export type DetailView = {
  project: {
    id: number; title: string; clientName: string; clientEmail: string; lang: "en" | "fr"; intro: string; status: string; orderId: number | null; quoteId: number | null;
    hasLink: boolean; linkExpired: boolean; linkExpiresAt: string | null; linkCreatedAt: string | null; lastOpenedAt: string | null; overall: string;
  };
  order: { id: number; ref: string } | null; quote: { id: number; number: string } | null;
  deliverables: DeliverableV[];
  approvals: { id: number; deliverableId: number; versionNumber: number; decision: string; name: string; note: string; createdAt: string }[];
};

const LIBRARY_ACCEPT = "image/*,application/pdf,.pdf,video/mp4,video/webm,.mp4,.webm,.heic,.heif,.svg";
const size = (n: number) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

function useWhen() {
  const loc = useDateLocale();
  return (iso: string | null, time = true) => (iso ? new Date(iso).toLocaleString(loc, { day: "numeric", month: "short", year: "numeric", ...(time ? { hour: "2-digit", minute: "2-digit" } : {}) }) : "—");
}

/* ── Private link ── */

function LinkCard({ p }: { p: DetailView["project"] }) {
  const t = useT();
  const when = useWhen();
  const toast = useToast();
  const confirm = useConfirm();
  const { run, pending } = useAction();
  const [days, setDays] = useState(30);
  const [fresh, setFresh] = useState<{ token: string; link: string; expiresAt: string } | null>(null);
  const expired = p.linkExpired;
  const create = async () => {
    if (p.hasLink && !(await confirm(t("Create a new link? The current link stops working at once.")))) return;
    run(() => createReviewLink({ id: p.id, days }), "Link created.", (r) => { if (r.ok && r.data) setFresh(r.data as typeof fresh); });
  };
  return (
    <Card title={t("Private link for the client")} className="mb-6">
      <div className="grid gap-4" data-testid="review-link">
        <p className="text-[14px]" data-testid="link-state">
          {!p.hasLink ? <Badge>{t("No link")}</Badge> : expired ? <Badge tone="warn">{t("Expired")}</Badge> : <Badge tone="ok">{t("Active")}</Badge>}{" "}
          {p.hasLink && <span className="text-[var(--muted)]">{t(expired ? "Expired on {date}" : "Valid until {date}", { date: when(p.linkExpiresAt, false) })}{p.lastOpenedAt ? ` · ${t("Last opened {date}", { date: when(p.lastOpenedAt) })}` : ` · ${t("Not opened yet")}`}</span>}
        </p>
        {fresh && (
          <div className="rounded-xl border border-[var(--accent)] bg-[var(--soft)] p-4 grid gap-3" data-testid="fresh-link">
            <p className="text-[13px] text-[var(--soft-ink)]">{t("Copy this link now: for security it is shown only once. If you lose it, create a new one.")}</p>
            <div className="flex gap-2 min-w-0">
              <Input readOnly value={fresh.link} data-testid="fresh-link-input" onFocus={(e) => e.currentTarget.select()} />
              <Button type="button" variant="ghost" onClick={() => navigator.clipboard.writeText(fresh.link).then(() => toast("ok", t("Link copied.")), () => toast("error", t("Copy failed: select the link and copy it.")))}>{t("Copy")}</Button>
            </div>
            <div className="flex flex-wrap gap-2">
              <a className="admin-link text-[14px]" href={fresh.link} target="_blank" rel="noreferrer">{t("Open the client's page")} ↗</a>
              {p.clientEmail && <Button type="button" disabled={pending} data-testid="email-link"
                onClick={() => run(() => emailReviewLink({ id: p.id, token: fresh.token }), t("Link sent to {email}.", { email: p.clientEmail }))}>{t("Email it to {email}", { email: p.clientEmail })}</Button>}
            </div>
          </div>
        )}
        <div className="flex flex-wrap items-end gap-2">
          <Field label="Valid for" className="w-[160px]">
            <Select value={days} onChange={(e) => setDays(Number(e.target.value))} data-testid="link-days">
              {[7, 30, 60, 90].map((d) => <option key={d} value={d}>{t("{n} days", { n: d })}</option>)}
            </Select>
          </Field>
          <Button type="button" disabled={pending} onClick={create} data-testid="create-link">{t(p.hasLink ? "Create a new link" : "Create the link")}</Button>
          {p.hasLink && <Button type="button" variant="ghost" disabled={pending} data-testid="disable-link"
            onClick={async () => { if (await confirm(t("Disable the link? The client can no longer open the page."))) { setFresh(null); run(() => disableReviewLink({ id: p.id }), "Link disabled."); } }}>{t("Disable the link")}</Button>}
        </div>
        <p className="text-[12px] text-[var(--muted)]">{t("Anyone with the link can see the page, comment and approve: send it only to your client. The page is never indexed by search engines.")}</p>
      </div>
    </Card>
  );
}

/* ── Deliverable ── */

function Pins({ comments, onPick }: { comments: CommentV[]; onPick?: (id: number) => void }) {
  return (
    <>
      {comments.filter((c) => c.x != null && c.y != null).map((c, i) => (
        <button key={c.id} type="button" onClick={() => onPick?.(c.id)} title={c.body.slice(0, 80)}
          className={`absolute -translate-x-1/2 -translate-y-1/2 h-6 min-w-6 px-1 rounded-full text-[12px] font-semibold grid place-items-center shadow ${c.resolvedAt ? "bg-[var(--bg-3)] text-[var(--muted)]" : "bg-[var(--accent-strong)] text-[var(--on-accent)]"}`}
          style={{ left: `${c.x! * 100}%`, top: `${c.y! * 100}%` }}>{i + 1}</button>
      ))}
    </>
  );
}

function Preview({ v, comments }: { v: VersionV; comments: CommentV[] }) {
  const t = useT();
  if (v.kind === "image") return (
    <div className="relative inline-block max-w-full"><img src={v.url} alt={v.name} className="block max-h-[60vh] max-w-full rounded-lg" /><Pins comments={comments} /></div>
  );
  if (v.kind === "video") return <video src={v.url} controls preload="metadata" className="block max-h-[60vh] max-w-full rounded-lg" />;
  return <a className="admin-link" href={v.url} target="_blank" rel="noreferrer">{t("Open the PDF")} ↗</a>;
}

function DeliverableCard({ d, closed }: { d: DeliverableV; closed: boolean }) {
  const t = useT();
  const when = useWhen();
  const confirm = useConfirm();
  const { run, pending } = useAction();
  const input = useRef<HTMLInputElement>(null);
  const [edit, setEdit] = useState(false);
  const [title, setTitle] = useState(d.title);
  const [desc, setDesc] = useState(d.description);
  const [note, setNote] = useState("");
  const [reply, setReply] = useState("");
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState("");
  const latest = d.versions[d.versions.length - 1];
  const [shown, setShown] = useState<number | null>(null);
  const view = d.versions.find((v) => v.id === shown) ?? latest;
  const onVersion = d.comments.filter((c) => c.versionId === view?.id);
  const pinned = onVersion.filter((c) => c.x != null);
  const st = DELIVERABLE[d.status] ?? DELIVERABLE.waiting;

  const upload = async (file: File) => {
    setError(""); setProgress(0);
    try {
      const r = await uploadFile(file, "client", (p) => setProgress(p));
      await run(() => addVersion({ deliverableId: d.id, key: r.key, name: file.name, width: r.width || null, height: r.height || null, note }), "New version uploaded.", (x) => { if (x.ok) { setNote(""); setShown(null); } });
    } catch (e) { setError(t((e as Error).message)); } finally { setProgress(null); }
  };

  return (
    <Card className="mb-6" title={<span className="flex flex-wrap items-center gap-2">{d.title} <Badge tone={st.tone}>{st.label}</Badge></span>}
      actions={<div className="flex gap-1">
        <Button variant="ghost" className="!h-8" onClick={() => setEdit(!edit)} aria-expanded={edit}>{t("Edit")}</Button>
        <Button variant="ghost" className="!h-8" disabled={pending} data-testid="deliverable-delete"
          onClick={async () => { if (await confirm(t("Delete this deliverable, its versions, comments and approvals? Its files go to the trash for 30 days."))) run(() => deleteDeliverable({ id: d.id }), "Deliverable deleted."); }}>{t("Delete")}</Button>
      </div>}>
      <div className="grid gap-5 min-w-0" data-testid={`deliverable-${d.id}`}>
        {edit && (
          <div className="grid gap-3 rounded-xl border border-[var(--line)] p-4">
            <Field label="Title"><Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={160} /></Field>
            <Field label="Description (seen by the client)"><Textarea rows={2} value={desc} onChange={(e) => setDesc(e.target.value)} maxLength={2000} /></Field>
            <div><Button disabled={pending} onClick={() => run(() => updateDeliverable({ id: d.id, title, description: desc }), "Saved.", (r) => r.ok && setEdit(false))}>{t("Save")}</Button></div>
          </div>
        )}
        {!edit && d.description && <p className="text-[14px] text-[var(--muted)] whitespace-pre-line">{d.description}</p>}
        {!latest ? <p className="text-[14px] text-[var(--muted)]">{t("No version yet: upload the first file. The client sees this deliverable once it has a version.")}</p> : (
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
            <div className="grid gap-3 content-start min-w-0">
              {d.versions.length > 1 && (
                <div className="flex flex-wrap gap-1.5" data-testid="versions">
                  {[...d.versions].reverse().map((v) => (
                    <button key={v.id} type="button" onClick={() => setShown(v.id)} aria-pressed={view?.id === v.id}
                      className={`h-7 px-3 rounded-full border text-[13px] ${view?.id === v.id ? "border-[var(--accent)] bg-[var(--soft)] text-[var(--soft-ink)]" : "border-[var(--line)] text-[var(--muted)]"}`}>v{v.number}</button>
                  ))}
                </div>
              )}
              {view && <Preview v={view} comments={pinned} />}
              {view && (
                <p className="text-[12px] text-[var(--muted)]">
                  {t("Version {n}", { n: view.number })} · {view.name} · {size(view.bytes)} · {when(view.createdAt)}
                  {view.note && <span className="block text-[13px] text-[var(--ink)] mt-1 whitespace-pre-line">{view.note}</span>}
                </p>
              )}
              {view && view.id === latest.id && !closed && d.status === "in_review" && (
                <div><Button variant="ghost" className="!h-8" disabled={pending} data-testid="version-delete"
                  onClick={async () => { if (await confirm(t("Delete version {n}? Possible only before the client reacts to it.", { n: view.number }))) run(() => deleteVersion({ id: view.id }), "Version deleted.", () => setShown(null)); }}>{t("Delete this version")}</Button></div>
              )}
            </div>
            <div className="grid gap-3 content-start min-w-0">
              <p className="text-[13px] font-medium">{t("Comments on version {n}", { n: view?.number ?? 0 })} · {onVersion.length}</p>
              {onVersion.length === 0 && <p className="text-[13px] text-[var(--muted)]">{t("No comment yet.")}</p>}
              <ol className="grid gap-2" data-testid="comments">
                {onVersion.map((c) => {
                  const pin = pinned.findIndex((x) => x.id === c.id);
                  return (
                    <li key={c.id} className={`rounded-xl border border-[var(--line)] p-3 text-[14px] ${c.resolvedAt ? "opacity-60" : ""} ${c.author === "owner" ? "bg-[var(--bg-3)]" : ""}`}>
                      <p className="text-[12px] text-[var(--muted)] flex flex-wrap gap-x-2">
                        {pin >= 0 && <span className="font-semibold text-[var(--ink)]">#{pin + 1}</span>}
                        <span className="font-medium text-[var(--ink)]">{c.author === "owner" ? t("You") : c.authorName}</span><span>{when(c.createdAt)}</span>
                      </p>
                      <p className="whitespace-pre-line mt-1 break-words">{c.body}</p>
                      {c.author === "client" && (
                        <button type="button" className="admin-link text-[12px] mt-1" disabled={pending} data-testid="resolve"
                          onClick={() => run(() => resolveComment({ id: c.id, resolved: !c.resolvedAt }), c.resolvedAt ? "Comment reopened." : "Comment resolved.")}>{t(c.resolvedAt ? "Reopen" : "Mark as resolved")}</button>
                      )}
                    </li>
                  );
                })}
              </ol>
              {!closed && view?.id === latest.id && (
                <form className="grid gap-2" onSubmit={(e) => { e.preventDefault(); if (reply.trim()) run(() => replyComment({ deliverableId: d.id, body: reply }), "Reply posted.", (r) => r.ok && setReply("")); }}>
                  <Textarea rows={2} value={reply} onChange={(e) => setReply(e.target.value)} placeholder={t("Reply to the client…")} maxLength={2000} data-testid="reply" />
                  <div><Button type="submit" variant="ghost" disabled={pending || !reply.trim()}>{t("Post the reply")}</Button></div>
                </form>
              )}
            </div>
          </div>
        )}
        {!closed && (
          <div className="grid gap-2 border-t border-[var(--line)] pt-4">
            <p className="text-[13px] font-medium">{t(latest ? "Upload a new version" : "Upload the first version")}</p>
            <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder={t("Note for the client (optional): what changed")} maxLength={2000} data-testid="version-note" />
            <input ref={input} type="file" accept={LIBRARY_ACCEPT} className="hidden" data-upload={`client-${d.id}`} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void upload(f); }} />
            <div><Button type="button" disabled={pending || progress !== null} onClick={() => input.current?.click()}>
              {progress !== null ? t("Uploading… {p}%", { p: Math.round(progress * 100) }) : t("Choose a file")}</Button></div>
            <p className="text-[12px] text-[var(--muted)]">{t("Image, PDF or short MP4 / WebM video. The client is asked to review it again.")}</p>
            {error && <p role="alert" className="text-[13px] text-[var(--danger-text)]" data-testid="version-error">{error}</p>}
          </div>
        )}
      </div>
    </Card>
  );
}

/* ── Page ── */

export function ProjectDetail({ v }: { v: DetailView }) {
  const t = useT();
  const when = useWhen();
  const router = useRouter();
  const confirm = useConfirm();
  const { run, pending, fields } = useAction();
  const p = v.project;
  const closed = p.status === "closed";
  const [details, setDetails] = useState(false);
  const [title, setTitle] = useState("");
  const [desc, setDesc] = useState("");
  const st = OVERALL[p.overall] ?? OVERALL.preparing;
  const titleOf = (id: number) => v.deliverables.find((d) => d.id === id)?.title ?? "—";
  return (
    <>
      <p className="mb-2 text-[13px]"><Link className="admin-link" href="/admin/client-projects">← {t("Client projects")}</Link></p>
      <PageHead title={p.title} sub={[p.clientName, p.clientEmail].filter(Boolean).join(" · ") || undefined}
        actions={<div className="flex flex-wrap gap-2 items-center">
          <Badge tone={st.tone}>{st.label}</Badge>
          <Button variant="ghost" disabled={pending} data-testid="project-status"
            onClick={() => run(() => setClientProjectStatus({ id: p.id, status: closed ? "active" : "closed" }), closed ? "Project reopened." : "Project closed.")}>{t(closed ? "Reopen" : "Close the project")}</Button>
          <Button variant="danger" disabled={pending} data-testid="project-delete"
            onClick={async () => { if (await confirm(t("Delete this client project with its deliverables, comments and approval history? Its files go to the trash for 30 days."))) run(() => deleteClientProject({ id: p.id }), "Client project deleted.", (r) => r.ok && router.push("/admin/client-projects")); }}>{t("Delete")}</Button>
        </div>} />
      {closed && <p className="mb-6 rounded-xl border border-[var(--line)] bg-[var(--bg-3)] p-3 text-[14px]">{t("This project is closed: the client can still open the page (while the link is valid) but can no longer comment or approve.")}</p>}
      {(v.order || v.quote) && (
        <p className="mb-4 text-[14px] flex flex-wrap gap-4">
          {v.order && <Link className="admin-link" href={`/admin/orders/${v.order.id}`}>{t("Request {ref}", { ref: v.order.ref })}</Link>}
          {v.quote && <Link className="admin-link" href={`/admin/quotes/${v.quote.id}`}>{t("Quote {n}", { n: v.quote.number })}</Link>}
        </p>
      )}
      <LinkCard p={p} />
      <Card title={t("Project details")} className="mb-6" actions={<Button variant="ghost" className="!h-8" onClick={() => setDetails(!details)} aria-expanded={details}>{t(details ? "Hide" : "Edit")}</Button>}>
        {details ? <DetailsForm id={p.id} initial={{ title: p.title, clientName: p.clientName, clientEmail: p.clientEmail, lang: p.lang, intro: p.intro, orderId: p.orderId, quoteId: p.quoteId }} onDone={() => setDetails(false)} />
          : <p className="text-[14px] text-[var(--muted)] whitespace-pre-line">{p.intro || t("No message for the client.")} · {t(p.lang === "fr" ? "Page in French" : "Page in English")}</p>}
      </Card>
      <h2 className="text-[18px] font-semibold mb-3">{t("Deliverables")}</h2>
      {v.deliverables.map((d) => <DeliverableCard key={d.id} d={d} closed={closed} />)}
      {!closed && (
        <Card title={t("Add a deliverable")} className="mb-6">
          <form className="grid gap-3" data-testid="add-deliverable" onSubmit={(e) => { e.preventDefault(); run(() => addDeliverable({ projectId: p.id, title, description: desc }), "Deliverable added.", (r) => { if (r.ok) { setTitle(""); setDesc(""); } }); }}>
            <Field label="Title" error={fields.title} hint="Example: Logo, Business card, Home page"><Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={160} required /></Field>
            <Field label="Description (seen by the client, optional)"><Textarea rows={2} value={desc} onChange={(e) => setDesc(e.target.value)} maxLength={2000} /></Field>
            <div><Button type="submit" disabled={pending}>{t("Add")}</Button></div>
          </form>
        </Card>
      )}
      <Card title={t("Approval history")}>
        {v.approvals.length === 0 ? <p className="text-[14px] text-[var(--muted)]">{t("No decision from the client yet.")}</p> : (
          <div className="overflow-x-auto -mx-2">
            <table className="w-full text-[14px] min-w-[560px]" data-testid="approvals">
              <thead><tr className="text-left text-[12px] text-[var(--muted)]">
                <th className="px-2 py-2 font-medium">{t("Date")}</th><th className="px-2 py-2 font-medium">{t("Deliverable")}</th><th className="px-2 py-2 font-medium">{t("Version")}</th>
                <th className="px-2 py-2 font-medium">{t("Decision")}</th><th className="px-2 py-2 font-medium">{t("Name given")}</th>
              </tr></thead>
              <tbody>
                {v.approvals.map((a) => (
                  <tr key={a.id} className="border-t border-[var(--line)] align-top">
                    <td className="px-2 py-2.5 whitespace-nowrap tabular-nums">{when(a.createdAt)}</td>
                    <td className="px-2 py-2.5">{titleOf(a.deliverableId)}</td>
                    <td className="px-2 py-2.5">v{a.versionNumber}</td>
                    <td className="px-2 py-2.5"><Badge tone={a.decision === "approved" ? "ok" : "warn"}>{a.decision === "approved" ? "Approved" : "Changes requested"}</Badge>{a.note && <span className="block text-[13px] text-[var(--muted)] mt-1 whitespace-pre-line">{a.note}</span>}</td>
                    <td className="px-2 py-2.5">{a.name}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
