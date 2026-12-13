import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getSetting } from "@/lib/data";
import { getDict } from "@/i18n/dictionaries";
import type { Locale } from "@/i18n/config";
import { pageMeta } from "@/lib/seo";
import { bookingOpen } from "@/lib/booking";
import { RevealText } from "@/components/ui/RevealText";
import { BookingWidget } from "@/components/BookingWidget";

export async function generateMetadata({ params }: PageProps<"/[locale]/book">): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  const b = getDict(locale).booking;
  return pageMeta(locale, "/book", { title: b.label, description: b.intro.replace("{n}", String((await getSetting("booking")).duration)), page: "book" });
}

/** Public "Book a call" page: exists only while booking is on and has opening hours. */
export default async function BookPage({ params }: PageProps<"/[locale]/book">) {
  const locale = (await params).locale as Locale;
  const cfg = await getSetting("booking");
  if (!bookingOpen(cfg)) notFound();
  const b = getDict(locale).booking;
  return (
    <section className="wrap pt-40 md:pt-52 pb-32">
      <p className="label mb-6">{b.label}</p>
      <RevealText as="h1" lines={b.title} className="display" immediate delay={0.3} />
      <p className="lead text-[var(--muted)] mt-10 max-w-[60ch]">{b.intro.replace("{n}", String(cfg.duration))}</p>
      <div className="mt-14 md:mt-20 max-w-[900px]"><BookingWidget duration={cfg.duration} /></div>
    </section>
  );
}
