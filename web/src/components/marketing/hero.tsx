"use client";

import Image from "next/image";
import Link from "next/link";
import { motion } from "motion/react";
import { ArrowRight, ArrowUpRight, Smartphone } from "lucide-react";
import { EASE } from "@/components/motion/primitives";
import { useReducedMotionSafe } from "@/components/motion/motion-provider";
import { brand } from "@/content/site";

const FACTS = [
  { value: "20+", label: "Years running contract kitchens" },
  { value: "350+", label: "Food entrepreneurs coached" },
  { value: "52", label: "Sundays of live classes" },
  { value: "4", label: "Sectors: corporate, hospitals, institutions, industries" },
];

export function Hero() {
  const reduce = useReducedMotionSafe();
  const rise = (delay: number) =>
    reduce
      ? {}
      : { initial: { opacity: 0, y: 18 }, animate: { opacity: 1, y: 0 }, transition: { delay, duration: 0.8, ease: EASE } };

  return (
    <section className="bg-cream-50 pt-[72px] text-ink-950">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        {/* masthead line */}
        <motion.div
          {...rise(0)}
          className="flex items-center justify-between gap-4 border-b border-line py-4 text-[11px] font-medium uppercase tracking-[0.16em] text-ink-500 sm:text-xs"
        >
          <span className="whitespace-nowrap">
            <span className="sm:hidden">CGR Mastery</span>
            <span className="hidden sm:inline">The CGR Mastery Program</span>
          </span>
          <span className="hidden whitespace-nowrap lg:block">52 Sundays · Live online · Hindi &amp; English</span>
          <span className="flex items-center gap-2 whitespace-nowrap text-ink-950">
            <span aria-hidden className="size-1.5 bg-bean-600" />
            <span>Admissions open</span>
          </span>
        </motion.div>

        <div className="grid grid-cols-1 gap-12 py-10 sm:py-14 lg:grid-cols-12 lg:gap-10 lg:py-14">
          {/* words */}
          <div className="flex flex-col lg:col-span-8">
            <motion.h1
              {...rise(0.05)}
              className="font-display text-[clamp(2.6rem,5.6vw,5.4rem)] font-bold leading-[0.94] tracking-[-0.04em] text-balance"
            >
              Build a food contract business that runs on <span className="text-bean-600">Cash, Growth &amp;&nbsp;Royalty.</span>
            </motion.h1>

            <motion.p {...rise(0.1)} className="mt-7 flex flex-wrap items-center lg:mb-10 gap-x-3 gap-y-1 text-[15px] text-ink-500">
              <span className="font-medium text-ink-950">For contract caterers in</span>
              <span className="sm:hidden">Corporate, Hospitals, Institutions, Industries</span>
              {["Corporate", "Hospitals", "Institutions", "Industries"].map((s, i) => (
                <span key={s} className="hidden items-center gap-3 sm:flex">
                  {i > 0 && <span aria-hidden className="h-3 w-px bg-ink-300" />}
                  {s}
                </span>
              ))}
            </motion.p>

            <motion.div {...rise(0.15)} className="mt-10 grid grid-cols-1 gap-8 border-t border-line pt-8 sm:mt-12 md:grid-cols-[1.1fr_0.9fr] md:gap-10 lg:mt-auto">
              <p className="max-w-md text-[17px] leading-relaxed text-ink-600">
                A 52-week program by {brand.coach}. Live classes, direct mentorship and the exact playbooks behind 350+
                contract food businesses in corporate, hospital, institutional and industrial catering.
              </p>
              <div className="flex flex-col gap-3">
                <Link
                  href="/apply"
                  className="group inline-flex h-14 items-center justify-between gap-3 rounded-[10px] bg-bean-600 px-6 text-base font-semibold text-white transition-colors hover:bg-bean-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bean-600 focus-visible:ring-offset-2 focus-visible:ring-offset-cream-50"
                >
                  Apply for CGR Workshop
                  <ArrowUpRight className="size-5 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                </Link>
                <Link
                  href="/programs/cgr-mastery#investment"
                  className="group inline-flex h-14 items-center justify-between gap-3 rounded-[10px] border border-ink-950/80 px-6 text-base font-semibold text-ink-950 transition-colors hover:bg-ink-950 hover:text-cream-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink-950 focus-visible:ring-offset-2 focus-visible:ring-offset-cream-50"
                >
                  Get investment details
                  <ArrowRight className="size-5 transition-transform duration-300 group-hover:translate-x-1" />
                </Link>
                <span className="text-sm text-ink-400">Our team calls you within 24 hours.</span>
                <Link
                  href="/app"
                  className="group inline-flex h-14 items-center justify-between gap-3 rounded-[10px] bg-ink-950 px-6 text-base font-semibold text-white transition-colors hover:bg-ink-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink-950 focus-visible:ring-offset-2 focus-visible:ring-offset-cream-50"
                >
                  <span className="flex items-center gap-3">
                    <Smartphone aria-hidden className="size-5" />
                    Get the Android app
                  </span>
                  <ArrowRight className="size-5 transition-transform duration-300 group-hover:translate-x-1" />
                </Link>
              </div>
            </motion.div>
          </div>

          {/* portrait */}
          <motion.figure {...rise(0.1)} className="mx-auto w-full max-w-md lg:col-span-4 lg:max-w-none">
            <motion.div
              initial={reduce ? false : { clipPath: "inset(100% 0% 0% 0%)" }}
              animate={{ clipPath: "inset(0% 0% 0% 0%)" }}
              transition={{ delay: 0.15, duration: 1.1, ease: EASE }}
              className="relative aspect-[4/5] overflow-hidden rounded-[14px] bg-ink-100 lg:aspect-[5/6]"
            >
              <Image
                src="/photos/md-bobby-singh-full.webp"
                alt={`${brand.coach}, MD of Red Bean Hospitality`}
                fill
                priority
                sizes="(min-width: 1280px) 400px, (min-width: 1024px) 32vw, 448px"
                className="object-cover object-[50%_12%]"
              />
              <span className="absolute left-4 top-4 rounded-[6px] bg-ink-950 px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-white">
                As seen on Shark Tank India
              </span>
            </motion.div>
            <figcaption className="mt-4 flex items-start justify-between gap-4 border-t border-line pt-4">
              <span>
                <span className="block font-semibold">{brand.coach}</span>
                <span className="block text-sm text-ink-500">MD, Red Bean Hospitality</span>
              </span>
              <span className="shrink-0 text-xs uppercase tracking-[0.14em] text-ink-400">Your coach</span>
            </figcaption>
          </motion.figure>
        </div>
      </div>

      {/* facts band */}
      <div className="border-y border-line bg-cream-50">
        <dl className="mx-auto grid max-w-7xl grid-cols-2 px-5 sm:px-8 lg:grid-cols-4">
          {FACTS.map((f, i) => (
            <div
              key={f.label}
              className={[
                "py-7 sm:py-9",
                i % 2 === 1 ? "border-l border-line pl-5 sm:pl-8" : "pr-5 sm:pr-8",
                i >= 2 ? "border-t border-line lg:border-t-0" : "",
                i === 2 ? "lg:border-l lg:pl-8" : "",
                i > 0 ? "lg:pl-8" : "",
              ].join(" ")}
            >
              <dt className="sr-only">{f.label}</dt>
              <dd className="font-display text-4xl font-bold tracking-[-0.03em] sm:text-5xl">{f.value}</dd>
              <dd className="mt-2 max-w-[14rem] text-sm leading-snug text-ink-500">{f.label}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
