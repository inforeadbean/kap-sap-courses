import type { Metadata } from "next";
import Image from "next/image";
import { ArrowUpRight, CalendarDays, MapPin, Mic } from "lucide-react";
import { Reveal, Stagger } from "@/components/motion/primitives";
import { MkButton, mkButtonClass } from "@/components/marketing/mk-button";
import { SectionHead, SectionLabel } from "@/components/marketing/sections-program";
import { YouTubeCard } from "@/components/marketing/youtube-card";
import { brand, latestEvent, mediaVideos, partnerStories, pastEvents, speakingTopics } from "@/content/site";

export const metadata: Metadata = {
  title: "Events and media",
  description:
    "Bobby Singh on stage and on screen: contract food business events across North India, the Six Sigma Healthcare Excellence Awards 2024, and stories from Red Bean partners.",
  alternates: { canonical: "/events" },
};

/* Page rhythm: light hero, dark latest event, white past events, paper media, white partner stories, dark invite. */
export default function EventsPage() {
  return (
    <>
      {/* ───── Hero ───── */}
      <section className="bg-cream-50 pb-14 pt-28 sm:pb-16 sm:pt-36">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <Reveal>
            <SectionLabel>Events and media</SectionLabel>
            <h1 className="font-display mt-4 max-w-4xl text-[clamp(2.4rem,6vw,4.5rem)] font-bold leading-[1] tracking-[-0.035em] text-ink-950 text-balance">
              Meet Bobby Singh on stage, on screen and in the room.
            </h1>
            <p className="mt-6 max-w-2xl text-[17px] leading-relaxed text-ink-600">
              Business events for people who want to enter contract food, award nights, and the partners who built their own
              kitchen companies with Red Bean. Watch them here.
            </p>
          </Reveal>
        </div>
      </section>

      {/* ───── Latest event ───── */}
      <section className="bg-ink-950 py-16 text-white sm:py-20">
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-10 px-5 sm:px-8 lg:grid-cols-12 lg:items-center lg:gap-14">
          <Reveal className="lg:col-span-6">
            <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-ink-900">
              <Image src="/photos/community-group.webp" alt="Red Bean partners and students at an event" fill sizes="(min-width: 1024px) 45vw, 100vw" className="object-cover" />
            </div>
          </Reveal>
          <Reveal delay={0.06} className="lg:col-span-6">
            <SectionLabel dark>Latest event</SectionLabel>
            <h2 className="font-display mt-4 text-[clamp(2rem,4vw,3rem)] font-bold leading-[1.04] tracking-[-0.03em]">{latestEvent.title}</h2>
            <dl className="mt-6 grid grid-cols-1 gap-3 border-y border-white/15 py-5 text-[15px] sm:grid-cols-2">
              <div className="flex items-center gap-3">
                <CalendarDays className="size-5 shrink-0 text-bean-400" />
                <dt className="sr-only">Date</dt>
                <dd>{latestEvent.date}</dd>
              </div>
              <div className="flex items-center gap-3">
                <MapPin className="size-5 shrink-0 text-bean-400" />
                <dt className="sr-only">Place</dt>
                <dd>{latestEvent.place}</dd>
              </div>
            </dl>
            <p className="mt-6 text-[17px] leading-relaxed text-white/70">{latestEvent.body}</p>
            <p className="mt-4 text-[15px] text-white/50">Apply and our team will tell you about the next one.</p>
            <MkButton href="/apply" variant="light" className="mt-8 w-full sm:w-auto">
              Apply now <ArrowUpRight />
            </MkButton>
          </Reveal>
        </div>
      </section>

      {/* ───── Past events ───── */}
      <section className="bg-white py-16 sm:py-20 lg:py-24">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <SectionHead
            label="On stage"
            index="01"
            title="Keynotes and business programmes across North India."
            sub="Bobby Singh speaks to rooms full of caterers, hospitality professionals and first-time founders about building a contract food company."
          />
          <Stagger className="mt-10 grid grid-cols-1 gap-8 sm:mt-14 md:grid-cols-2 lg:grid-cols-3" gap={0.07}>
            {pastEvents.map((e) => (
              <article key={e.id}>
                <YouTubeCard id={e.id} title={e.title} />
                <h3 className="font-display mt-5 text-xl font-semibold tracking-tight text-ink-950">{e.title}</h3>
                <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[15px] text-ink-500">
                  <span className="inline-flex items-center gap-1.5">
                    <CalendarDays className="size-4" /> {e.date}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="size-4" /> {e.place}
                  </span>
                </p>
                <p className="mt-1 text-sm font-medium text-bean-700">{e.role}</p>
              </article>
            ))}
          </Stagger>
        </div>
      </section>

      {/* ───── Media ───── */}
      <section className="bg-cream-50 py-16 sm:py-20 lg:py-24">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <SectionHead
            label="Media"
            index="02"
            title="Awards, behind the scenes and inside the kitchens."
            sub="Short films from MD Sir’s YouTube channel about Red Bean’s work."
          />
          <Stagger className="mt-10 grid grid-cols-1 gap-x-8 gap-y-10 sm:mt-14 md:grid-cols-2" gap={0.07}>
            {mediaVideos.map((v) => (
              <article key={v.id}>
                <YouTubeCard id={v.id} title={v.title} />
                <h3 className="font-display mt-5 text-xl font-semibold tracking-tight text-ink-950">{v.title}</h3>
                <p className="mt-2 max-w-lg text-[15px] leading-relaxed text-ink-500">{v.body}</p>
              </article>
            ))}
          </Stagger>
        </div>
      </section>

      {/* ───── Partner stories ───── */}
      <section className="bg-white py-16 sm:py-20 lg:py-24">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <SectionHead
            label="Partner stories"
            index="03"
            title={
              <>
                People who now run their own kitchens. <span className="text-bean-600">In their own words.</span>
              </>
            }
            sub="Red Bean partners talk about where they started and what changed. Most videos are in Hindi."
          />
          <Stagger className="mt-10 grid grid-cols-1 gap-x-6 gap-y-10 sm:mt-14 sm:grid-cols-2 lg:grid-cols-3" gap={0.06}>
            {partnerStories.map((p) => (
              <article key={p.id}>
                <YouTubeCard id={p.id} title={`${p.name}: ${p.line}`} />
                <h3 className="font-display mt-4 text-lg font-semibold tracking-tight text-ink-950">{p.name}</h3>
                <p className="mt-1 text-[15px] leading-relaxed text-ink-500">{p.line}</p>
              </article>
            ))}
          </Stagger>
        </div>
      </section>

      {/* ───── Invite to speak ───── */}
      <section className="bg-ink-950 py-16 text-white sm:py-20 lg:py-24">
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-10 px-5 sm:px-8 lg:grid-cols-12 lg:gap-14">
          <Reveal className="lg:col-span-6">
            <SectionLabel dark>Invite Bobby Singh</SectionLabel>
            <h2 className="font-display mt-4 text-[clamp(2rem,4vw,3rem)] font-bold leading-[1.04] tracking-[-0.03em] text-balance">
              Planning an event, conference or workshop?
            </h2>
            <p className="mt-5 max-w-xl text-[17px] leading-relaxed text-white/65">
              He speaks at business events, hospital and hospitality conferences and entrepreneur meet-ups. Write to us with the
              date, city and audience.
            </p>
            <a href={`mailto:${brand.email}?subject=${encodeURIComponent("Speaking invitation for Bobby Singh")}`} className={mkButtonClass("primary", "lg", "mt-8 w-full sm:w-auto")}>
              Send an invitation <ArrowUpRight />
            </a>
          </Reveal>
          <Reveal delay={0.06} className="lg:col-span-6">
            <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-white/45">Topics he speaks on</h3>
            <ul className="mt-4 border-t border-white/15">
              {speakingTopics.map((t) => (
                <li key={t} className="flex items-center gap-4 border-b border-white/15 py-4 text-[17px]">
                  <Mic className="size-5 shrink-0 text-bean-400" />
                  {t}
                </li>
              ))}
            </ul>
          </Reveal>
        </div>
      </section>
    </>
  );
}
