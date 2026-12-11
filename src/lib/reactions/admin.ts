import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/db";

const rows = async <T,>(q: ReturnType<typeof sql>) => (await db().execute(q)) as unknown as T[];
export const TZ = "Indian/Antananarivo";

export type Filters = { target?: string; type?: string; from?: string; to?: string; flagged?: boolean; net?: string };
export type Bucket = "day" | "week" | "month";

/** Shared WHERE for records/history (column names given per table). */
function where(f: Filters, tsCol: string) {
  const parts = [sql`true`];
  if (f.target) parts.push(sql`target = ${f.target}`);
  if (f.type) parts.push(sql`type = ${f.type}`);
  if (f.net) parts.push(sql`ip_hash = ${f.net}`);
  if (f.from) parts.push(sql`${sql.raw(tsCol)} >= (${f.from}::date)::timestamp at time zone ${TZ}`);
  if (f.to) parts.push(sql`${sql.raw(tsCol)} < ((${f.to}::date) + 1)::timestamp at time zone ${TZ}`);
  return sql.join(parts, sql` and `);
}

export async function overview() {
  const [[tot], byType, projects, [recent]] = await Promise.all([
    rows<{ total: number; profile: number; projects: number; visitors: number }>(sql`
      select count(*)::int as total,
             count(*) filter (where target = 'profile')::int as profile,
             count(*) filter (where target like 'project:%')::int as projects,
             count(distinct visitor)::int as visitors
      from reactions`),
    rows<{ type: string; n: number; profile: number }>(sql`
      select type, count(*)::int as n, count(*) filter (where target = 'profile')::int as profile from reactions group by type order by n desc`),
    rows<{ target: string; title: string | null; slug: string | null; status: string | null; total: number; love: number; like: number; fire: number; clap: number; creative: number }>(sql`
      select r.target, p.title_en as title, p.slug, p.status::text as status, count(*)::int as total,
             count(*) filter (where r.type='love')::int as love, count(*) filter (where r.type='like')::int as like,
             count(*) filter (where r.type='fire')::int as fire, count(*) filter (where r.type='clap')::int as clap,
             count(*) filter (where r.type='creative')::int as creative
      from reactions r left join projects p on r.target = 'project:' || p.id
      where r.target like 'project:%' group by r.target, p.title_en, p.slug, p.status order by total desc, title asc limit 50`),
    rows<{ actions: number; blocked: number; networks: number }>(sql`
      select count(*) filter (where action in ('add','change','remove'))::int as actions,
             count(*) filter (where action = 'blocked')::int as blocked,
             count(distinct ip_hash) filter (where action = 'blocked')::int as networks
      from reaction_events where ts > now() - interval '7 days'`),
  ]);
  return { totals: tot, byType, projects, recent };
}

/** New reactions (first reaction of a visitor on an item) and removals per period. */
export async function trend(bucket: Bucket, periods: number) {
  const step = bucket === "day" ? "1 day" : bucket === "week" ? "1 week" : "1 month";
  return rows<{ t: string; added: number; removed: number }>(sql`
    with b as (
      select generate_series(date_trunc(${bucket}, now() at time zone ${TZ}) - (${periods - 1} * ${step}::interval),
                             date_trunc(${bucket}, now() at time zone ${TZ}), ${step}::interval) as t
    ), e as (
      select date_trunc(${bucket}, ts at time zone ${TZ}) as t,
             count(*) filter (where action = 'add')::int as added,
             count(*) filter (where action in ('remove','admin_remove'))::int as removed
      from reaction_events where ts > now() - (${periods + 1} * ${step}::interval) group by 1
    )
    select to_char(b.t, 'YYYY-MM-DD"T"HH24:MI:SS') as t, coalesce(e.added, 0)::int as added, coalesce(e.removed, 0)::int as removed
    from b left join e on e.t = b.t order by b.t`);
}

