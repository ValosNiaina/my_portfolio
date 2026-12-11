import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/db";

export type Bucket = "hour" | "day" | "week" | "month";
export type Totals = { views: number; visitors: number; sessions: number; engagedMs: number; avgEngagedMs: number };
export type Report = {
  range: { from: string; to: string; tz: string; bucket: Bucket };
  totals: Totals;
  previous: Totals;
  realtime: number;
  series: { t: string; views: number; visitors: number }[];
  pages: { key: string; views: number; visitors: number }[];
  sources: { key: string; visits: number }[];
  referrers: { key: string; source: string; visits: number }[];
  countries: { key: string; visitors: number }[];
  devices: { key: string; visitors: number }[];
  browsers: { key: string; visitors: number }[];
  firstSeen: string | null;
};

const SESSION_GAP = "30 minutes";

const rows = async <T,>(q: ReturnType<typeof sql>) => (await db().execute(q)) as unknown as T[];

async function totals(from: Date, to: Date): Promise<Totals> {
  const [r] = await rows<{ views: string; visitors: string; sessions: string; engaged: string }>(sql`
    with pv as (
      select visitor, ts, engaged_ms,
             lag(ts) over (partition by visitor order by ts) as prev
      from analytics_pageviews where ts >= ${from.toISOString()}::timestamptz and ts < ${to.toISOString()}::timestamptz
    )
    select count(*) as views,
           count(distinct visitor) as visitors,
           count(*) filter (where prev is null or ts - prev > interval '${sql.raw(SESSION_GAP)}') as sessions,
           coalesce(sum(engaged_ms), 0) as engaged
    from pv`);
  const views = Number(r.views), sessions = Number(r.sessions), engaged = Number(r.engaged);
  return { views, visitors: Number(r.visitors), sessions, engagedMs: engaged, avgEngagedMs: sessions ? Math.round(engaged / sessions) : 0 };
}

/** All numbers come from the analytics_pageviews table: nothing is estimated or generated. */
export async function report(from: Date, to: Date, tz: string, bucket: Bucket): Promise<Report> {
  const span = to.getTime() - from.getTime();
  const prevFrom = new Date(from.getTime() - span);
  const b = sql.raw(`'${bucket}'`);
  const step = sql.raw(`'1 ${bucket}'`);

  const [cur, prev, live, series, pages, sources, referrers, countries, devices, browsers, first] = await Promise.all([
    totals(from, to),
    totals(prevFrom, from),
    rows<{ n: string }>(sql`select count(distinct visitor) as n from analytics_pageviews where last_seen > now() - interval '5 minutes'`),
    rows<{ t: string; views: string; visitors: string }>(sql`
      with buckets as (
        select generate_series(date_trunc(${b}, ${from.toISOString()}::timestamptz at time zone ${tz}),
                               date_trunc(${b}, (${to.toISOString()}::timestamptz - interval '1 second') at time zone ${tz}),
                               ${step}::interval) as t
      ), agg as (
        select date_trunc(${b}, ts at time zone ${tz}) as t, count(*) as views, count(distinct visitor) as visitors
        from analytics_pageviews where ts >= ${from.toISOString()}::timestamptz and ts < ${to.toISOString()}::timestamptz group by 1
      )
      select to_char(buckets.t, 'YYYY-MM-DD"T"HH24:MI:SS') as t, coalesce(agg.views, 0) as views, coalesce(agg.visitors, 0) as visitors
      from buckets left join agg using (t) order by buckets.t`),
    rows<{ key: string; views: string; visitors: string }>(sql`
      select path as key, count(*) as views, count(distinct visitor) as visitors
      from analytics_pageviews where ts >= ${from.toISOString()}::timestamptz and ts < ${to.toISOString()}::timestamptz group by path order by views desc limit 12`),
    rows<{ key: string; visits: string }>(sql`
      select source as key, count(*) as visits from analytics_pageviews
      where ts >= ${from.toISOString()}::timestamptz and ts < ${to.toISOString()}::timestamptz and source <> 'internal' group by source order by visits desc`),
    rows<{ key: string; source: string; visits: string }>(sql`
      select referrer as key, min(source) as source, count(*) as visits from analytics_pageviews
      where ts >= ${from.toISOString()}::timestamptz and ts < ${to.toISOString()}::timestamptz and referrer is not null group by referrer order by visits desc limit 10`),
    rows<{ key: string; visitors: string }>(sql`
      select coalesce(country, '??') as key, count(distinct visitor) as visitors from analytics_pageviews
      where ts >= ${from.toISOString()}::timestamptz and ts < ${to.toISOString()}::timestamptz group by 1 order by visitors desc limit 12`),
    rows<{ key: string; visitors: string }>(sql`
      select device as key, count(distinct visitor) as visitors from analytics_pageviews
      where ts >= ${from.toISOString()}::timestamptz and ts < ${to.toISOString()}::timestamptz group by 1 order by visitors desc`),
    rows<{ key: string; visitors: string }>(sql`
      select browser as key, count(distinct visitor) as visitors from analytics_pageviews
      where ts >= ${from.toISOString()}::timestamptz and ts < ${to.toISOString()}::timestamptz group by 1 order by visitors desc limit 8`),
    rows<{ t: string | null }>(sql`select min(ts)::text as t from analytics_pageviews`),
  ]);
  const n = (v: string) => Number(v);
  return {
    range: { from: from.toISOString(), to: to.toISOString(), tz, bucket },
    totals: cur,
    previous: prev,
    realtime: n(live[0]?.n ?? "0"),
    series: series.map((r) => ({ t: r.t, views: n(r.views), visitors: n(r.visitors) })),
    pages: pages.map((r) => ({ key: r.key, views: n(r.views), visitors: n(r.visitors) })),
    sources: sources.map((r) => ({ key: r.key, visits: n(r.visits) })),
    referrers: referrers.map((r) => ({ key: r.key, source: r.source, visits: n(r.visits) })),
    countries: countries.map((r) => ({ key: r.key, visitors: n(r.visitors) })),
    devices: devices.map((r) => ({ key: r.key, visitors: n(r.visitors) })),
    browsers: browsers.map((r) => ({ key: r.key, visitors: n(r.visitors) })),
    firstSeen: first[0]?.t ?? null,
  };
}
