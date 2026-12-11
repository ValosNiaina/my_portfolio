import Link from "next/link";
import { requireAdminPage } from "@/lib/auth";
import { Badge, Card, PageHead } from "@/components/admin/ui";
import { history, overview, records, suspicious, targetOptions, trend, type Bucket, type Filters } from "@/lib/reactions/admin";
import { REACTIONS, isReactionType, reactionOf, topReaction, TARGET } from "@/lib/reactions/types";
import { when } from "@/components/admin/visit";
import { RemoveNetwork, RemoveReaction, TrendChart } from "./Controls";

export const dynamic = "force-dynamic";
const PER_PAGE = 30;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const PERIODS: Record<Bucket, number> = { day: 30, week: 12, month: 12 };
type SP = { view?: string; target?: string; type?: string; from?: string; to?: string; flagged?: string; page?: string; bucket?: string; net?: string };

const short = (h: string | null, p: string) => (h ? `${p}${h.slice(0, 6)}` : "—");
const emoji = (t: string | null) => (t ? `${reactionOf(t)?.emoji ?? ""} ${reactionOf(t)?.en ?? t}` : "");
const ACTION: Record<string, string> = { add: "Added", change: "Changed", remove: "Removed by visitor", blocked: "Blocked", admin_remove: "Removed by you" };
const REASON: Record<string, string> = { burst: "too fast", rate: "too many in 10 min", network: "too many browsers on one network", admin: "", network_admin: "" };

