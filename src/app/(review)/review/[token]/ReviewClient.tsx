"use client";
/* eslint-disable @next/next/no-img-element -- private files served by the review route, not optimisable */
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type V = { id: number; number: number; url: string; kind: string; name: string; note: string; width: number | null; height: number | null; createdAt: string };
type C = { id: number; versionId: number | null; author: string; authorName: string; body: string; x: number | null; y: number | null; resolved: boolean; createdAt: string };
type A = { id: number; versionNumber: number; decision: string; name: string; createdAt: string };
type D = { id: number; title: string; description: string; status: string; versions: V[]; comments: C[]; approvals: A[] };
export type ReviewView = { title: string; clientName: string; intro: string; lang: "en" | "fr"; closed: boolean; expiresAt: string; deliverables: D[] };

const T = {
  en: {
    invalid: "This link is not valid.", expired: "This link has expired.", askNew: "Ask {artist} for a new link:",
    hello: "Hello {name},", review: "Review", by: "Shared by {artist}", status: { in_review: "Waiting for your review", changes_requested: "Changes requested", approved: "Approved" },
    version: "Version {n}", latest: "latest", openPdf: "Open the PDF", download: "Download", comments: "Comments", noComments: "No comment yet.",
    you: "You", resolved: "Resolved", yourName: "Your name", comment: "Your comment", send: "Send the comment", pin: "Point at a spot on the image",
    pinHint: "Click on the image to place a pin.", pinSet: "Pin placed", removePin: "Remove the pin",
    approve: "Approve version {n}", changes: "Request changes", confirmApprove: "I approve version {n} of “{title}”.", confirmBtn: "Confirm my approval",
    whatChange: "What should change?", sendChanges: "Send the request", cancel: "Cancel",
    approvedBy: "Approved by {name} on {date} (version {n}).", changesBy: "Changes requested by {name} on {date} (version {n}).",
    older: "You are looking at an older version: comments and decisions apply to the latest one.", seeLatest: "See the latest version",
    closed: "This project is closed: you can still look at it, but comments and approvals are turned off.",
    nothing: "Nothing to review yet. You will receive a message when the first files are ready.",
    private: "This page is private: please don't share the link. It works until {date}.",
    errors: { rate: "Too many messages in a short time. Please wait a little.", closed: "This project is closed.", outdated: "A newer version was just added: the page has been updated.", already_approved: "This version is already approved.", note_required: "Please say what should change.", expired: "This link has expired.", invalid: "Please check what you typed.", default: "Something went wrong. Please try again." },
    sent: "Thank you, your comment was sent.", approvedOk: "Thank you, your approval is recorded.", changesOk: "Thank you, your request was sent.",
    name2: "Please type your name (at least 2 letters).",
  },
  fr: {
    invalid: "Ce lien n'est pas valide.", expired: "Ce lien a expiré.", askNew: "Demandez un nouveau lien à {artist} :",
    hello: "Bonjour {name},", review: "Validation", by: "Partagé par {artist}", status: { in_review: "En attente de votre avis", changes_requested: "Modifications demandées", approved: "Validé" },
    version: "Version {n}", latest: "dernière", openPdf: "Ouvrir le PDF", download: "Télécharger", comments: "Commentaires", noComments: "Aucun commentaire pour l'instant.",
    you: "Vous", resolved: "Résolu", yourName: "Votre nom", comment: "Votre commentaire", send: "Envoyer le commentaire", pin: "Désigner un endroit sur l'image",
    pinHint: "Cliquez sur l'image pour placer un repère.", pinSet: "Repère placé", removePin: "Retirer le repère",
    approve: "Valider la version {n}", changes: "Demander des modifications", confirmApprove: "Je valide la version {n} de « {title} ».", confirmBtn: "Confirmer ma validation",
    whatChange: "Que faut-il modifier ?", sendChanges: "Envoyer la demande", cancel: "Annuler",
    approvedBy: "Validé par {name} le {date} (version {n}).", changesBy: "Modifications demandées par {name} le {date} (version {n}).",
    older: "Vous regardez une ancienne version : les commentaires et décisions portent sur la dernière.", seeLatest: "Voir la dernière version",
    closed: "Ce projet est terminé : vous pouvez encore le consulter, mais les commentaires et validations sont désactivés.",
    nothing: "Rien à valider pour l'instant. Vous recevrez un message quand les premiers fichiers seront prêts.",
    private: "Cette page est privée : merci de ne pas partager le lien. Il fonctionne jusqu'au {date}.",
    errors: { rate: "Trop de messages en peu de temps. Merci de patienter un peu.", closed: "Ce projet est terminé.", outdated: "Une nouvelle version vient d'être ajoutée : la page a été mise à jour.", already_approved: "Cette version est déjà validée.", note_required: "Merci d'indiquer ce qu'il faut modifier.", expired: "Ce lien a expiré.", invalid: "Merci de vérifier ce que vous avez saisi.", default: "Un problème est survenu. Merci de réessayer." },
    sent: "Merci, votre commentaire a été envoyé.", approvedOk: "Merci, votre validation est enregistrée.", changesOk: "Merci, votre demande a été envoyée.",
    name2: "Merci d'indiquer votre nom (au moins 2 lettres).",
  },
};
type Dict = typeof T.en;
const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (m, k) => (k in v ? String(v[k]) : m));

