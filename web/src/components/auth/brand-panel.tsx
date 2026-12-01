"use client";

import type { CSSProperties } from "react";
import { motion } from "motion/react";
import { useReducedMotionSafe } from "@/components/motion/motion-provider";
import Link from "next/link";
import Image from "next/image";
import { BRAND } from "@/components/ui/logo";
import { EASE } from "@/components/motion/primitives";
import { AUTH_PHOTO, ENTRANCE_COURSES, MD } from "./course";

/** Decorative beans, kept to the edges so they stay clear of the centred logo and copy. */
const BEANS: { pos: CSSProperties; size: number; rotate: number }[] = [
  { pos: { left: "6%", top: "8%" }, size: 120, rotate: -30 },
  { pos: { right: "8%", top: "4%" }, size: 72, rotate: 25 },
  { pos: { left: "4%", top: "46%" }, size: 64, rotate: 40 },
  { pos: { right: "5%", top: "40%" }, size: 140, rotate: -15 },
  // Bottom row sits above the proof strip so no bean shows through it.
  { pos: { left: "8%", top: "64%" }, size: 72, rotate: 15 },
  { pos: { right: "10%", top: "66%" }, size: 56, rotate: -35 },
];

/** Centres of the two course photos: opposite ends of a diagonal of the orbit (radius 46.5% of the box, so the ring inset is 3.5%). */
const ORBIT: CSSProperties[] = [
  { left: "82.9%", top: "17.1%" },
  { left: "17.1%", top: "82.9%" },
];

/** Coach credentials shown under the student panel (from bobbysingh.in). */
const PROOF = [
  ["20+", "years in F&B"],
  ["350+", "success stories"],
  ["Shark Tank", "India alumnus"],
] as const;

