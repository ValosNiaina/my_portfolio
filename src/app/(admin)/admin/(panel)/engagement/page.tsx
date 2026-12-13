import Link from "next/link";
import { requireAdminPage } from "@/lib/auth";
import { Badge, Card, PageHead } from "@/components/admin/ui";
import { history, overview, records, suspicious, targetOptions, trend, type Bucket, type Filters } from "@/lib/reactions/admin";
import { REACTIONS, isReactionType, reactionOf, topReaction, TARGET } from "@/lib/reactions/types";
import { when } from "@/components/admin/visit";
import { RemoveNetwork, RemoveReaction, TrendChart } from "./Controls";
import { getAdminLang } from "@/lib/admin/i18n-server";
import { makeT } from "@/lib/admin/i18n";

export const dynamic = "force-dynamic";
const PER_PAGE = 30;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const PERIODS: Record<Bucket, number> = { day: 30, week: 12, month: 12 };
type SP = { view?: string; target?: string; type?: string; from?: string; to?: string; flagged?: string; page?: string; bucket?: string; net?: string };

const short = (h: string | null, p: string) => (h ? `${p}${h.slice(0, 6)}` : "—");
const ACTION: Record<string, string> = { add: "Added", change: "Changed", remove: "Removed by visitor", blocked: "Blocked", admin_remove: "Removed by you" };
const REASON: Record<string, string> = { burst: "too fast", rate: "too many in 10 min", network: "too many browsers on one network", admin: "", network_admin: "" };

