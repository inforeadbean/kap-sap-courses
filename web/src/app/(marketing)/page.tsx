import { Hero } from "@/components/marketing/hero";
import { Curriculum, Pillars, Stats } from "@/components/marketing/sections-program";
import { Benefits, Coach } from "@/components/marketing/sections-academy";
import { ApplySection, Faq } from "@/components/marketing/sections-close";
import { AwardsStrip, SectorsGallery } from "@/components/marketing/photo-sections";

export default function HomePage() {
  return (
    <>
      <Hero />
      <Stats />
      <Pillars />
      <SectorsGallery />
      <Curriculum />
      <Benefits />
      <Coach />
      <AwardsStrip />
      <Faq />
      <ApplySection />
    </>
  );
}
