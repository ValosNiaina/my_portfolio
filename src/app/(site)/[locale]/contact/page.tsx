import { pageMeta } from "@/lib/seo";
import type { Metadata } from "next";
import Link from "next/link";
import { getSetting } from "@/lib/data";
import { getDict } from "@/i18n/dictionaries";
import type { Locale } from "@/i18n/config";
import { waLink } from "@/lib/format";
import { RevealText } from "@/components/ui/RevealText";
import { Reveal } from "@/components/ui/Reveal";
import { RollLink } from "@/components/ui/RollLink";
import { ContactForm } from "@/components/ContactForm";
import { bookingOpen } from "@/lib/booking";

export async function generateMetadata({ params }: PageProps<"/[locale]/contact">): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  return pageMeta(locale, "/contact", { title: getDict(locale).nav.contact, description: getDict(locale).seo.contact, page: "contact" });
}

export default async function ContactPage({ params }: PageProps<"/[locale]/contact">) {
  const locale = (await params).locale as Locale;
  const t = getDict(locale);
  const [profile, socials, booking] = await Promise.all([getSetting("profile"), getSetting("socials"), getSetting("booking")]);
  const links = [
    socials.upwork && { label: "Upwork", href: socials.upwork },
    socials.whatsapp && { label: "WhatsApp", href: waLink(socials.whatsapp) },
    socials.linkedin && { label: "LinkedIn", href: socials.linkedin },
  ].filter(Boolean) as { label: string; href: string }[];
  return (
    <section className="wrap pt-40 md:pt-52 pb-32">
      <p className="label mb-6">{t.contact.label}</p>
      <RevealText as="h1" lines={t.contact.title} className="display" immediate delay={0.3} />

      <Reveal className="mt-16 md:mt-24 bg-[var(--bg-2)] p-8 md:p-12 grid gap-6 md:grid-cols-12 items-center">
        <div className="md:col-span-8">
          <p className="h3 mb-2">{t.contact.orderTitle}</p>
          <p className="text-[var(--muted)]">{t.contact.orderText}</p>
        </div>
        <div className="md:col-span-4 md:justify-self-end">
          <Link href={`/${locale}/order`} className="btn btn-solid">{t.nav.order} →</Link>
        </div>
      </Reveal>

      {bookingOpen(booking) && (
        <Reveal className="mt-6 border border-[var(--line)] p-8 md:p-12 grid gap-6 md:grid-cols-12 items-center">
          <div className="md:col-span-8" data-testid="contact-booking">
            <p className="h3 mb-2">{t.booking.cta.title}</p>
            <p className="text-[var(--muted)]">{t.booking.cta.text.replace("{n}", String(booking.duration))}</p>
          </div>
          <div className="md:col-span-4 md:justify-self-end">
            <Link href={`/${locale}/book`} className="btn">{t.booking.cta.button} →</Link>
          </div>
        </Reveal>
      )}

      <div className="grid gap-16 md:grid-cols-12 mt-20 md:mt-28">
        <Reveal className="md:col-span-4 space-y-10">
          <div><p className="label mb-2">{t.contact.email}</p><RollLink href={`mailto:${profile.email}`} className="text-[18px] break-all">{profile.email}</RollLink></div>
          <div><p className="label mb-2">{t.contact.based}</p><p className="text-[20px]">{profile.location}</p></div>
          <div><p className="label mb-2">{t.contact.languages}</p><p className="text-[20px]">{t.contact.languagesValue}</p></div>
          {links.length > 0 && (
            <div>
              <p className="label mb-2">{t.contact.socials}</p>
              <ul>{links.map((s) => <li key={s.label} className="text-[20px]"><RollLink href={s.href}>{s.label}</RollLink></li>)}</ul>
            </div>
          )}
          {socials.whatsapp && (
            <a href={waLink(socials.whatsapp)} target="_blank" rel="noopener noreferrer" className="btn">{t.contact.whatsapp} ↗</a>
          )}
        </Reveal>
        <Reveal className="md:col-span-7 md:col-start-6" delay={0.1}>
          <ContactForm />
        </Reveal>
      </div>
    </section>
  );
}