export default async function EngagementPage({ searchParams }: { searchParams: Promise<SP> }) {
  await requireAdminPage();
  const ln = await getAdminLang();
  const t = makeT(ln);
  const rname = (k: string) => { const r = reactionOf(k); return r ? (ln === "fr" ? r.fr : r.en) : k; };
  const sp = await searchParams;
  const view = sp.view === "history" ? "history" : "records";
  const bucket: Bucket = sp.bucket === "week" || sp.bucket === "month" ? sp.bucket : "day";
  const f: Filters = {
    target: sp.target && TARGET.test(sp.target) ? sp.target : undefined,
    type: isReactionType(sp.type) ? sp.type : undefined,
    from: sp.from && DATE.test(sp.from) ? sp.from : undefined,
    to: sp.to && DATE.test(sp.to) ? sp.to : undefined,
    flagged: sp.flagged === "1",
    net: sp.net && /^[0-9a-f]{16}$/.test(sp.net) ? sp.net : undefined,
  };
  const page = Math.max(1, Number(sp.page) || 1);
  const [ov, tr, sus, opts, list] = await Promise.all([
    overview(), trend(bucket, PERIODS[bucket]), suspicious(), targetOptions(),
    view === "history" ? history(f, PER_PAGE, (page - 1) * PER_PAGE) : records(f, PER_PAGE, (page - 1) * PER_PAGE),
  ]);
  const emoji = (k: string | null) => (k ? `${reactionOf(k)?.emoji ?? ""} ${rname(k)}` : "");
  const title = (target: string, x: string | null) => (target === "profile" ? t("Profile (About me)") : x ?? t("Deleted project ({id})", { id: target }));
  const q = (o: Partial<SP>) => {
    const p = new URLSearchParams();
    const all = { view, bucket, target: f.target, type: f.type, from: f.from, to: f.to, flagged: f.flagged ? "1" : undefined, net: f.net, page: undefined, ...o } as Record<string, string | undefined>;
    Object.entries(all).forEach(([k, v]) => { if (v) p.set(k, v); });
    return `/admin/engagement?${p}`;
  };
  const pages = Math.max(1, Math.ceil(list.total / PER_PAGE));
  const maxType = Math.max(1, ...ov.byType.map((t) => t.n));
  const tot = ov.totals;

  return (
    <>
      <PageHead title="Reactions" sub="How visitors react to your profile and projects. Visitors stay anonymous: you only see a short random code, never who they are." />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5 mb-6">
        {[
          ["Total reactions", tot.total, "on the whole site"],
          ["Profile", tot.profile, "About me section"],
          ["Projects", tot.projects, "all projects together"],
          ["Visitors who reacted", tot.visitors, "distinct browsers"],
          ["Blocked attempts", ov.recent.blocked, "last 7 days"],
        ].map(([k, v, h]) => (
          <div key={k as string} className="rounded-xl border border-[var(--line)] bg-[var(--bg-2)] p-4">
            <p className="text-[13px] text-[var(--muted)]">{t(k as string)}</p>
            <p className="mt-1 text-[28px] font-semibold tabular-nums">{v as number}</p>
            <p className="text-[12px] text-[var(--muted)]">{t(h as string)}</p>
          </div>
        ))}
      </div>

      {tot.total === 0 && ov.recent.blocked === 0 ? (
        <Card className="mb-6"><p className="py-6 text-center text-[var(--muted)]">{t("No reactions yet. They appear here as soon as a visitor reacts to your profile or a project.")}</p></Card>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2 mb-6">
        <Card title="By reaction">
          <ul className="grid gap-1.5">
            {REACTIONS.map((r) => {
              const row = ov.byType.find((x) => x.type === r.key);
              const n = row?.n ?? 0;
              return (
                <li key={r.key} className="relative flex items-center justify-between gap-4 rounded-md px-3 py-2 text-[14px]">
                  <span className="absolute inset-y-0 left-0 rounded-md bg-[var(--line)]" style={{ width: `${(n / maxType) * 100}%` }} aria-hidden />
                  <span className="relative">{r.emoji} {rname(r.key)}{row && row.profile > 0 && <span className="ml-2 text-[12px] text-[var(--muted)]">{t("{n} on profile", { n: row.profile })}</span>}</span>
                  <span className="relative tabular-nums">{n}</span>
                </li>
              );
            })}
          </ul>
        </Card>
        <Card title="Most popular projects">
          {ov.projects.length === 0 ? <p className="py-4 text-[14px] text-[var(--muted)]">{t("No project has reactions yet.")}</p> : (
            <div className="overflow-x-auto">
              <table className="w-full text-[14px] tabular-nums">
                <thead className="text-left text-[12px] text-[var(--muted)]"><tr><th className="py-1 font-normal">{t("Project")}</th>{REACTIONS.map((r) => <th key={r.key} className="px-1 text-center font-normal" title={rname(r.key)}>{r.emoji}</th>)}<th className="text-right font-normal">{t("Total")}</th></tr></thead>
                <tbody>
                  {ov.projects.slice(0, 10).map((p, i) => {
                    const top = topReaction({ love: p.love, like: p.like, fire: p.fire, clap: p.clap, creative: p.creative });
                    return (
                      <tr key={p.target} className="border-t border-[var(--line)]">
                        <td className="py-2 pr-2">
                          <Link href={q({ target: p.target, view: "records" })} className="hover:underline">{title(p.target, p.title)}</Link>
                          {i === 0 && top && <span className="ml-2 text-[12px] text-[var(--muted)]">{t("top")}: {reactionOf(top)?.emoji}</span>}
                          {p.status === "draft" && <span className="ml-2"><Badge>{t("draft")}</Badge></span>}
                        </td>
                        {REACTIONS.map((r) => <td key={r.key} className="px-1 text-center text-[var(--muted)]">{p[r.key] || "·"}</td>)}
                        <td className="text-right font-semibold">{p.total}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>

      <Card title="Trend" className="mb-6" actions={
        <div className="flex gap-1" role="group" aria-label={t("Grouping")}>
          {(["day", "week", "month"] as const).map((b) => (
            <Link key={b} href={q({ bucket: b, page: undefined })} aria-current={b === bucket ? "true" : undefined}
              className={`h-8 inline-flex items-center rounded-lg px-3 text-[13px] ${b === bucket ? "bg-[var(--soft)] text-[var(--soft-ink)] ring-1 ring-inset ring-[var(--accent)] font-medium" : "border border-[var(--line)] hover:border-[var(--accent)]"}`}>
              {b === "day" ? t("Daily") : b === "week" ? t("Weekly") : t("Monthly")}
            </Link>
          ))}
        </div>
      }>
        <p className="mb-3 text-[13px] text-[var(--muted)]">{t(bucket === "day" ? "Last {n} days." : bucket === "week" ? "Last {n} weeks." : "Last {n} months.", { n: PERIODS[bucket] })} {t("A changed reaction is not counted as new.")}</p>
        <TrendChart data={tr} bucket={bucket} />
      </Card>

      <Card title="Spam & suspicious activity" className="mb-6">
        <p className="mb-3 text-[13px] text-[var(--muted)]">
          {t("Limits: 20 reactions per minute and 40 per 10 minutes per network, 25 per 10 minutes per browser, and at most 6 different browsers from one network on the same item per day.")}{" "}
          {t("A network is a coded IP address (the address itself is not stored); networks are forgotten after 90 days. Several people in the same office or café can share one network.")}
        </p>
        {sus.length === 0 ? <p className="py-3 text-[14px] text-[var(--muted)]">{t("Nothing suspicious in the last 7 days.")}</p> : (
          <div className="overflow-x-auto">
            <table className="w-full text-[14px] tabular-nums">
              <thead className="text-left text-[12px] text-[var(--muted)]"><tr><th className="py-1 font-normal">{t("Network")}</th><th className="font-normal">{t("Browsers")}</th><th className="font-normal">{t("Items")}</th><th className="font-normal">{t("Active reactions")}</th><th className="font-normal">{t("Blocked")}</th><th /></tr></thead>
              <tbody>
                {sus.map((s) => (
                  <tr key={s.ip_hash} className="border-t border-[var(--line)]">
                    <td className="py-2 font-mono text-[13px]"><Link href={q({ view: "history", flagged: undefined, net: s.ip_hash })} className="hover:underline">{short(s.ip_hash, "N-")}</Link></td>
                    <td>{s.visitors}</td><td>{s.items}</td><td>{s.reactions}</td>
                    <td>{s.blocked > 0 ? <Badge tone="danger">{s.blocked}</Badge> : 0}</td>
                    <td className="text-right"><RemoveNetwork ipHash={s.ip_hash} n={s.reactions} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card title={view === "history" ? "Reaction history" : "Reaction records"}>
        <div className="mb-4 flex flex-wrap gap-1" role="tablist" aria-label={t("View")}>
          {(["records", "history"] as const).map((v) => (
            <Link key={v} role="tab" aria-selected={v === view} href={q({ view: v })}
              className={`h-8 inline-flex items-center rounded-lg px-3 text-[13px] ${v === view ? "bg-[var(--soft)] text-[var(--soft-ink)] ring-1 ring-inset ring-[var(--accent)] font-medium" : "border border-[var(--line)] hover:border-[var(--accent)]"}`}>
              {v === "records" ? t("Current reactions") : t("History (all changes)")}
            </Link>
          ))}
        </div>
        {f.net && <p className="mb-3 text-[13px]">{t("Showing network")} <span className="font-mono">{short(f.net, "N-")}</span> {t("only")} · <Link className="underline" href={q({ net: undefined })}>{t("show all")}</Link></p>}
        <form method="get" action="/admin/engagement" className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr_auto_auto] items-end text-[14px]">
          <input type="hidden" name="view" value={view} />
          <input type="hidden" name="bucket" value={bucket} />
          {f.net && <input type="hidden" name="net" value={f.net} />}
          <label className="grid gap-1"><span className="text-[12px] text-[var(--muted)]">{t("Item")}</span>
            <select name="target" defaultValue={f.target ?? ""} className="h-10 rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2">
              <option value="">{t("All items")}</option><option value="profile">{t("Profile (About me)")}</option>
              {opts.map((o) => <option key={o.target} value={o.target}>{o.title}</option>)}
            </select>
          </label>
          <label className="grid gap-1"><span className="text-[12px] text-[var(--muted)]">{t("Reaction")}</span>
            <select name="type" defaultValue={f.type ?? ""} className="h-10 rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2">
              <option value="">{t("All")}</option>{REACTIONS.map((r) => <option key={r.key} value={r.key}>{r.emoji} {rname(r.key)}</option>)}
            </select>
          </label>
          <label className="grid gap-1"><span className="text-[12px] text-[var(--muted)]">{t("From")}</span><input type="date" name="from" defaultValue={f.from} className="h-10 rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2" /></label>
          <label className="grid gap-1"><span className="text-[12px] text-[var(--muted)]">{t("To")}</span><input type="date" name="to" defaultValue={f.to} className="h-10 rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2" /></label>
          <label className="flex h-10 items-center gap-2"><input type="checkbox" name="flagged" value="1" defaultChecked={f.flagged} />{view === "history" ? t("Blocked only") : t("Flagged only")}</label>
          <div className="flex gap-2">
            <button type="submit" className="h-10 rounded-lg bg-[var(--accent-strong)] px-4 text-[var(--on-accent)] font-medium">{t("Apply")}</button>
            <Link href={`/admin/engagement?view=${view}&bucket=${bucket}`} className="h-10 inline-flex items-center rounded-lg border border-[var(--line)] px-3">{t("Reset")}</Link>
          </div>
        </form>

        {list.list.length === 0 ? <p className="py-8 text-center text-[var(--muted)]">{view === "history" ? t("No events match these filters.") : t("No reactions match these filters.")}</p> : (
          <div className="overflow-x-auto">
            {view === "records" ? (
              <table className="w-full text-[14px]">
                <thead className="text-left text-[12px] text-[var(--muted)]"><tr><th className="py-1 font-normal">{t("Last change")}</th><th className="font-normal">{t("Item")}</th><th className="font-normal">{t("Reaction")}</th><th className="font-normal">{t("Visitor")}</th><th className="font-normal">{t("Network")}</th><th /></tr></thead>
                <tbody>
                  {(list.list as Awaited<ReturnType<typeof records>>["list"]).map((r) => (
                    <tr key={r.id} className="border-t border-[var(--line)] align-middle">
                      <td className="py-2 pr-3 whitespace-nowrap">{when(r.updated_at, ln)}</td>
                      <td className="pr-3">{title(r.target, r.title)}</td>
                      <td className="pr-3 whitespace-nowrap">{emoji(r.type)}</td>
                      <td className="pr-3 font-mono text-[13px]">{short(r.visitor, "#")}</td>
                      <td className="pr-3 whitespace-nowrap">
                        <span className="font-mono text-[13px]">{short(r.ip_hash, "N-")}</span>
                        {r.network_visitors >= 3 && <span className="ml-2"><Badge tone="warn">{t("{n} browsers", { n: r.network_visitors })}</Badge></span>}
                        {r.network_blocked > 0 && <span className="ml-2"><Badge tone="danger">{t("{n} blocked", { n: r.network_blocked })}</Badge></span>}
                      </td>
                      <td className="text-right"><RemoveReaction id={r.id} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <table className="w-full text-[14px]">
                <thead className="text-left text-[12px] text-[var(--muted)]"><tr><th className="py-1 font-normal">{t("Time")}</th><th className="font-normal">{t("Item")}</th><th className="font-normal">{t("What happened")}</th><th className="font-normal">{t("Visitor")}</th><th className="font-normal">{t("Network")}</th></tr></thead>
                <tbody>
                  {(list.list as Awaited<ReturnType<typeof history>>["list"]).map((e) => (
                    <tr key={e.id} className="border-t border-[var(--line)]">
                      <td className="py-2 pr-3 whitespace-nowrap">{when(e.ts, ln)}</td>
                      <td className="pr-3">{title(e.target, e.title)}</td>
                      <td className="pr-3">
                        {e.action === "blocked" ? <Badge tone="danger">Blocked</Badge> : <span>{t(ACTION[e.action] ?? e.action)}</span>}{" "}
                        {e.action === "change" ? <span>{emoji(e.prev_type)} → {emoji(e.type)}</span> : <span>{emoji(e.type ?? e.prev_type)}</span>}
                        {e.action === "blocked" && e.reason && REASON[e.reason] && <span className="text-[12px] text-[var(--muted)]"> ({t(REASON[e.reason])})</span>}
                      </td>
                      <td className="pr-3 font-mono text-[13px]">{short(e.visitor, "#")}</td>
                      <td className="font-mono text-[13px]">{short(e.ip_hash, "N-")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}
        <div className="mt-4 flex items-center justify-between text-[13px] text-[var(--muted)]">
          <span>{t(view === "history" ? (list.total === 1 ? "{n} event" : "{n} events") : list.total === 1 ? "{n} reaction" : "{n} reactions", { n: list.total })} · {t("times in Madagascar time")}</span>
          {pages > 1 && (
            <span className="flex gap-2">
              {page > 1 && <Link className="underline" href={q({ page: String(page - 1) })}>← {t("Newer")}</Link>}
              <span>{t("Page {p} of {n}", { p: page, n: pages })}</span>
              {page < pages && <Link className="underline" href={q({ page: String(page + 1) })}>{t("Older")} →</Link>}
            </span>
          )}
        </div>
      </Card>
    </>
  );
}
