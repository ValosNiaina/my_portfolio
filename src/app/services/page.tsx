import type { Metadata } from "next";
import { ServicesShop } from "@/components/services/ServicesShop";
import { RevealText } from "@/components/ui/RevealText";

export const metadata: Metadata = { title: "Services" };

export default function ServicesPage() {
  return (
    <>
      <section className="wrap pt-40 md:pt-52 pb-10">
        <p className="label mb-6">Services · fixed prices</p>
        <RevealText as="h1" lines={["Services", "& pricing"]} className="display" immediate delay={0.3} />
        <p className="lead text-[var(--muted)] mt-10 max-w-[38ch]">
          Pick one or more services, then send your order. I reply within 48 hours to confirm details and timing.
        </p>
      </section>
      <ServicesShop />
    </>
  );
}