export default async function EngagementPage({ searchParams }: { searchParams: Promise<SP> }) {
  await requireAdminPage();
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
  const title = (target: string, t: string | null) => (target === "profile" ? "Profile (About me)" : t ?? `Deleted project (${target})`);
  const q = (o: Partial<SP>) => {
    const p = new URLSearchParams();
    const all = { view, bucket, target: f.target, type: f.type, from: f.from, to: f.to, flagged: f.flagged ? "1" : undefined, net: f.net, page: undefined, ...o } as Record<string, string | undefined>;
    Object.entries(all).forEach(([k, v]) => { if (v) p.set(k, v); });
    return `/admin/engagement?${p}`;
  };
  const pages = Math.max(1, Math.ceil(list.total / PER_PAGE));
  const maxType = Math.max(1, ...ov.byType.map((t) => t.n));
  const t = ov.totals;

  return (
    <>
      <PageHead title="Reactions" sub="How visitors react to your profile and projects. Visitors stay anonymous: you only see a short random code, never who they are." />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5 mb-6">
        {[
          ["Total reactions", t.total, "on the whole site"],
          ["Profile", t.profile, "About me section"],
          ["Projects", t.projects, "all projects together"],
          ["Visitors who reacted", t.visitors, "distinct browsers"],
          ["Blocked attempts", ov.recent.blocked, "last 7 days"],
        ].map(([k, v, h]) => (
          <div key={k as string} className="rounded-xl border border-[var(--line)] bg-[var(--bg-2)] p-4">
            <p className="text-[13px] text-[var(--muted)]">{k}</p>
            <p className="mt-1 text-[28px] font-semibold tabular-nums">{v as number}</p>
            <p className="text-[12px] text-[var(--muted)]">{h}</p>
          </div>
        ))}
      </div>

      {t.total === 0 && ov.recent.blocked === 0 ? (
        <Card className="mb-6"><p className="py-6 text-center text-[var(--muted)]">No reactions yet. They appear here as soon as a visitor reacts to your profile or a project.</p></Card>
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
                  <span className="relative">{r.emoji} {r.en}{row && row.profile > 0 && <span className="ml-2 text-[12px] text-[var(--muted)]">{row.profile} on profile</span>}</span>
                  <span className="relative tabular-nums">{n}</span>
                </li>
              );
            })}
          </ul>
        </Card>
        <Card title="Most popular projects">
          {ov.projects.length === 0 ? <p className="py-4 text-[14px] text-[var(--muted)]">No project has reactions yet.</p> : (
            <div className="overflow-x-auto">
              <table className="w-full text-[14px] tabular-nums">
                <thead className="text-left text-[12px] text-[var(--muted)]"><tr><th className="py-1 font-normal">Project</th>{REACTIONS.map((r) => <th key={r.key} className="px-1 text-center font-normal" title={r.en}>{r.emoji}</th>)}<th className="text-right font-normal">Total</th></tr></thead>
                <tbody>
                  {ov.projects.slice(0, 10).map((p, i) => {
                    const top = topReaction({ love: p.love, like: p.like, fire: p.fire, clap: p.clap, creative: p.creative });
                    return (
                      <tr key={p.target} className="border-t border-[var(--line)]">
                        <td className="py-2 pr-2">
                          <Link href={q({ target: p.target, view: "records" })} className="hover:underline">{title(p.target, p.title)}</Link>
                          {i === 0 && top && <span className="ml-2 text-[12px] text-[var(--muted)]">top: {reactionOf(top)?.emoji}</span>}
                          {p.status === "draft" && <span className="ml-2"><Badge>draft</Badge></span>}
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
        <div className="flex gap-1" role="group" aria-label="Grouping">
          {(["day", "week", "month"] as const).map((b) => (
            <Link key={b} href={q({ bucket: b, page: undefined })} aria-current={b === bucket ? "true" : undefined}
              className={`h-8 inline-flex items-center rounded-lg px-3 text-[13px] ${b === bucket ? "bg-[var(--ink)] text-[var(--bg)]" : "border border-[var(--line)] hover:border-[var(--ink)]"}`}>
              {b === "day" ? "Daily" : b === "week" ? "Weekly" : "Monthly"}
            </Link>
          ))}
        </div>
      }>
        <p className="mb-3 text-[13px] text-[var(--muted)]">Last {PERIODS[bucket]} {bucket === "day" ? "days" : bucket === "week" ? "weeks" : "months"}. A changed reaction is not counted as new.</p>
        <TrendChart data={tr} bucket={bucket} />
      </Card>

      <Card title="Spam & suspicious activity" className="mb-6">
        <p className="mb-3 text-[13px] text-[var(--muted)]">
          Limits: 20 reactions per minute and 40 per 10 minutes per network, 25 per 10 minutes per browser, and at most 6 different browsers from one network on the same item per day.
          A network is a coded IP address (the address itself is not stored); networks are forgotten after 90 days. Several people in the same office or café can share one network.
        </p>
        {sus.length === 0 ? <p className="py-3 text-[14px] text-[var(--muted)]">Nothing suspicious in the last 7 days.</p> : (
          <div className="overflow-x-auto">
            <table className="w-full text-[14px] tabular-nums">
              <thead className="text-left text-[12px] text-[var(--muted)]"><tr><th className="py-1 font-normal">Network</th><th className="font-normal">Browsers</th><th className="font-normal">Items</th><th className="font-normal">Active reactions</th><th className="font-normal">Blocked</th><th /></tr></thead>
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
        <div className="mb-4 flex flex-wrap gap-1" role="tablist" aria-label="View">
          {(["records", "history"] as const).map((v) => (
            <Link key={v} role="tab" aria-selected={v === view} href={q({ view: v })}
              className={`h-8 inline-flex items-center rounded-lg px-3 text-[13px] ${v === view ? "bg-[var(--ink)] text-[var(--bg)]" : "border border-[var(--line)] hover:border-[var(--ink)]"}`}>
              {v === "records" ? "Current reactions" : "History (all changes)"}
            </Link>
          ))}
        </div>
        {f.net && <p className="mb-3 text-[13px]">Showing network <span className="font-mono">{short(f.net, "N-")}</span> only · <Link className="underline" href={q({ net: undefined })}>show all</Link></p>}
        <form method="get" action="/admin/engagement" className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr_auto_auto] items-end text-[14px]">
          <input type="hidden" name="view" value={view} />
          <input type="hidden" name="bucket" value={bucket} />
          {f.net && <input type="hidden" name="net" value={f.net} />}
          <label className="grid gap-1"><span className="text-[12px] text-[var(--muted)]">Item</span>
            <select name="target" defaultValue={f.target ?? ""} className="h-10 rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2">
              <option value="">All items</option><option value="profile">Profile (About me)</option>
              {opts.map((o) => <option key={o.target} value={o.target}>{o.title}</option>)}
            </select>
          </label>
          <label className="grid gap-1"><span className="text-[12px] text-[var(--muted)]">Reaction</span>
            <select name="type" defaultValue={f.type ?? ""} className="h-10 rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2">
              <option value="">All</option>{REACTIONS.map((r) => <option key={r.key} value={r.key}>{r.emoji} {r.en}</option>)}
            </select>
          </label>
          <label className="grid gap-1"><span className="text-[12px] text-[var(--muted)]">From</span><input type="date" name="from" defaultValue={f.from} className="h-10 rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2" /></label>
          <label className="grid gap-1"><span className="text-[12px] text-[var(--muted)]">To</span><input type="date" name="to" defaultValue={f.to} className="h-10 rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2" /></label>
          <label className="flex h-10 items-center gap-2"><input type="checkbox" name="flagged" value="1" defaultChecked={f.flagged} />{view === "history" ? "Blocked only" : "Flagged only"}</label>
          <div className="flex gap-2">
            <button type="submit" className="h-10 rounded-lg bg-[var(--ink)] px-4 text-[var(--bg)]">Apply</button>
            <Link href={`/admin/engagement?view=${view}&bucket=${bucket}`} className="h-10 inline-flex items-center rounded-lg border border-[var(--line)] px-3">Reset</Link>
          </div>
        </form>

        {list.list.length === 0 ? <p className="py-8 text-center text-[var(--muted)]">No {view === "history" ? "events" : "reactions"} match these filters.</p> : (
          <div className="overflow-x-auto">
            {view === "records" ? (
              <table className="w-full text-[14px]">
                <thead className="text-left text-[12px] text-[var(--muted)]"><tr><th className="py-1 font-normal">Last change</th><th className="font-normal">Item</th><th className="font-normal">Reaction</th><th className="font-normal">Visitor</th><th className="font-normal">Network</th><th /></tr></thead>
                <tbody>
                  {(list.list as Awaited<ReturnType<typeof records>>["list"]).map((r) => (
                    <tr key={r.id} className="border-t border-[var(--line)] align-middle">
                      <td className="py-2 pr-3 whitespace-nowrap">{when(r.updated_at)}</td>
                      <td className="pr-3">{title(r.target, r.title)}</td>
                      <td className="pr-3 whitespace-nowrap">{emoji(r.type)}</td>
                      <td className="pr-3 font-mono text-[13px]">{short(r.visitor, "#")}</td>
                      <td className="pr-3 whitespace-nowrap">
                        <span className="font-mono text-[13px]">{short(r.ip_hash, "N-")}</span>
                        {r.network_visitors >= 3 && <span className="ml-2"><Badge tone="warn">{r.network_visitors} browsers</Badge></span>}
                        {r.network_blocked > 0 && <span className="ml-2"><Badge tone="danger">{r.network_blocked} blocked</Badge></span>}
                      </td>
                      <td className="text-right"><RemoveReaction id={r.id} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <table className="w-full text-[14px]">
                <thead className="text-left text-[12px] text-[var(--muted)]"><tr><th className="py-1 font-normal">Time</th><th className="font-normal">Item</th><th className="font-normal">What happened</th><th className="font-normal">Visitor</th><th className="font-normal">Network</th></tr></thead>
                <tbody>
                  {(list.list as Awaited<ReturnType<typeof history>>["list"]).map((e) => (
                    <tr key={e.id} className="border-t border-[var(--line)]">
                      <td className="py-2 pr-3 whitespace-nowrap">{when(e.ts)}</td>
                      <td className="pr-3">{title(e.target, e.title)}</td>
                      <td className="pr-3">
                        {e.action === "blocked" ? <Badge tone="danger">Blocked</Badge> : <span>{ACTION[e.action] ?? e.action}</span>}{" "}
                        {e.action === "change" ? <span>{emoji(e.prev_type)} → {emoji(e.type)}</span> : <span>{emoji(e.type ?? e.prev_type)}</span>}
                        {e.action === "blocked" && e.reason && REASON[e.reason] && <span className="text-[12px] text-[var(--muted)]"> ({REASON[e.reason]})</span>}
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
          <span>{list.total} {view === "history" ? "event" : "reaction"}{list.total === 1 ? "" : "s"} · times in Madagascar time</span>
          {pages > 1 && (
            <span className="flex gap-2">
              {page > 1 && <Link className="underline" href={q({ page: String(page - 1) })}>← Newer</Link>}
              <span>Page {page} / {pages}</span>
              {page < pages && <Link className="underline" href={q({ page: String(page + 1) })}>Older →</Link>}
            </span>
          )}
        </div>
      </Card>
    </>
  );
}
