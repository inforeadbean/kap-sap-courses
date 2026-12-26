import type { Metadata } from "next";
import { CalendarDays, GraduationCap, Users, Video } from "lucide-react";
import { Reveal, SplitWords, Stagger } from "@/components/motion/primitives";
import { MkButton } from "@/components/marketing/mk-button";
import { SITE_ONLY } from "@/lib/site-only";
import { brand } from "@/content/site";
import { Curriculum, Pillars, SectionLabel } from "@/components/marketing/sections-program";
import { Benefits } from "@/components/marketing/sections-academy";
import { ApplySection, Faq, StickyApplyBar } from "@/components/marketing/sections-close";
import { AwardsStrip, SectorsGallery } from "@/components/marketing/photo-sections";
import { CourseIncludes } from "@/components/marketing/course-includes";

export const metadata: Metadata = {
  title: "CGR Food Contract Mastery Program",
  description:
    "A 52-week practical program by Bobby Singh on building a contract food business across corporate, hospital, institutional and industrial catering.",
};

const facts = [
  { icon: CalendarDays, k: "Duration", v: "52 weeks · 104 hours" },
  { icon: Video, k: "Format", v: "Live online + recordings" },
  { icon: Users, k: "Live class", v: "Every Sunday · 2 hours" },
  { icon: GraduationCap, k: "Outcome", v: "Verifiable certificate" },
];

export default function ProgramPage() {
  return (
    <>
      <section className="relative overflow-hidden bg-ink-950 pb-24 pt-40 text-white">
        <div className="relative mx-auto max-w-7xl px-5 sm:px-8">
          <Reveal>
            <SectionLabel dark>Flagship program · CMS Mastery</SectionLabel>
          </Reveal>
          <h1 className="font-display mt-6 max-w-4xl text-5xl font-bold leading-[0.95] tracking-tight sm:text-7xl">
            <SplitWords text="CGR Food Contract" />
            <br />
            <SplitWords text="Mastery Program" delay={0.25} wordClassName="text-bean-400" />
          </h1>
          <Reveal delay={0.5}>
            <p className="mt-6 max-w-2xl text-lg leading-relaxed text-white/60">
              A 52-week practical program on the Cost-plus Management System: how to price, win and run food contracts
              that generate cash, growth and royalty.
            </p>
            <div className="mt-10 flex flex-wrap gap-3">
              <MkButton href="#apply">Apply for CGR Workshop</MkButton>
              <MkButton href="#talk" variant="outlineLight">Talk to our team</MkButton>
            </div>
          </Reveal>
          <Stagger className="mt-16 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-white/10 bg-white/10 lg:grid-cols-4" delay={0.6}>
            {facts.map(({ icon: Icon, k, v }) => (
              <div key={k} className="h-full bg-ink-950/80 p-6 backdrop-blur">
                <Icon className="size-5 text-bean-400" />
                <div className="mt-4 text-xs uppercase tracking-[0.2em] text-white/40">{k}</div>
                <div className="font-display mt-1 text-lg font-semibold">{v}</div>
              </div>
            ))}
          </Stagger>
        </div>
      </section>

      <CourseIncludes />

      <SectorsGallery />

      <Pillars />
      <Curriculum />
      <Benefits />

      <section id="talk" className="bg-white py-28">
        <div className="mx-auto max-w-4xl px-6">
          <Reveal className="relative overflow-hidden rounded-2xl border border-line bg-cream-50 p-8 sm:p-12">
            <SectionLabel>Admissions</SectionLabel>
            <h2 className="font-display mt-5 text-3xl font-bold tracking-tight text-ink-900 sm:text-5xl">Next batch starts soon.</h2>
            <p className="mt-4 max-w-xl text-ink-400">
              Talk to our team. We listen to where your business is today, answer your questions and help you choose the
              right batch.
            </p>
            <div className="mt-10 flex flex-wrap gap-3">
              <MkButton href={`https://wa.me/${brand.whatsapp}`}>Talk to us on WhatsApp</MkButton>
              <MkButton href="#apply" variant="outline">Apply now</MkButton>
              {!SITE_ONLY && <MkButton href="/login" variant="outline">Already enrolled? Log in</MkButton>}
            </div>
          </Reveal>
        </div>
      </section>

      <AwardsStrip />
      <Faq />
      <ApplySection />
      <StickyApplyBar />
    </>
  );
}