const btn = "inline-flex items-center justify-center gap-2 h-11 px-5 rounded-full text-[15px] font-medium transition-colors disabled:opacity-50";
const primary = `${btn} bg-[var(--accent)] text-[var(--on-accent)]`;
const ghost = `${btn} border border-[var(--line)] hover:border-[var(--accent-text)]`;
const field = "w-full rounded-xl border border-[var(--line)] bg-[var(--bg-2)] px-3 py-2.5 text-[16px] focus:outline-none focus:border-[var(--accent-text)]";

function Deliverable({ d, t, token, closed, lang }: { d: D; t: Dict; token: string; closed: boolean; lang: "en" | "fr" }) {
  const router = useRouter();
  const latest = d.versions[d.versions.length - 1];
  const [shown, setShown] = useState(latest.id);
  const view = d.versions.find((v) => v.id === shown) ?? latest;
  const isLatest = view.id === latest.id;
  const comments = d.comments.filter((c) => c.versionId === view.id);
  const pins = comments.filter((c) => c.x != null && c.y != null);
  const [name, setName] = useState("");
  const [body, setBody] = useState("");
  const [pinMode, setPinMode] = useState(false);
  const [pin, setPin] = useState<{ x: number; y: number } | null>(null);
  const [panel, setPanel] = useState<"" | "approve" | "changes">("");
  const [agree, setAgree] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  useEffect(() => { try { setName(localStorage.getItem("vn-review-name") ?? ""); } catch { /* private mode */ } }, []);
  useEffect(() => { setShown(latest.id); }, [latest.id]);
  const loc = lang === "fr" ? "fr-FR" : "en-GB";
  const date = (iso: string) => new Date(iso).toLocaleDateString(loc, { day: "numeric", month: "long", year: "numeric" });
  const lastDecision = d.approvals.find((a) => a.versionNumber === latest.number);
  const canAct = !closed && isLatest && d.status !== "approved";

  const post = async (path: string, payload: Record<string, unknown>, okText: string) => {
    setBusy(true); setMsg(null);
    try { localStorage.setItem("vn-review-name", name.trim()); } catch { /* private mode */ }
    try {
      const r = await fetch(`/api/review/${token}/${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const j = await r.json().catch(() => ({}));
      if (j.ok) { setMsg({ ok: true, text: okText }); router.refresh(); return true; }
      const key = String(j.error ?? "default") as keyof Dict["errors"];
      setMsg({ ok: false, text: t.errors[key] ?? t.errors.default });
      if (key === "outdated") router.refresh();
      return false;
    } catch { setMsg({ ok: false, text: t.errors.default }); return false; } finally { setBusy(false); }
  };

  return (
    <section className="rounded-[20px] border border-[var(--line)] bg-[var(--bg-2)] p-4 sm:p-6 grid gap-5" data-testid={`rv-${d.id}`} data-status={d.status}>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[22px] font-medium tracking-[-0.01em]">{d.title}</h2>
          {d.description && <p className="text-[var(--muted)] whitespace-pre-line mt-1">{d.description}</p>}
        </div>
        <span className={`rounded-full px-3 py-1 text-[13px] font-medium border ${d.status === "approved" ? "border-[var(--accent-text)] text-[var(--accent-text)]" : "border-[var(--line)] text-[var(--muted)]"}`} data-testid="rv-status">
          {t.status[d.status as keyof Dict["status"]] ?? t.status.in_review}
        </span>
      </header>
      {d.versions.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {[...d.versions].reverse().map((v) => (
            <button key={v.id} type="button" onClick={() => { setShown(v.id); setPin(null); setPinMode(false); }} aria-pressed={view.id === v.id}
              className={`h-8 px-3 rounded-full border text-[13px] ${view.id === v.id ? "border-[var(--accent-text)] text-[var(--accent-text)]" : "border-[var(--line)] text-[var(--muted)]"}`}>
              {fill(t.version, { n: v.number })}{v.id === latest.id ? ` · ${t.latest}` : ""}
            </button>
          ))}
        </div>
      )}
      {!isLatest && <p className="text-[14px] rounded-xl border border-[var(--line)] p-3">{t.older} <button type="button" className="underline underline-offset-4" onClick={() => setShown(latest.id)}>{t.seeLatest}</button></p>}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="grid gap-3 content-start min-w-0">
          {view.kind === "image" ? (
            <div className={`relative inline-block max-w-full ${pinMode ? "cursor-crosshair" : ""}`} data-testid="rv-image"
              onClick={(e) => {
                if (!pinMode) return;
                const r = e.currentTarget.getBoundingClientRect();
                setPin({ x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) });
                setPinMode(false);
              }}>
              <img src={view.url} alt={d.title} className="block max-h-[70vh] max-w-full rounded-xl select-none" draggable={false}
                {...(view.width && view.height ? { width: view.width, height: view.height } : {})} style={{ height: "auto" }} />
              {pins.map((c, i) => (
                <span key={c.id} className={`absolute -translate-x-1/2 -translate-y-1/2 h-7 min-w-7 px-1 rounded-full text-[13px] font-semibold grid place-items-center shadow-md ${c.resolved ? "bg-[var(--bg-2)] text-[var(--muted)] border border-[var(--line)]" : "bg-[var(--accent)] text-[var(--on-accent)]"}`}
                  style={{ left: `${c.x! * 100}%`, top: `${c.y! * 100}%` }} aria-hidden>{i + 1}</span>
              ))}
              {pin && <span className="absolute -translate-x-1/2 -translate-y-1/2 h-7 w-7 rounded-full border-2 border-[var(--accent)] bg-black/30" style={{ left: `${pin.x * 100}%`, top: `${pin.y * 100}%` }} data-testid="rv-new-pin" aria-hidden />}
            </div>
          ) : view.kind === "video" ? (
            <video src={view.url} controls preload="metadata" playsInline className="block max-h-[70vh] max-w-full rounded-xl" />
          ) : (
            <div className="flex flex-wrap gap-3">
              <a className={primary} href={view.url} target="_blank" rel="noreferrer">{t.openPdf}</a>
              <a className={ghost} href={`${view.url}?download`}>{t.download}</a>
            </div>
          )}
          <p className="text-[13px] text-[var(--muted)]">{fill(t.version, { n: view.number })} · {date(view.createdAt)}</p>
          {view.note && <p className="text-[15px] whitespace-pre-line">{view.note}</p>}
        </div>
        <div className="grid gap-4 content-start min-w-0">
          <h3 className="text-[15px] font-medium">{t.comments} · {comments.length}</h3>
          {comments.length === 0 ? <p className="text-[14px] text-[var(--muted)]">{t.noComments}</p> : (
            <ol className="grid gap-2" data-testid="rv-comments">
              {comments.map((c) => {
                const n = pins.findIndex((x) => x.id === c.id);
                return (
                  <li key={c.id} className={`rounded-xl border border-[var(--line)] p-3 text-[15px] ${c.author === "owner" ? "bg-[var(--bg)]" : ""}`}>
                    <p className="text-[12px] text-[var(--muted)] flex flex-wrap gap-x-2">
                      {n >= 0 && <span className="font-semibold text-[var(--ink)]">#{n + 1}</span>}
                      <span className="font-medium text-[var(--ink)]">{c.authorName}</span><span>{date(c.createdAt)}</span>{c.resolved && <span>· {t.resolved}</span>}
                    </p>
                    <p className="whitespace-pre-line break-words mt-1">{c.body}</p>
                  </li>
                );
              })}
            </ol>
          )}
          {lastDecision && (
            <p className="text-[14px] rounded-xl border border-[var(--line)] p-3" data-testid="rv-decision">
              {fill(lastDecision.decision === "approved" ? t.approvedBy : t.changesBy, { name: lastDecision.name, date: date(lastDecision.createdAt), n: lastDecision.versionNumber })}
            </p>
          )}
          {!closed && isLatest && (
            <form className="grid gap-2" data-testid="rv-comment-form" onSubmit={async (e) => {
              e.preventDefault();
              if (!name.trim()) return setMsg({ ok: false, text: t.name2 });
              if (await post("comment", { deliverableId: d.id, name: name.trim(), body, x: pin?.x ?? null, y: pin?.y ?? null }, t.sent)) { setBody(""); setPin(null); }
            }}>
              <label className="grid gap-1 text-[13px] text-[var(--muted)]">{t.yourName}<input className={field} value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoComplete="name" data-testid="rv-name" /></label>
              <label className="grid gap-1 text-[13px] text-[var(--muted)]">{t.comment}<textarea className={field} rows={3} value={body} onChange={(e) => setBody(e.target.value)} maxLength={2000} required data-testid="rv-body" /></label>
              {view.kind === "image" && (
                <div className="flex flex-wrap items-center gap-3 text-[14px]">
                  {pin ? <>
                    <span>{t.pinSet}</span>
                    <button type="button" className="underline underline-offset-4" onClick={() => setPin(null)}>{t.removePin}</button>
                  </> : <button type="button" className="underline underline-offset-4" aria-pressed={pinMode} onClick={() => setPinMode(!pinMode)} data-testid="rv-pin">{pinMode ? t.pinHint : t.pin}</button>}
                </div>
              )}
              <div><button type="submit" className={ghost} disabled={busy || !body.trim()} data-testid="rv-send">{t.send}</button></div>
            </form>
          )}
          {canAct && (
            <div className="grid gap-3 border-t border-[var(--line)] pt-4">
              {panel === "" && (
                <div className="flex flex-wrap gap-2">
                  <button type="button" className={primary} onClick={() => { setPanel("approve"); setAgree(false); }} data-testid="rv-approve">{fill(t.approve, { n: latest.number })}</button>
                  <button type="button" className={ghost} onClick={() => setPanel("changes")} data-testid="rv-changes">{t.changes}</button>
                </div>
              )}
              {panel !== "" && (
                <form className="grid gap-3 rounded-xl border border-[var(--line)] p-4" data-testid="rv-decision-form" onSubmit={async (e) => {
                  e.preventDefault();
                  if (name.trim().length < 2) return setMsg({ ok: false, text: t.name2 });
                  const ok = await post("decision", { deliverableId: d.id, versionId: latest.id, decision: panel === "approve" ? "approved" : "changes_requested", name: name.trim(), note: panel === "changes" ? note : "", confirm: true }, panel === "approve" ? t.approvedOk : t.changesOk);
                  if (ok) { setPanel(""); setNote(""); }
                }}>
                  <label className="grid gap-1 text-[13px] text-[var(--muted)]">{t.yourName}<input className={field} value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoComplete="name" required data-testid="rv-decision-name" /></label>
                  {panel === "approve" ? (
                    <label className="flex items-start gap-3 text-[15px]"><input type="checkbox" className="mt-1 h-5 w-5 accent-[var(--accent)]" checked={agree} onChange={(e) => setAgree(e.target.checked)} data-testid="rv-agree" />{fill(t.confirmApprove, { n: latest.number, title: d.title })}</label>
                  ) : (
                    <label className="grid gap-1 text-[13px] text-[var(--muted)]">{t.whatChange}<textarea className={field} rows={4} value={note} onChange={(e) => setNote(e.target.value)} maxLength={2000} required minLength={3} data-testid="rv-note" /></label>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <button type="submit" className={primary} disabled={busy || (panel === "approve" ? !agree : note.trim().length < 3)} data-testid="rv-confirm">{panel === "approve" ? t.confirmBtn : t.sendChanges}</button>
                    <button type="button" className={ghost} onClick={() => setPanel("")}>{t.cancel}</button>
                  </div>
                </form>
              )}
            </div>
          )}
          {msg && <p role={msg.ok ? "status" : "alert"} className={`text-[14px] ${msg.ok ? "text-[var(--accent-text)]" : "text-[#e5484d]"}`} data-testid="rv-msg">{msg.text}</p>}
        </div>
      </div>
    </section>
  );
}

export function ReviewClient({ token, artist, email, state, view }: { token: string; artist: string; email: string; state: "ok" | "invalid" | "expired"; view: ReviewView | null }) {
  const [lang, setLang] = useState<"en" | "fr">(view?.lang ?? "en");
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  const t = T[lang];
  const switcher = (
    <div className="flex gap-1 text-[13px]" role="group" aria-label="Language">
      {(["en", "fr"] as const).map((l) => (
        <button key={l} type="button" onClick={() => setLang(l)} aria-pressed={lang === l} className={`h-8 px-3 rounded-full border ${lang === l ? "border-[var(--accent-text)] text-[var(--accent-text)]" : "border-[var(--line)] text-[var(--muted)]"}`}>{l.toUpperCase()}</button>
      ))}
    </div>
  );
  if (state !== "ok" || !view) return (
    <main className="min-h-screen grid place-items-center p-6">
      <div className="max-w-[520px] grid gap-4 text-center justify-items-center" data-testid="rv-unavailable">
        {switcher}
        <h1 className="text-[28px] font-medium">{state === "expired" ? t.expired : t.invalid}</h1>
        <p className="text-[var(--muted)]">{fill(t.askNew, { artist })} {email && <a className="underline underline-offset-4" href={`mailto:${email}`}>{email}</a>}</p>
      </div>
    </main>
  );
  const date = new Date(view.expiresAt).toLocaleDateString(lang === "fr" ? "fr-FR" : "en-GB", { day: "numeric", month: "long", year: "numeric" });
  return (
    <main className="mx-auto max-w-[1200px] px-4 sm:px-8 py-8 sm:py-12 grid gap-8" data-testid="rv-page">
      <header className="grid gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-[13px] text-[var(--muted)]">{fill(t.by, { artist })} · {t.review}</p>
          {switcher}
        </div>
        <h1 className="text-[clamp(30px,5vw,56px)] font-medium tracking-[-0.03em] leading-[1.05]">{view.title}</h1>
        {view.clientName && <p className="text-[18px]">{fill(t.hello, { name: view.clientName })}</p>}
        {view.intro && <p className="text-[17px] text-[var(--muted)] whitespace-pre-line max-w-[760px]">{view.intro}</p>}
        {view.closed && <p className="rounded-xl border border-[var(--line)] p-3 text-[15px]" data-testid="rv-closed">{t.closed}</p>}
      </header>
      {view.deliverables.length === 0 ? <p className="text-[var(--muted)]">{t.nothing}</p>
        : view.deliverables.map((d) => <Deliverable key={d.id} d={d} t={t} token={token} closed={view.closed} lang={lang} />)}
      <footer className="text-[13px] text-[var(--muted)] border-t border-[var(--line)] pt-6">{fill(t.private, { date })}</footer>
    </main>
  );
}