export type RecordRow = {
  id: number; target: string; title: string | null; visitor: string; type: string; ip_hash: string | null;
  created_at: string; updated_at: string; network_visitors: number; network_blocked: number;
};

/** Current reactions, with signals: other browsers on the same network reacting to the same item, blocked attempts. */
export async function records(f: Filters, limit: number, offset: number) {
  const w = where(f, "r.updated_at");
  const flagged = f.flagged ? sql`where network_visitors >= 3 or network_blocked > 0` : sql``;
  const base = sql`
    select * from (
      select r.id, r.target, p.title_en as title, r.visitor, r.type, r.ip_hash, r.created_at, r.updated_at,
        (select count(distinct x.visitor) from reactions x where x.ip_hash = r.ip_hash and x.target = r.target)::int as network_visitors,
        (select count(*) from reaction_events b where b.ip_hash = r.ip_hash and b.action = 'blocked' and b.ts > now() - interval '7 days')::int as network_blocked
      from reactions r left join projects p on r.target = 'project:' || p.id
      where ${w}
    ) q ${flagged}`;
  const [list, [{ n }]] = await Promise.all([
    rows<RecordRow>(sql`${base} order by updated_at desc limit ${limit} offset ${offset}`),
    rows<{ n: number }>(sql`select count(*)::int as n from (${base}) c`),
  ]);
  return { list, total: n };
}

export type EventRow = { id: number; ts: string; target: string; title: string | null; visitor: string; action: string; type: string | null; prev_type: string | null; ip_hash: string | null; reason: string | null };

export async function history(f: Filters, limit: number, offset: number) {
  const w = where(f, "e.ts");
  const flagged = f.flagged ? sql`and e.action = 'blocked'` : sql``;
  const [list, [{ n }]] = await Promise.all([
    rows<EventRow>(sql`
      select e.id, e.ts, e.target, p.title_en as title, e.visitor, e.action, e.type, e.prev_type, e.ip_hash, e.reason
      from reaction_events e left join projects p on e.target = 'project:' || p.id
      where ${w} ${flagged} order by e.ts desc limit ${limit} offset ${offset}`),
    rows<{ n: number }>(sql`select count(*)::int as n from reaction_events e where ${w} ${flagged}`),
  ]);
  return { list, total: n };
}

/** Networks that look suspicious in the last 7 days. */
export async function suspicious() {
  return rows<{ ip_hash: string; visitors: number; items: number; reactions: number; blocked: number; last: string }>(sql`
    with r as (
      select ip_hash, count(distinct visitor)::int as visitors, count(distinct target)::int as items, count(*)::int as reactions
      from reactions where ip_hash is not null and updated_at > now() - interval '7 days' group by ip_hash
    ), crowd as (
      select ip_hash, max(n)::int as per_item from (
        select ip_hash, target, count(distinct visitor) as n from reactions
        where ip_hash is not null and updated_at > now() - interval '7 days' group by ip_hash, target) z group by ip_hash
    ), b as (
      select ip_hash, count(*)::int as blocked, max(ts) as last from reaction_events
      where action = 'blocked' and ts > now() - interval '7 days' and ip_hash is not null group by ip_hash
    )
    select coalesce(r.ip_hash, b.ip_hash) as ip_hash, coalesce(r.visitors, 0) as visitors, coalesce(r.items, 0) as items,
           coalesce(r.reactions, 0) as reactions, coalesce(b.blocked, 0) as blocked, b.last
    from r full join b on b.ip_hash = r.ip_hash left join crowd c on c.ip_hash = coalesce(r.ip_hash, b.ip_hash)
    where coalesce(b.blocked, 0) > 0 or coalesce(c.per_item, 0) >= 3
    order by coalesce(b.blocked, 0) desc, coalesce(r.visitors, 0) desc limit 20`);
}

export async function targetOptions() {
  return rows<{ target: string; title: string }>(sql`
    select 'project:' || id as target, title_en as title from projects order by sort, id`);
}
