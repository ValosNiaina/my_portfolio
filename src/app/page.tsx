import { Hero } from "@/components/home/Hero";
import { About } from "@/components/home/About";
import { Work } from "@/components/home/Work";
import { ServicesOverview } from "@/components/home/ServicesOverview";
import { Process } from "@/components/home/Process";
import { Toolkit } from "@/components/home/Toolkit";
import { Numbers } from "@/components/home/Numbers";
import { Availability } from "@/components/home/Availability";
import { Testimonials } from "@/components/home/Testimonials";
import { FinalCta } from "@/components/home/FinalCta";

export default function Home() {
  return (
    <>
      <Hero />
      <About />
      <Work />
      <ServicesOverview />
      <Process />
      <Toolkit />
      <Numbers />
      <Availability />
      <Testimonials />
      <FinalCta />
    </>
  );
}
