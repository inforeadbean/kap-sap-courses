import { Hero } from "@/components/marketing/hero";
import { Curriculum, Pillars } from "@/components/marketing/sections-program";
import { Benefits, Coach } from "@/components/marketing/sections-academy";
import { ApplySection, Faq, HowItWorks, StickyApplyBar, WhoFor } from "@/components/marketing/sections-close";
import { SectorsGallery } from "@/components/marketing/photo-sections";

/* Page rhythm: dark hero, light framework and sectors, dark curriculum, light benefits,
   dark coach, light joining steps / fit / FAQ, then the dark apply card. */
export default function HomePage() {
  return (
    <>
      <Hero />
      <Pillars />
      <SectorsGallery />
      <Curriculum />
      <Benefits />
      <Coach />
      <HowItWorks />
      <WhoFor />
      <Faq />
      <ApplySection />
      <StickyApplyBar />
    </>
  );
}
