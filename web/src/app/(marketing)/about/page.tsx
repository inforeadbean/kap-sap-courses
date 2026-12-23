import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Mail, MapPin, Phone } from "lucide-react";
import { Reveal, Stagger } from "@/components/motion/primitives";
import { MkButton } from "@/components/marketing/mk-button";
import { AwardsMarquee } from "@/components/marketing/photo-sections";
import { SectionHead, SectionLabel } from "@/components/marketing/sections-program";
import { YouTubeCard } from "@/components/marketing/youtube-card";
import { aboutIntroVideo, aboutTimeline, awardVideo, brand, expertise, office, redbeanNumbers, redbeanProcess, redbeanServices } from "@/content/site";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "About Bobby Singh and Red Bean Hospitality",
  description:
    "Bobby Singh, MD of Red Bean Hospitality: 20+ years in contract food, 350+ success stories and a Shark Tank India alumnus. Red Bean runs kitchens and cafés for hospitals, schools, offices and factories across India since 2005.",
  alternates: { canonical: "/about" },
};

const SERVICE_PHOTOS = ["/photos/sector-hospitals.webp", "/photos/sector-institutions.webp", "/photos/sector-corporate.webp", "/photos/sector-industries.webp"];

const CREDENTIALS = ["20+ years in contract food", "350+ success stories", "Shark Tank India alumnus"];

