import type { Metadata } from "next";
import { site } from "@/content/site";
import { RevealText } from "@/components/ui/RevealText";
import { Reveal } from "@/components/ui/Reveal";
import { RollLink } from "@/components/ui/RollLink";
import { ContactForm } from "@/components/ContactForm";

export const metadata: Metadata = { title: "Contact" };

export default function ContactPage() {
  return (
    <section className="wrap pt-40 md:pt-52 pb-32">
      <p className="label mb-6">Contact</p>
      <RevealText as="h1" lines={["Let's start", "a project"]} className="display" immediate delay={0.3} />
      <div className="grid gap-16 md:grid-cols-12 mt-20 md:mt-32">
        <Reveal className="md:col-span-4 space-y-10">
          <div><p className="label mb-2">Email</p><RollLink href={`mailto:${site.email}`} className="text-[20px]">{site.email}</RollLink></div>
          <div><p className="label mb-2">Based in</p><p className="text-[20px]">{site.location}</p></div>
          <div>
            <p className="label mb-2">Socials</p>
            <ul>{site.socials.map((s) => <li key={s.label} className="text-[20px]"><RollLink href={s.href}>{s.label}</RollLink></li>)}</ul>
          </div>
        </Reveal>
        <Reveal className="md:col-span-7 md:col-start-6" delay={0.1}>
          <ContactForm />
        </Reveal>
      </div>
    </section>
  );
}