/** Left half of the login split layout: MD Sir teaching under a brand tint, his portrait inside an orbit with the two courses going round it, course cards. */
export function BrandPanel({ variant = "student" }: { variant?: "student" | "admin" }) {
  const admin = variant === "admin";
  const reduce = useReducedMotionSafe();

  return (
    <aside className="relative hidden overflow-hidden bg-ink-950 text-white lg:flex lg:flex-col">
      <Image src={AUTH_PHOTO.src} alt="" aria-hidden fill priority sizes="45vw" className="object-cover object-[50%_30%] opacity-40" />
      {/* Brand tint over the photo; heavier at top and bottom where the text sits. */}
      <div
        aria-hidden
        className={`absolute inset-0 bg-gradient-to-br ${admin ? "from-ink-950/95 via-ink-900/90 to-bean-950/85" : "from-ink-950/85 via-bean-950/70 to-bean-700/65"}`}
      />
      <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-ink-950/80 via-transparent to-ink-950/50" />
      {/* Faded beans, matching the set on the form side (auth-layout.tsx), in white for the dark panel. */}
      {BEANS.map((b, i) => (
        <motion.div
          key={i}
          aria-hidden
          className="pointer-events-none absolute"
          style={{ ...b.pos, rotate: b.rotate }}
          animate={reduce ? undefined : { y: [0, -12, 0] }}
          transition={reduce ? undefined : { duration: 8 + (i % 5), repeat: Infinity, ease: "easeInOut" }}
        >
          <Image src={BRAND.mark.src} width={BRAND.mark.width} height={BRAND.mark.height} alt="" className="object-contain opacity-[0.07] brightness-0 invert" style={{ width: b.size, height: b.size }} />
        </motion.div>
      ))}

      <div className="relative z-10 flex flex-1 flex-col items-center justify-center px-10 text-center">
        <Link href="/" aria-label="Home" className="mb-5 block [@media(max-height:820px)]:mb-3">
          <Image src={BRAND.logoWhite.src} width={BRAND.logoWhite.width} height={BRAND.logoWhite.height} alt="Red Bean Hospitality" priority className="h-16 w-auto drop-shadow-[0_10px_30px_rgb(0_0_0/0.45)] [@media(max-height:820px)]:h-11" />
        </Link>
        {/* MD Sir in the middle of a thin orbit, with the two courses as round photos going slowly round him. */}
        <div className="relative size-[20rem] [@media(max-height:820px)]:size-56">
          <span aria-hidden className="absolute inset-[3.5%] rounded-full border border-dashed border-white/20" />
          <span aria-hidden className="absolute inset-[30%] rounded-full bg-bean-600/30 blur-3xl" />
          <motion.figure
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.9, ease: EASE }}
            className="absolute left-1/2 top-1/2 w-[42%] -translate-x-1/2 -translate-y-1/2"
          >
            <span className="relative block aspect-square w-full overflow-hidden rounded-full shadow-[0_18px_40px_-10px_rgb(0_0_0/0.7)] ring-4 ring-white">
              <Image src={MD.photo} alt={MD.alt} fill priority sizes="160px" className="object-cover object-[50%_20%]" />
            </span>
          </motion.figure>
          {/* Slow orbit: this layer turns once every minute, each photo turns back so it stays upright. */}
          <div className="rb-orbit absolute inset-0">
            {ENTRANCE_COURSES.map((c, i) => (
              <motion.figure
                key={c.short}
                initial={{ opacity: 0, scale: 0.7 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ opacity: { delay: 0.3 + i * 0.15, duration: 0.6 }, scale: { delay: 0.3 + i * 0.15, duration: 0.6, ease: EASE } }}
                className="absolute w-[26%] -translate-x-1/2 -translate-y-1/2"
                style={ORBIT[i]}
              >
                <div className="rb-orbit-counter">
                  <span className="relative block aspect-square w-full overflow-hidden rounded-full shadow-[0_12px_30px_-8px_rgb(0_0_0/0.6)] ring-[3px] ring-white">
                    <Image src={c.photo} alt={c.alt} fill sizes="96px" className="object-cover" />
                  </span>
                  <figcaption className="absolute left-1/2 top-full mt-1.5 -translate-x-1/2 whitespace-nowrap rounded-full bg-ink-950/75 px-2.5 py-0.5 text-[11px] font-medium text-white/90">{c.title}</figcaption>
                </div>
              </motion.figure>
            ))}
          </div>
        </div>
        {/* MD Sir's name under the orbit, clear of the photos going round. */}
        <p className="mt-8 rounded-full bg-white px-3.5 py-1 text-xs font-semibold text-ink-950 shadow-lg [@media(max-height:820px)]:mt-6">
          {MD.name} <span className="font-normal text-ink-500">· {MD.title}</span>
        </p>
        <motion.h2 initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25, duration: 0.8, ease: EASE }} className="font-display mt-5 text-4xl font-bold tracking-tight [@media(max-height:820px)]:mt-3 [@media(max-height:820px)]:text-3xl">
          Kitchen <span className="text-bean-400">Auto Pilot</span>
        </motion.h2>
        <motion.p initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4, duration: 0.8, ease: EASE }} className="mt-3 max-w-xs text-white/70 [@media(max-height:820px)]:mt-2 [@media(max-height:820px)]:text-sm">
          {admin ? "Admin console: run batches, classes, leads and payments." : "Live classes, recordings and mentorship with Bobby Singh for India’s contract food entrepreneurs."}
        </motion.p>
        {!admin && (
          <motion.ul initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5, duration: 0.8, ease: EASE }} className="mt-7 grid w-full max-w-md grid-cols-2 gap-3 text-left [@media(max-height:820px)]:mt-4">
            {ENTRANCE_COURSES.map((c) => (
              <li key={c.short} className="flex items-center gap-3 rounded-2xl border border-white/15 bg-ink-950/50 p-3 backdrop-blur-sm">
                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-bean-600 text-sm font-bold tracking-wide">{c.short}</span>
                <span className="min-w-0">
                  <span className="font-display block text-[15px] font-semibold leading-tight">{c.title}</span>
                  <span className="mt-0.5 block text-xs text-white/60">{c.meta.join(" · ")}</span>
                </span>
              </li>
            ))}
          </motion.ul>
        )}
      </div>
      <div className="relative z-10 px-10 pb-8">
        {!admin && (
          <motion.ul
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.55, duration: 0.8, ease: EASE }}
            className="mx-auto grid max-w-md grid-cols-3 divide-x divide-white/10 py-1 text-center"
          >
            {PROOF.map(([value, label]) => (
              <li key={label} className="px-3">
                <div className="font-display text-lg font-semibold tracking-tight">{value}</div>
                <div className="mt-0.5 text-[11px] leading-snug text-white/55">{label}</div>
              </li>
            ))}
          </motion.ul>
        )}
        <p className="mt-6 text-center text-xs text-white/40">© Kitchen Auto Pilot</p>
      </div>
    </aside>
  );
}
