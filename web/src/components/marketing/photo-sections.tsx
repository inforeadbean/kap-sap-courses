"use client";

import Image from "next/image";
import { Building2, Factory, GraduationCap, HeartPulse } from "lucide-react";
import { Marquee, Reveal } from "@/components/motion/primitives";
import { SectionHead } from "./sections-program";
import { cn } from "@/lib/utils";

/**
 * Real photos from Red Bean Hospitality (redbeanhospitality.com), stored in /public/photos.
 * Swap or add files there; keep alt text descriptive.
 */

const SECTORS = [
  { src: "/photos/sector-hospitals.webp", title: "Hospitals", body: "Patient meals, staff canteens and NABH-ready kitchens.", icon: HeartPulse },
  { src: "/photos/sector-corporate.webp", title: "Corporate", body: "Cafeterias for IT parks, offices and campuses.", icon: Building2 },
  { src: "/photos/sector-institutions.webp", title: "Institutions", body: "Schools, colleges, hostels and training centres.", icon: GraduationCap },
  { src: "/photos/sector-industries.webp", title: "Industries", body: "High-volume canteens for plants and factories.", icon: Factory },
];

/** Four sector cards with real photos. Phones swipe sideways; bigger screens get a grid. */
export function SectorsGallery({ heading = true }: { heading?: boolean }) {
  return (
    <section className="bg-white py-16 sm:py-20 lg:py-24">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        {heading && (
          <SectionHead
            label="Four sectors"
            title="One playbook, four markets that eat every day."
            sub="Demand that never stops: patients, employees, students and factory shifts all need meals, every single day."
          />
        )}
      </div>

      <Reveal delay={0.1} className="mx-auto mt-12 max-w-7xl sm:mt-14 sm:px-6">
        <ul className="flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-2 [scrollbar-width:none] sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-4 [&::-webkit-scrollbar]:hidden">
          {SECTORS.map(({ src, title, body, icon: Icon }, i) => (
            <li key={title} className="w-[78%] shrink-0 snap-start sm:w-auto">
              <article className="group relative h-full overflow-hidden rounded-2xl bg-ink-900 text-white">
                <div className="relative aspect-[3/4] overflow-hidden">
                  <Image
                    src={src}
                    alt={`${title} food service by Red Bean Hospitality`}
                    fill
                    sizes="(min-width: 1024px) 270px, (min-width: 640px) 45vw, 78vw"
                    className="object-cover transition-transform duration-[1.2s] ease-[cubic-bezier(.16,1,.3,1)] group-hover:scale-110"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-ink-950 via-ink-950/35 to-transparent" />
                </div>
                <span className="absolute right-4 top-4 rounded-full bg-black/35 px-2.5 py-1 font-mono text-xs text-white/80 backdrop-blur">0{i + 1}</span>
                <div className="absolute inset-x-0 bottom-0 p-5 sm:p-6">
                  <span className="grid size-10 place-items-center rounded-xl bg-bean-600 shadow-lg transition-transform duration-500 group-hover:-rotate-6">
                    <Icon className="size-5" />
                  </span>
                  <h3 className="font-display mt-3 text-2xl font-semibold">{title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-white/75">{body}</p>
                </div>
              </article>
            </li>
          ))}
        </ul>
      </Reveal>
    </section>
  );
}

const AWARDS = [1, 2, 3, 4, 5, 6].map((n) => `/photos/award-${n}.webp`);

/** Moving strip of award moments; colour comes up on hover. */
export function AwardsMarquee({ dark = false }: { dark?: boolean }) {
  return (
    <Marquee duration={50} className="gap-4 sm:gap-5">
      {AWARDS.map((src, i) => (
        <div key={src} className="group relative h-44 w-[17rem] shrink-0 overflow-hidden rounded-2xl sm:h-60 sm:w-[28rem]">
          <Image
            src={src}
            alt={`Red Bean Hospitality award ceremony ${i + 1}`}
            fill
            sizes="(min-width: 640px) 448px, 272px"
            className="object-cover grayscale-[50%] transition-all duration-700 group-hover:scale-105 group-hover:grayscale-0"
          />
          <div className={cn("absolute inset-0 ring-1 ring-inset", dark ? "ring-white/10" : "ring-black/5")} />
        </div>
      ))}
    </Marquee>
  );
}

/** Awards as a section of its own (program page). */
export function AwardsStrip() {
  return (
    <section aria-label="Awards and recognition" className="overflow-hidden bg-white py-20 sm:py-24">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <SectionHead
          label="Recognition"
          title="Recognised on national stages."
          sub="Red Bean Hospitality has been honoured for its work in contract food services across India."
        />
      </div>
      <div className="mt-12">
        <AwardsMarquee />
      </div>
    </section>
  );
}
