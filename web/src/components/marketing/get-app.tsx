"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { Download } from "lucide-react";
import { mkButtonClass } from "@/components/marketing/mk-button";
import { EASE } from "@/components/motion/primitives";
import { useReducedMotionSafe } from "@/components/motion/motion-provider";
import { cn } from "@/lib/utils";

/** Served by Laravel on the same domain (nginx sends /api to it). */
const APK_URL = "/api/v1/app/android";
const INFO_URL = "/api/v1/app/info";

type Info = { available: boolean; sizeBytes: number | null; updatedAt: string | null };

function useAndroidInfo() {
  const [info, setInfo] = useState<Info | "loading" | "unknown">("loading");
  useEffect(() => {
    let live = true;
    fetch(INFO_URL, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((j: { data: { android: Info } }) => live && setInfo(j.data.android))
      .catch(() => live && setInfo("unknown"));
    return () => {
      live = false;
    };
  }, []);
  return info;
}

/** The download button, or a plain note while no APK is on the server. Sits on dark or red bands. */
export function AndroidDownload({ variant = "primary" }: { variant?: "primary" | "light" }) {
  const info = useAndroidInfo();
  const known = info !== "loading" && info !== "unknown" ? info : null;

  if (known && !known.available) {
    return (
      <p className="max-w-md rounded-xl border border-white/25 p-4 text-[16px] text-white/85">
        The Android app is almost ready. Until then,{" "}
        <Link href="/login" className="font-semibold text-white underline underline-offset-4">sign in on the website</Link>.
      </p>
    );
  }

  const size = known?.sizeBytes ? `${Math.round(known.sizeBytes / 1_000_000)} MB` : null;
  return (
    <div>
      <a href={APK_URL} download className={mkButtonClass(variant, "lg", "h-16 w-full px-8 text-lg sm:w-auto")}>
        <Download aria-hidden />
        Download for Android
      </a>
      {/* The size arrives after load: the line keeps its height so nothing jumps. */}
      <p className="mt-3 min-h-6 text-[15px] text-white/75">Free{size ? ` · ${size}` : ""} · Coming to Google Play soon</p>
    </div>
  );
}

/** A plain phone outline around a real screenshot of the app (1080 x 1920). */
export function PhoneShot({ src, alt, className, priority }: { src: string; alt: string; className?: string; priority?: boolean }) {
  return (
    <div className={cn("rounded-[13%/7.5%] bg-[#2b2622] p-[2.6%] shadow-[0_30px_60px_-20px_rgb(0_0_0/0.7)]", className)}>
      <Image
        src={src}
        alt={alt}
        width={720}
        height={1280}
        priority={priority}
        sizes="(min-width: 1024px) 290px, 55vw"
        className="h-auto w-full rounded-[11%/6.2%]"
      />
    </div>
  );
}

/** Three real screens that rise from the bottom edge of the hero. They only move, never fade, so they always show. */
export function HeroPhones() {
  const reduce = useReducedMotionSafe();
  const rise = (delay: number, rotate = 0) => ({
    initial: reduce ? (false as const) : { y: 140, rotate: 0 },
    animate: { y: 0, rotate },
    transition: { duration: 1.1, delay, ease: EASE },
  });
  return (
    <div className="relative mx-auto h-[350px] w-full max-w-[640px] sm:h-[540px] lg:h-[640px]">
      <motion.div {...rise(0.12, -7)} className="absolute left-0 top-[19%] w-[40%] origin-bottom">
        <PhoneShot src="/app-page/lesson.webp" alt="A lesson in the app, ready to continue" />
      </motion.div>
      <motion.div {...rise(0.2, 7)} className="absolute right-0 top-[19%] w-[40%] origin-bottom">
        <PhoneShot src="/app-page/courses.webp" alt="The Courses screen of the app" />
      </motion.div>
      <motion.div {...rise(0)} className="absolute left-1/2 top-0 z-10 w-[48%] -ml-[24%]">
        <PhoneShot src="/app-page/home.webp" alt="The Home screen of the app" priority />
      </motion.div>
    </div>
  );
}

const SCREENS = [
  { src: "/app-page/home.webp", title: "Open and continue", text: "Home shows your week and the lesson you were watching. One tap and you are back in it.", hi: "जहाँ छोड़ा था, वहीं से शुरू करें।" },
  { src: "/app-page/lesson.webp", title: "Watch at your own pace", text: "Stop any time. The video remembers the minute, and you always see how much is left.", hi: "वीडियो कभी भी रोकें, ऐप याद रखता है।" },
  { src: "/app-page/courses.webp", title: "All your courses together", text: "Kitchen Auto Pilot and Sales Auto Pilot in one place, with your progress on each.", hi: "सारे कोर्स एक ही जगह।" },
];

/** Tap a line, see that screen on the phone. */
export function ScreenTour() {
  const [open, setOpen] = useState(0);
  const reduce = useReducedMotionSafe();
  return (
    <div className="grid items-center gap-10 lg:grid-cols-12">
      <div className="order-2 lg:order-1 lg:col-span-7">
        <ul className="border-t border-ink-950/15">
          {SCREENS.map((s, i) => {
            const on = i === open;
            return (
              <li key={s.title} className="border-b border-ink-950/15">
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => setOpen(i)}
                  className="group flex w-full gap-5 py-6 text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-bean-600"
                >
                  <span className={cn("w-1 shrink-0 rounded-full transition-colors duration-300", on ? "bg-bean-600" : "bg-ink-950/10 group-hover:bg-ink-950/30")} />
                  <span>
                    <span className={cn("font-display block text-2xl font-bold tracking-tight transition-colors sm:text-[1.75rem]", on ? "text-ink-950" : "text-ink-500 group-hover:text-ink-950")}>
                      {s.title}
                    </span>
                    <span className="mt-2 block max-w-lg text-[17px] leading-relaxed text-ink-600">{s.text}</span>
                    <span lang="hi" className="mt-1 block text-[16px] text-ink-500">{s.hi}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
      <div className="order-1 lg:order-2 lg:col-span-5">
        <div className="relative mx-auto aspect-[9/16] w-[230px] sm:w-[290px]">
          <AnimatePresence initial={false}>
            <motion.div
              key={open}
              className="absolute inset-0"
              initial={{ opacity: 0, x: reduce ? 0 : 36 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: reduce ? 0 : -36 }}
              transition={{ duration: 0.45, ease: EASE }}
            >
              <PhoneShot src={SCREENS[open].src} alt={SCREENS[open].title} />
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