/* Page rhythm: light hero, white story, paper expertise, dark Red Bean, white process, paper awards, white contact. */
export default function AboutPage() {
  return (
    <>
      {/* ───── Hero ───── */}
      <section className="bg-cream-50 pb-16 pt-28 sm:pb-20 sm:pt-36 lg:pb-24">
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-10 px-5 sm:px-8 lg:grid-cols-12 lg:items-center lg:gap-14">
          <Reveal className="lg:col-span-7">
            <SectionLabel>About</SectionLabel>
            <h1 className="font-display mt-4 text-[clamp(2.6rem,6.5vw,5rem)] font-bold leading-[0.98] tracking-[-0.035em] text-ink-950">
              Bobby Singh
            </h1>
            <p className="font-display mt-4 text-xl font-semibold tracking-tight text-ink-700 sm:text-2xl">
              Business coach for contract food entrepreneurs · MD, {brand.company}
            </p>
            <p className="mt-6 max-w-2xl text-[17px] leading-relaxed text-ink-600">
              For more than twenty years he has run kitchens and cafés for hospitals, colleges, offices and factories, from
              Srinagar to Chennai. Today he teaches others to build the same kind of company: how to win a kitchen contract,
              price it honestly, run it well and grow it.
            </p>
            <ul className="mt-8 flex flex-wrap gap-2">
              {CREDENTIALS.map((c) => (
                <li key={c} className="rounded-full border border-ink-950/15 bg-white px-4 py-2 text-sm font-medium text-ink-800">
                  {c}
                </li>
              ))}
            </ul>
            <div className="mt-10 flex flex-col gap-3 sm:flex-row">
              <MkButton href="/apply">
                Learn with him: Apply now <ArrowUpRight />
              </MkButton>
              <MkButton href="/events" variant="outline">
                Events and media
              </MkButton>
            </div>
          </Reveal>

          <Reveal delay={0.08} className="lg:col-span-5">
            <figure className="mx-auto max-w-md lg:max-w-none">
              <div className="relative aspect-[4/5] overflow-hidden rounded-2xl bg-ink-900">
                <Image
                  src="/photos/md-bobby-singh-full.webp"
                  alt={`${brand.coach}, MD of ${brand.company}`}
                  fill
                  priority
                  sizes="(min-width: 1280px) 480px, (min-width: 1024px) 38vw, 448px"
                  className="object-cover object-[50%_20%]"
                />
              </div>
              <figcaption className="mt-4 flex items-center justify-between gap-4 border-t border-ink-950/15 pt-4 text-sm text-ink-500">
                <span>{brand.coach}</span>
                <span className="text-xs uppercase tracking-[0.14em]">Since 2005</span>
              </figcaption>
            </figure>
          </Reveal>
        </div>
      </section>

      {/* ───── Story ───── */}
      <section className="bg-white py-16 sm:py-20 lg:py-24">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <SectionHead
            label="His story"
            index="01"
            title={
              <>
                Twenty years of feeding India’s hospitals, offices and factories.{" "}
                <span className="text-bean-600">Now he teaches it.</span>
              </>
            }
            sub="Hear it from him first. Then the milestones that turned one kitchen company into a coaching movement."
          />
          <div className="mt-10 grid grid-cols-1 gap-10 sm:mt-14 lg:grid-cols-12 lg:gap-14">
            <Reveal className="lg:col-span-6">
              <YouTubeCard id={aboutIntroVideo.id} title={aboutIntroVideo.title} />
              <p className="mt-3 text-sm text-ink-500">{aboutIntroVideo.title}</p>
            </Reveal>
            <Stagger className="lg:col-span-6" gap={0.06}>
              {aboutTimeline.map((t) => (
                <div key={t.title} className="grid grid-cols-1 gap-1 border-t border-ink-950/15 py-5 sm:grid-cols-[8rem_1fr] sm:gap-4">
                  <span className="font-display text-lg font-bold tracking-tight text-bean-600">{t.year}</span>
                  <span>
                    <span className="font-display block text-lg font-semibold tracking-tight text-ink-950">{t.title}</span>
                    <span className="mt-1 block text-[15px] leading-relaxed text-ink-500">{t.body}</span>
                  </span>
                </div>
              ))}
            </Stagger>
          </div>
        </div>
      </section>

      {/* ───── Expertise ───── */}
      <section className="bg-cream-50 py-16 sm:py-20 lg:py-24">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <SectionHead
            label="What he knows best"
            index="02"
            title="The whole business, from the first site visit to the tenth kitchen."
            sub="These are the skills behind every Red Bean kitchen, and the ones the program passes on to you."
          />
          <Stagger className="mt-10 grid grid-cols-1 sm:mt-14 sm:grid-cols-2 lg:grid-cols-4" gap={0.05}>
            {expertise.map((e, i) => (
              <div
                key={e.title}
                className={cn("h-full border-t border-ink-950/15 py-6 sm:pr-6", i % 2 === 1 && "sm:border-l sm:pl-6", i % 4 !== 0 && "lg:border-l lg:pl-6", i % 4 === 0 && "lg:border-l-0 lg:pl-0")}
              >
                <span className="font-mono text-xs text-ink-400">{String(i + 1).padStart(2, "0")}</span>
                <h3 className="font-display mt-3 text-lg font-semibold tracking-tight text-ink-950 sm:text-xl">{e.title}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-ink-500">{e.body}</p>
              </div>
            ))}
          </Stagger>
        </div>
      </section>

      {/* ───── Red Bean Hospitality ───── */}
      <section className="bg-ink-950 py-16 text-white sm:py-20 lg:py-24">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <SectionHead
            dark
            label={brand.company}
            index="03"
            title={
              <>
                A pan-India contract kitchen and café company. <span className="text-bean-400">The school behind the program.</span>
              </>
            }
            sub="Red Bean runs in-house kitchens and cafés on the cost-plus model: clients see the real cost, pay an agreed fee on top, and usually spend less than before while eating better."
          />

          <Stagger className="mt-10 grid grid-cols-2 border-t border-white/15 sm:mt-14 lg:grid-cols-4" gap={0.05}>
            {redbeanNumbers.map((n, i) => (
              <div key={n.label} className={cn("border-b border-white/15 py-6 pr-4", i % 2 === 1 && "border-l border-white/15 pl-5", i >= 1 && "lg:border-l lg:pl-6", i >= 2 && "lg:border-b-0")}>
                <div className="font-display text-[clamp(2rem,4vw,3rem)] font-bold leading-none tracking-[-0.03em]">{n.value}</div>
                <div className="mt-2 text-sm text-white/60">{n.label}</div>
              </div>
            ))}
          </Stagger>

          <Stagger className="mt-12 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4" gap={0.06}>
            {redbeanServices.map((s, i) => (
              <article key={s.title} className="h-full overflow-hidden rounded-2xl bg-white/[0.04] ring-1 ring-inset ring-white/10">
                <div className="relative aspect-[4/3]">
                  <Image src={SERVICE_PHOTOS[i]} alt={`Red Bean ${s.title.toLowerCase()} kitchen`} fill sizes="(min-width: 1024px) 22vw, (min-width: 640px) 45vw, 100vw" className="object-cover" />
                </div>
                <div className="p-5">
                  <h3 className="font-display text-lg font-semibold tracking-tight">{s.title}</h3>
                  <p className="mt-2 text-[15px] leading-relaxed text-white/60">{s.body}</p>
                </div>
              </article>
            ))}
          </Stagger>
        </div>
      </section>

      {/* ───── How Red Bean works ───── */}
      <section className="bg-white py-16 sm:py-20 lg:py-24">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <SectionHead
            label="How a Red Bean kitchen starts"
            index="04"
            title="Six steps from the first visit to the monthly report."
            sub="The same process you learn in Kitchen Auto Pilot, used on real client kitchens every month."
          />
          <Stagger className="mt-10 grid grid-cols-1 sm:mt-14 sm:grid-cols-2 lg:grid-cols-3" gap={0.06}>
            {redbeanProcess.map((p, i) => (
              <div
                key={p.title}
                className={cn("h-full border-t border-ink-950/15 py-6 sm:pr-8", i % 2 === 1 && "sm:border-l sm:pl-8", i % 3 !== 0 && "lg:border-l lg:pl-8", i % 3 === 0 && "lg:border-l-0 lg:pl-0")}
              >
                <span className="font-display text-sm font-bold text-bean-600">{String(i + 1).padStart(2, "0")}</span>
                <h3 className="font-display mt-3 text-xl font-semibold tracking-tight text-ink-950">{p.title}</h3>
                <p className="mt-2 max-w-xs text-[15px] leading-relaxed text-ink-500">{p.body}</p>
              </div>
            ))}
          </Stagger>
        </div>
      </section>

      {/* ───── Recognition ───── */}
      <section className="overflow-hidden bg-cream-50 py-16 sm:py-20 lg:py-24">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <SectionHead
            label="Recognition"
            index="05"
            title="Three awards at the Six Sigma Healthcare Excellence Awards 2024."
            sub="Bobby Singh and Red Bean were honoured for their work in hospital food services. Red Bean is also listed as Best Hospitality Provider of the Year 2026."
          />
          <div className="mt-10 grid grid-cols-1 gap-8 sm:mt-14 lg:grid-cols-12 lg:items-center lg:gap-14">
            <Reveal className="lg:col-span-7">
              <YouTubeCard id={awardVideo.id} title={awardVideo.title} />
            </Reveal>
            <Reveal delay={0.06} className="lg:col-span-5">
              <p className="font-display text-[clamp(1.4rem,2.4vw,1.9rem)] font-semibold leading-snug tracking-[-0.02em] text-ink-950 text-balance">
                Mr. Bobby Singh honoured with three prestigious awards at the Six Sigma Healthcare Excellence Awards 2024.
              </p>
              <p className="mt-4 text-sm text-ink-500">Watch the moment on stage, from MD Sir’s YouTube channel.</p>
            </Reveal>
          </div>
        </div>
        <div className="mt-14">
          <AwardsMarquee />
        </div>
      </section>

      {/* ───── Contact ───── */}
      <section id="contact" className="bg-white py-16 sm:py-20 lg:py-24">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <SectionHead label="Visit or write" index="06" title="Red Bean head office, Mohali." sub="For the program, apply online and our team will call you. For anything else, write or call the office." />
          <div className="mt-10 grid grid-cols-1 border-t border-ink-950/15 sm:mt-14 md:grid-cols-3">
            <a href={office.mapsUrl} target="_blank" rel="noopener noreferrer" className="group flex gap-4 border-b border-ink-950/15 py-6 md:border-b-0 md:pr-8">
              <MapPin className="mt-0.5 size-5 shrink-0 text-bean-600" />
              <span>
                <span className="block font-semibold text-ink-950">{office.company}</span>
                <span className="mt-1 block text-[15px] leading-relaxed text-ink-500 group-hover:text-ink-800">{office.address}</span>
              </span>
            </a>
            <a href={`mailto:${brand.email}`} className="group flex gap-4 border-b border-ink-950/15 py-6 md:border-b-0 md:border-l md:px-8">
              <Mail className="mt-0.5 size-5 shrink-0 text-bean-600" />
              <span>
                <span className="block font-semibold text-ink-950">Email</span>
                <span className="mt-1 block break-all text-[15px] text-ink-500 group-hover:text-ink-800">{brand.email}</span>
              </span>
            </a>
            <a href={`tel:${office.phone.replace(/\s/g, "")}`} className="group flex gap-4 py-6 md:border-l md:pl-8">
              <Phone className="mt-0.5 size-5 shrink-0 text-bean-600" />
              <span>
                <span className="block font-semibold text-ink-950">Office</span>
                <span className="mt-1 block text-[15px] text-ink-500 group-hover:text-ink-800">{office.phone}</span>
              </span>
            </a>
          </div>
          <Reveal className="mt-6 flex flex-col gap-4 border-t border-ink-950/15 pt-8 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[15px] text-ink-500">
              Want to see him live? <Link href="/events" className="font-medium text-bean-700 underline underline-offset-4">See events and media</Link>
            </p>
            <MkButton href="/apply" className="w-full sm:w-auto">
              Apply for the program <ArrowUpRight />
            </MkButton>
          </Reveal>
        </div>
      </section>
    </>
  );
}
