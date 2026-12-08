import Link from "next/link";
import { site } from "@/content/site";
import { Reveal } from "@/components/ui/Reveal";
import { RevealText } from "@/components/ui/RevealText";

export function Availability() {
  const a = site.availability;
  return (
    <section className="wrap py-20 md:py-28 rule" id="availability">
      <div className="grid gap-8 md:grid-cols-12 items-end">
        <div className="md:col-span-8">
          <p className="label mb-6 flex items-center gap-3">
            <span className="relative flex h-3 w-3">
              {a.available && <span className="absolute inset-0 rounded-full bg-[var(--accent)] animate-ping opacity-70" />}
              <span className={`relative h-3 w-3 rounded-full ${a.available ? "bg-[var(--accent)]" : "bg-[var(--muted)]"}`} />
            </span>
            Currently {a.available ? "available" : "booked"}
          </p>
          <RevealText lines={[a.label]} className="h3 md:text-[clamp(32px,4vw,64px)]" />
        </div>
        <Reveal className="md:col-span-4 md:text-right">
          <p className="text-[var(--muted)] mb-6">{a.detail}</p>
          <Link href="/contact" className="btn">Book a call <span aria-hidden>→</span></Link>
        </Reveal>
      </div>
    </section>
  );
}
