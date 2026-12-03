"use client";

import Image from "next/image";
import { CalendarCheck, Check, Compass, Crown, Flame, GraduationCap, LayoutDashboard, Megaphone, Radio, Sparkles, Video, type LucideIcon } from "lucide-react";

import { Reveal, Spotlight, Stagger } from "@/components/motion/primitives";
import { benefits, brand } from "@/content/site";
import { SectionHead } from "./sections-program";
import { AwardsMarquee } from "./photo-sections";
import { cn } from "@/lib/utils";

const iconMap: Record<string, LucideIcon> = { Radio, Crown, Compass, LayoutDashboard, Megaphone, CalendarCheck, Flame, GraduationCap };

/* ───────────── Benefits bento ───────────── */
export function Benefits() {
  const mentor = benefits.find((b) => b.icon === "Crown");
  const live = benefits.find((b) => b.icon === "Radio");
  const rest = benefits.filter((b) => b !== mentor && b !== live);

  return (
    <section className="bg-cream-50 py-16 sm:py-20 lg:py-24">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <SectionHead
          label="Everything included"
          title={
            <>
              Not just a course. <span className="text-bean-600">A team behind your business.</span>
            </>
          }
          sub="Live teaching, direct mentorship and the tools to run your sites, all in one program."
        />

        <div className="mt-12 grid grid-cols-2 gap-3 sm:mt-16 sm:gap-4 lg:grid-cols-4">
          {/* Mentorship: tall photo card */}
          {mentor && (
            <Reveal className="relative col-span-2 min-h-[22rem] overflow-hidden rounded-2xl bg-ink-950 text-white sm:min-h-[26rem] lg:row-span-2">
              <Image
                src="/photos/md-training.webp"
                alt={`${brand.coach} teaching a full hall of food entrepreneurs`}
                fill
                sizes="(min-width: 1024px) 560px, (min-width: 640px) 90vw, 100vw"
                className="object-cover object-[50%_30%] transition-transform duration-[1.2s] ease-[cubic-bezier(.16,1,.3,1)] hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-ink-950 via-ink-950/55 to-ink-950/10" />
              <div className="absolute inset-x-0 bottom-0 p-6 sm:p-8">
                <span className="inline-flex items-center gap-2 rounded-full bg-bean-600 px-3 py-1 text-xs font-semibold">
                  <Crown className="size-3.5" /> Direct mentorship
                </span>
                <h3 className="font-display mt-4 text-3xl font-bold tracking-tight sm:text-4xl">{mentor.title}</h3>
                <p className="mt-2 max-w-md text-white/75">{mentor.body}</p>
              </div>
            </Reveal>
          )}

          {/* Live classes: a small class card mock */}
          {live && (
            <Reveal delay={0.08} className="col-span-2 overflow-hidden rounded-2xl border border-ink-800 bg-ink-950 p-6 text-white sm:p-7">
              <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
                <div className="flex-1">
                  <span className="grid size-12 place-items-center rounded-2xl bg-bean-600">
                    <Radio className="size-5" />
                  </span>
                  <h3 className="font-display mt-5 text-2xl font-semibold tracking-tight">{live.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-white/60">{live.body}</p>
                </div>
                <div aria-hidden className="w-full rounded-2xl border border-white/10 bg-white/[0.04] p-4 sm:w-60">
                  <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-bean-400">
                    <span className="size-1.5 rounded-full bg-bean-500" /> Live now
                  </div>
                  <div className="font-display mt-2 text-sm font-semibold leading-snug">Costing your first hospital contract</div>
                  <div className="mt-1 text-xs text-white/45">Thu · 7:00 PM IST · 90 min</div>
                  <div className="mt-4 flex items-center justify-between">
                    <div className="flex -space-x-2">
                      {["BS", "RK", "AP", "+38"].map((n) => (
                        <span key={n} className="grid size-7 place-items-center rounded-full border-2 border-ink-950 bg-ink-700 text-[9px] font-semibold">
                          {n}
                        </span>
                      ))}
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1.5 text-[11px] font-semibold text-ink-900">
                      <Video className="size-3" /> Join
                    </span>
                  </div>
                </div>
              </div>
            </Reveal>
          )}

          {rest.map((b, i) => {
            const Icon = iconMap[b.icon] ?? Sparkles;
            return (
              <Reveal key={b.title} delay={0.04 * i} className="h-full">
                <Spotlight
                  className="group h-full rounded-2xl border border-line bg-white p-4 transition-all sm:p-6 duration-500 hover:-translate-y-1 hover:shadow-[0_30px_60px_-30px_rgb(224_20_38/0.3)]"
                  color="rgb(248 48 63 / 0.08)"
                >
                  <span className="grid size-11 place-items-center rounded-2xl bg-bean-50 text-bean-600 transition-transform duration-500 group-hover:-rotate-6 group-hover:scale-110">
                    <Icon className="size-5" />
                  </span>
                  <h3 className="font-display mt-4 text-base font-semibold leading-snug tracking-tight text-ink-900 sm:mt-6 sm:text-lg">{b.title}</h3>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-ink-400 sm:text-sm">{b.body}</p>
                </Spotlight>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/* ───────────── Coach + recognition ───────────── */
const CREDENTIALS = [
  "20+ years running contract kitchens",
  "350+ food entrepreneurs coached",
  "Shark Tank India alumnus",
  "MD, Red Bean Hospitality",
];

export function Coach() {
  return (
    <section id="coach" className="bg-ink-950 pt-16 text-white sm:pt-20 lg:pt-24">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <SectionHead dark label="Your coach" title={<>Learn from someone who <span className="text-bean-400">runs the kitchens.</span></>} />

        <div className="mt-10 grid grid-cols-1 gap-10 sm:mt-14 lg:grid-cols-12 lg:gap-14">
          <Reveal className="lg:col-span-5">
            <figure className="mx-auto max-w-md lg:max-w-none">
              <div className="relative aspect-[4/5] overflow-hidden rounded-2xl bg-ink-900">
                <Image src="/photos/md-bobby-singh.webp" alt={`${brand.coach}, ${brand.coachTitle}`} fill sizes="(min-width: 1280px) 480px, (min-width: 1024px) 38vw, 448px" className="object-cover object-[50%_20%]" />
              </div>
              <figcaption className="mt-4 flex items-start justify-between gap-4 border-t border-white/15 pt-4">
                <span>
                  <span className="block font-semibold">{brand.coach}</span>
                  <span className="block text-sm text-white/55">MD, Red Bean Hospitality</span>
                </span>
                <span className="shrink-0 text-xs uppercase tracking-[0.14em] text-white/40">Shark Tank India</span>
              </figcaption>
            </figure>
          </Reveal>

          <div className="flex flex-col lg:col-span-7">
            <Reveal delay={0.05}>
              <blockquote className="font-display text-[clamp(1.6rem,3vw,2.4rem)] font-semibold leading-[1.22] tracking-[-0.02em] text-balance">
                “Contract food is the most underrated business in India. Hospitals, offices and factories need to eat every
                single day. <span className="text-bean-400">I’ll show you how to price it, run it and grow it so that it pays you for life.</span>”
              </blockquote>
            </Reveal>
            <Stagger className="mt-10 grid grid-cols-1 border-t border-white/15 sm:grid-cols-2 lg:mt-auto" gap={0.05}>
              {CREDENTIALS.map((c, i) => (
                <div key={c} className={cn("flex h-full items-center gap-3 border-b border-white/15 py-4 text-[15px] text-white/85", i % 2 === 1 && "sm:border-l sm:pl-6")}>
                  <span className="grid size-6 shrink-0 place-items-center rounded-full bg-bean-600">
                    <Check className="size-3.5" strokeWidth={3} />
                  </span>
                  {c}
                </div>
              ))}
            </Stagger>
          </div>
        </div>
      </div>

      <div className="mt-16 pb-16 sm:mt-20 sm:pb-20 lg:pb-24">
        <div className="mx-auto mb-8 flex max-w-7xl flex-col gap-2 border-t border-white/15 px-5 pt-8 sm:flex-row sm:items-end sm:justify-between sm:px-8">
          <h3 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">Recognised on national stages.</h3>
          <p className="max-w-md text-[15px] text-white/55">Red Bean Hospitality has been honoured for its work in contract food services across India.</p>
        </div>
        <AwardsMarquee dark />
      </div>
    </section>
  );
}
