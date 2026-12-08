import type { Metadata } from "next";
import { site } from "@/content/site";
import { RevealText } from "@/components/ui/RevealText";
import { Reveal } from "@/components/ui/Reveal";
import { Thumb } from "@/components/home/Work";
import { FinalCta } from "@/components/home/FinalCta";

export const metadata: Metadata = { title: "Work" };

export default function WorkPage() {
  return (
    <>
      <section className="wrap pt-40 md:pt-52 pb-16">
        <p className="label mb-6">Work · {site.projects.length} projects</p>
        <RevealText as="h1" lines={["Selected", "work"]} className="display" immediate delay={0.3} />
      </section>
      <section className="wrap pb-32 grid gap-x-8 gap-y-20 md:grid-cols-2">
        {site.projects.map((p, i) => (
          <Reveal key={p.slug} className={i % 2 ? "md:mt-40" : ""}>
            <article id={p.slug} className="group scroll-mt-28">
              <div className="overflow-hidden">
                <div className="transition-transform duration-[1.2s] ease-[cubic-bezier(.22,1,.36,1)] group-hover:scale-[1.04]">
                  <Thumb p={p} className="aspect-[4/5] w-full" />
                </div>
              </div>
              <div className="mt-5 flex justify-between gap-4 rule pt-4">
                <h2 className="h3">{p.title}</h2>
                <span className="label pt-2">{p.year}</span>
              </div>
              <p className="text-[var(--muted)]">{p.category}</p>
            </article>
          </Reveal>
        ))}
      </section>
      <FinalCta />
    </>
  );
}
