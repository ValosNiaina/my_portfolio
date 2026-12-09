"use client";
import Link from "next/link";
import { useHref, useSite } from "@/components/providers/SiteProvider";
import { Reveal } from "@/components/ui/Reveal";
import { RevealText } from "@/components/ui/RevealText";

export function availabilityText(
  a: { status: "available" | "busy" | "unavailable"; month: number | null; year: number | null; messageEn: string; messageFr: string },
  locale: "en" | "fr",
  t: { bookingFrom: string; defaults: Record<string, string> },
  months: string[],
) {
  const message = (locale === "fr" ? a.messageFr : a.messageEn) || (locale === "fr" ? a.messageEn : a.messageFr) || t.defaults[a.status];
  const date = a.month && a.year ? `${months[a.month - 1]} ${a.year}` : a.year ? String(a.year) : "";
  return { message, booking: date && a.status !== "unavailable" ? `${t.bookingFrom} ${date}` : "" };
}

const dot = { available: "bg-[var(--accent)]", busy: "bg-[#ffb13d]", unavailable: "bg-[var(--muted)]" };

export function Availability() {
  const { t, data, locale } = useSite();
  const href = useHref();
  const a = data.availability;
  const { message, booking } = availabilityText(a, locale, t.availability, t.months);
  return (
    <section className="wrap py-20 md:py-28 rule" id="availability">
      <div className="grid gap-8 md:grid-cols-12 items-end">
        <div className="md:col-span-8">
          <p className="label mb-6 flex items-center gap-3">
            <span className="relative flex h-3 w-3">
              {a.status === "available" && <span className="absolute inset-0 rounded-full bg-[var(--accent)] animate-ping opacity-70" />}
              <span className={`relative h-3 w-3 rounded-full ${dot[a.status]}`} />
            </span>
            {t.availability.label[a.status]}
          </p>
          <RevealText lines={[message]} className="h3 md:text-[clamp(32px,4vw,64px)]" />
        </div>
        <Reveal className="md:col-span-4 md:text-right">
          {booking && <p className="text-[var(--muted)] mb-6">{booking}</p>}
          {a.status !== "unavailable" && (
            <Link href={href("/order")} className="btn">{t.availability.cta} <span aria-hidden>→</span></Link>
          )}
        </Reveal>
      </div>
    </section>
  );
}
