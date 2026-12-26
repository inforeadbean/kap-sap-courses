"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion, useMotionValueEvent, useScroll } from "motion/react";
import { useState } from "react";
import { ArrowUpRight, Menu, X } from "lucide-react";
import { Logo } from "@/components/ui/logo";
import { EASE } from "@/components/motion/primitives";
import { nav } from "@/content/site";
import { SITE_ONLY } from "@/lib/site-only";
import { cn } from "@/lib/utils";

/** Pages whose top is on light paper get dark text; the others still open with a dark band. */
const LIGHT_TOP = new Set(["/", "/privacy", "/terms", "/delete-account", "/about", "/events"]);

export function Navbar() {
  const pathname = usePathname();
  const { scrollY } = useScroll();
  const [hidden, setHidden] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useMotionValueEvent(scrollY, "change", (y) => {
    const prev = scrollY.getPrevious() ?? 0;
    setHidden(y > prev && y > 320 && !open);
    setScrolled(y > 12);
  });

  // Once scrolled, the bar is always paper with dark text, whatever the page top is.
  const light = (LIGHT_TOP.has(pathname) || scrolled) && !open;

  return (
    <>
      <motion.header
        initial={false}
        animate={{ y: hidden ? -96 : 0 }}
        transition={{ duration: 0.45, ease: EASE }}
        className={cn(
          "fixed inset-x-0 top-0 z-50 transition-[background-color,border-color,color] duration-300",
          open
            ? "border-b border-white/10 bg-ink-950 text-white"
            : scrolled
              ? "border-b border-line bg-cream-50/90 text-ink-950 backdrop-blur-md"
              : light
                ? "border-b border-transparent text-ink-950"
                : "border-b border-transparent text-white",
        )}
      >
        <nav className="mx-auto flex h-[72px] max-w-7xl items-center justify-between gap-6 px-5 sm:px-8">
          <Link href="/" aria-label="Redbean Academy home" onClick={() => setOpen(false)} className="shrink-0">
            <Logo dark={!light} priority />
          </Link>

          <ul className="hidden items-center gap-8 lg:flex">
            {nav.map((n) => (
              <li key={n.href}>
                <Link
                  href={n.href}
                  className={cn(
                    "relative py-2 text-[15px] font-medium transition-colors after:absolute after:inset-x-0 after:-bottom-0.5 after:h-px after:origin-left after:scale-x-0 after:bg-current after:transition-transform after:duration-300 hover:after:scale-x-100",
                    light ? "text-ink-600 hover:text-ink-950" : "text-white/75 hover:text-white",
                  )}
                >
                  {n.label}
                </Link>
              </li>
            ))}
          </ul>

          <div className="flex items-center gap-2 sm:gap-5">
            <Link
              href="/app"
              className={cn("hidden whitespace-nowrap text-[15px] font-medium transition-colors xl:block", light ? "text-ink-600 hover:text-ink-950" : "text-white/75 hover:text-white")}
            >
              Get the app
            </Link>
            {!SITE_ONLY && <Link
              href="/login"
              className={cn("hidden text-[15px] font-medium transition-colors sm:block", light ? "text-ink-600 hover:text-ink-950" : "text-white/75 hover:text-white")}
            >
              Student login
            </Link>}
            <Link
              href="/apply"
              className="hidden h-11 items-center gap-1.5 rounded-[10px] bg-bean-600 px-5 text-[15px] font-semibold text-white transition-colors hover:bg-bean-700 sm:inline-flex"
            >
              Apply now <ArrowUpRight className="size-4" />
            </Link>
            <button
              onClick={() => setOpen((o) => !o)}
              className={cn(
                "grid size-11 place-items-center rounded-[10px] border lg:hidden",
                light ? "border-line-strong text-ink-950" : "border-white/20 text-white",
              )}
              aria-label={open ? "Close menu" : "Open menu"}
              aria-expanded={open}
            >
              {open ? <X className="size-5" /> : <Menu className="size-5" />}
            </button>
          </div>
        </nav>
      </motion.header>

      <AnimatePresence>
        {open && (
          <motion.div
            data-lenis-prevent
            className="fixed inset-0 z-40 overflow-y-auto bg-ink-950 text-white lg:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
          >
            <div className="flex min-h-full flex-col justify-between gap-6 px-5 pb-8 pt-24 sm:px-8">
              <ul className="divide-y divide-white/10 border-y border-white/10">
                {[...nav, { href: "/app", label: "Get the app" }, ...(SITE_ONLY ? [] : [{ href: "/login", label: "Student login" }])].map((n, i) => (
                  <motion.li key={n.href} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 + i * 0.04, duration: 0.4, ease: EASE }}>
                    <Link href={n.href} onClick={() => setOpen(false)} className="font-display flex items-center justify-between py-3 text-[22px] font-semibold tracking-tight">
                      {n.label}
                      <ArrowUpRight className="size-5 text-white/40" />
                    </Link>
                  </motion.li>
                ))}
              </ul>
              <Link
                href="/apply"
                onClick={() => setOpen(false)}
                className="flex h-14 shrink-0 items-center justify-center gap-2 rounded-[10px] bg-bean-600 text-base font-semibold text-white"
              >
                Apply for CGR Workshop <ArrowUpRight className="size-4" />
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
