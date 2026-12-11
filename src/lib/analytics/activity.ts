import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/db";

const rows = async <T,>(q: ReturnType<typeof sql>) => (await db().execute(q)) as unknown as T[];

export type Session = {
  key: string; visitor: string; vid: string | null; start: string; lastSeen: string; pages: string[];
  views: number; engagedMs: number; source: string; referrer: string | null;
  country: string | null; city: string | null; device: string; browser: string; os: string;
};

/** Page views grouped into sessions (30 minutes of inactivity ends one). */
const sessionsSql = (since: ReturnType<typeof sql>, extra: ReturnType<typeof sql>) => sql`
  with x as (
    select *, lag(ts) over (partition by visitor order by ts) as prev
    from analytics_pageviews where ts > ${since}
  ), y as (
    select *, sum(case when prev is null or ts - prev > interval '30 minutes' then 1 else 0 end)
              over (partition by visitor order by ts) as sess
    from x
  )
  select visitor || ':' || sess as key, visitor,
         max(vid) as vid,
         min(ts) as start, max(last_seen) as "lastSeen",
         array_agg(path order by ts) as pages,
         count(*)::int as views, sum(engaged_ms)::int as "engagedMs",
         (array_agg(source order by ts))[1] as source,
         (array_agg(referrer order by ts))[1] as referrer,
         (array_agg(country order by ts desc))[1] as country,
         (array_agg(city order by ts desc))[1] as city,
         (array_agg(device order by ts desc))[1] as device,
         (array_agg(browser order by ts desc))[1] as browser,
         (array_agg(os order by ts desc))[1] as os
  from y group by visitor, sess ${extra}`;

/** Visitors with a page open in the last 5 minutes (their current session). */
export async function liveVisitors() {
  return rows<Session>(sql`${sessionsSql(sql`now() - interval '12 hours'`, sql`having max(last_seen) > now() - interval '5 minutes' order by max(last_seen) desc limit 100`)}`);
}

export async function recentSessions(days: number, limit: number, offset: number) {
  const since = sql`now() - make_interval(days => ${days})`;
  const [list, total] = await Promise.all([
    rows<Session>(sql`${sessionsSql(since, sql`order by min(ts) desc limit ${limit} offset ${offset}`)}`),
    rows<{ n: number }>(sql`select count(*)::int as n from (${sessionsSql(since, sql``)}) s`),
  ]);
  return { list, total: total[0]?.n ?? 0 };
}

export type ActivityEvent = { ts: string; type: string; label: string; path: string; target: string | null; vid: string };

export async function eventsFor(vids: string[], since?: Date) {
  if (!vids.length) return [] as ActivityEvent[];
  return rows<ActivityEvent>(sql`
    select ts, type, label, path, target, vid from analytics_events
    where vid in (${sql.join(vids.map((v) => sql`${v}`), sql`, `)}) ${since ? sql`and ts >= ${since.toISOString()}::timestamptz` : sql``}
    order by ts`);
}

/** Full history of a consented visitor: pages viewed and interactions, oldest first. */
export async function historyFor(vid: string) {
  const [views, events] = await Promise.all([
    rows<{ ts: string; path: string; engagedMs: number; source: string; referrer: string | null; device: string; country: string | null; city: string | null }>(sql`
      select ts, path, engaged_ms as "engagedMs", source, referrer, device, country, city
      from analytics_pageviews where vid = ${vid} order by ts`),
    eventsFor([vid]),
  ]);
  return { views, events };
}

export async function leadsByVid(vids: string[]) {
  if (!vids.length) return [] as { id: number; name: string; visitorId: string }[];
  return rows<{ id: number; name: string; visitorId: string }>(sql`
    select id, name, visitor_id as "visitorId" from orders where visitor_id in (${sql.join(vids.map((v) => sql`${v}`), sql`, `)})`);
}

/** Interest summary from a history: projects and services viewed, CTAs clicked. */
export function summarize(views: { path: string }[], events: { type: string; label: string }[]) {
  const strip = (p: string) => p.replace(/^\/(en|fr)(?=\/|$)/, "") || "/";
  const paths = views.map((v) => strip(v.path));
  const uniq = <T,>(a: T[]) => [...new Set(a)];
  return {
    projects: uniq(paths.filter((p) => /^\/work\/[^/]+/.test(p)).map((p) => p.split("/")[2])),
    services: uniq([
      ...paths.filter((p) => p.startsWith("/services")).map(() => "Services page"),
      ...events.filter((e) => e.type === "service_interest").map((e) => e.label),
    ]),
    ctas: uniq(events.filter((e) => e.type === "click").map((e) => e.label.split(":")[0])),
    pages: uniq(paths),
  };
}
