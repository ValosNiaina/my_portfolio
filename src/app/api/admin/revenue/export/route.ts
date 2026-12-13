import { NextResponse } from "next/server";
import { and, asc, eq, gte, lt } from "drizzle-orm";
import { getAdmin } from "@/lib/auth";
import { db, schema as s } from "@/db";
import { decimals, factor } from "@/lib/quote-core";
import { METHODS, yearMg } from "@/lib/revenue";

export const dynamic = "force-dynamic";

/** Spreadsheet-safe cell: quoted, and a leading = + - @ can't start a formula. */
const cell = (v: unknown) => {
  let x = v == null ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(x)) x = `'${x}`;
  return `"${x.replace(/"/g, '""')}"`;
};

/** Payments of one year as CSV (UTF-8), for the signed-in owner only. */
export async function GET(req: Request) {
  const admin = await getAdmin();
  if (!admin) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const y = Number(new URL(req.url).searchParams.get("year"));
  const year = Number.isInteger(y) && y >= 2000 && y <= yearMg() ? y : yearMg();
  const rows = await db().select({ p: s.payments, quote: s.quotes.number, ref: s.orders.ref }).from(s.payments)
    .leftJoin(s.quotes, eq(s.quotes.id, s.payments.quoteId)).leftJoin(s.orders, eq(s.orders.id, s.payments.orderId))
    .where(and(gte(s.payments.paidOn, `${year}-01-01`), lt(s.payments.paidOn, `${year + 1}-01-01`)))
    .orderBy(asc(s.payments.paidOn), asc(s.payments.id));
  const head = ["date", "client", "reference", "quote", "request", "method", "amount", "currency", "note"];
  const lines = rows.map(({ p, quote, ref }) => [
    p.paidOn, p.client, p.label, quote ?? "", ref ?? "", METHODS[p.method as keyof typeof METHODS] ?? p.method,
    (p.amount / factor(p.currency)).toFixed(decimals(p.currency)), p.currency, p.note,
  ].map(cell).join(","));
  const body = "﻿" + [head.join(","), ...lines].join("\r\n") + "\r\n";
  return new NextResponse(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="payments-${year}.csv"`,
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}
