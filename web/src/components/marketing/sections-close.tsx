"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Check, MessageCircleQuestion, Plus, X } from "lucide-react";
import { Reveal, Stagger } from "@/components/motion/primitives";
import { MkButton } from "./mk-button";
import { faqs, joinSteps, programAudience, programNotFor } from "@/content/site";
import { SectionHead, SectionLabel } from "./sections-program";
import { ApplyForm } from "./apply-form";
import { cn } from "@/lib/utils";
import { SITE_ONLY } from "@/lib/site-only";

/* ───────────── How to join: four ruled steps ───────────── */
export function HowItWorks() {
  return (
    <section id="how" className="bg-white py-16 sm:py-20 lg:py-24">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <SectionHead
          label="How to join"
          title={
            <>
              From application to your first class <span className="text-bean-600">in under a week.</span>
            </>
          }
          sub="No long forms and no payment to apply. A real person from our team calls you and helps you pick the right batch."
        />

        <Stagger className="mt-10 grid grid-cols-1 sm:mt-14 sm:grid-cols-2 lg:grid-cols-4" gap={0.08}>
          {joinSteps.map((s, i) => (
            <div
              key={s.title}
              className={cn(
                "h-full border-t border-ink-950/15 py-6 sm:pr-8 lg:py-8",
                i % 2 === 1 && "sm:border-l sm:pl-8",
                i >= 1 && "lg:border-l lg:pl-8",
              )}
            >
              <span className="font-display text-sm font-bold text-bean-600">0{i + 1}</span>
              <h3 className="font-display mt-3 text-xl font-semibold tracking-tight text-ink-950 sm:text-2xl">{s.title}</h3>
              <p className="mt-2 max-w-xs text-[15px] leading-relaxed text-ink-500">{s.body}</p>
            </div>
          ))}
        </Stagger>

        <Reveal delay={0.1} className="mt-6 flex flex-col gap-4 border-t border-ink-950/15 pt-8 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[15px] text-ink-500">Takes about 2 minutes · No payment needed to apply</p>
          <MkButton href="/apply" className="w-full sm:w-auto">
            Start step 1: Apply now <ArrowUpRight />
          </MkButton>
        </Reveal>
      </div>
    </section>
  );
}

/* ───────────── Who it is for / not for ───────────── */
export function WhoFor() {
  return (
    <section className="bg-cream-50 py-16 sm:py-20 lg:py-24">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <SectionHead
          label="Is this for you?"
          title="Built for people who want a real, lasting business."
          sub="We keep batches small, so we would rather be honest up front about who will get the most out of it."
        />
        <div className="mt-12 grid grid-cols-1 gap-4 sm:mt-16 lg:grid-cols-[1.15fr_0.85fr]">
          <Reveal className="h-full rounded-2xl border border-line bg-white p-6 sm:p-8">
            <h3 className="font-display text-xl font-semibold tracking-tight text-ink-900">This is for you if you are…</h3>
            <ul className="mt-6 space-y-4">
              {programAudience.map((t) => (
                <li key={t} className="flex gap-3 text-ink-700">
                  <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-emerald-600 text-white">
                    <Check className="size-3.5" strokeWidth={3} />
                  </span>
                  {t}
                </li>
              ))}
            </ul>
          </Reveal>
          <Reveal delay={0.08} className="h-full rounded-2xl border border-line bg-cream-100 p-6 sm:p-8">
            <h3 className="font-display text-xl font-semibold tracking-tight text-ink-900">It is not for…</h3>
            <ul className="mt-6 space-y-4">
              {programNotFor.map((t) => (
                <li key={t} className="flex gap-3 text-ink-500">
                  <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-ink-200 text-ink-700">
                    <X className="size-3.5" strokeWidth={3} />
                  </span>
                  {t}
                </li>
              ))}
            </ul>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

/* ───────────── FAQ: full-width heading, ruled question list, help card on the side ───────────── */
export function Faq() {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <section id="faq" className="bg-white py-16 sm:py-20 lg:py-24">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <SectionHead label="Questions" title="Everything you wanted to ask." sub="Short, honest answers. Anything else, our team will answer on your call." />

        <div className="mt-10 grid grid-cols-1 gap-8 sm:mt-14 lg:grid-cols-12 lg:gap-10">
          <ul className="border-b border-ink-950/15 lg:col-span-8">
            {faqs.map((f, i) => {
              const isOpen = open === i;
              return (
                <li key={f.q} className="border-t border-ink-950/15">
                  <button
                    onClick={() => setOpen(isOpen ? null : i)}
                    aria-expanded={isOpen}
                    className="group flex w-full items-center justify-between gap-6 py-5 text-left sm:py-6"
                  >
                    <span className={cn("font-display text-lg font-semibold tracking-tight transition-colors sm:text-xl", isOpen ? "text-bean-700" : "text-ink-950 group-hover:text-bean-700")}>{f.q}</span>
                    <motion.span
                      animate={{ rotate: isOpen ? 45 : 0 }}
                      transition={{ type: "spring", stiffness: 300, damping: 22 }}
                      className={cn("grid size-10 shrink-0 place-items-center rounded-full border transition-colors", isOpen ? "border-bean-600 bg-bean-600 text-white" : "border-ink-950/20 text-ink-950")}
                    >
                      <Plus className="size-4" />
                    </motion.span>
                  </button>
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                        className="overflow-hidden"
                      >
                        <p className="max-w-2xl pb-6 pr-12 text-base leading-relaxed text-ink-500">{f.a}</p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </li>
              );
            })}
          </ul>

          <Reveal delay={0.1} className="lg:col-span-4">
            <div className="rounded-2xl bg-ink-950 p-6 text-white sm:p-7 lg:sticky lg:top-28">
              <MessageCircleQuestion className="size-6 text-bean-400" />
              <div className="font-display mt-4 text-xl font-semibold">Still not sure?</div>
              <p className="mt-2 text-[15px] leading-relaxed text-white/65">Apply and our team will call you within 24 hours to answer anything, with no pressure to join.</p>
              <MkButton href="/apply" variant="light" size="md" className="mt-6 w-full">
                Talk to our team <ArrowRight />
              </MkButton>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

/* ───────────── Apply CTA ───────────── */
export function ApplySection() {
  return (
    <section id="apply" className="bg-cream-50 py-16 sm:py-20 lg:py-24">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
      <div className="overflow-hidden rounded-2xl bg-ink-950 px-5 py-10 text-white sm:px-10 sm:py-14 lg:px-14 lg:py-16">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-14">
          <Reveal className="lg:col-span-5">
            <SectionLabel dark>Batch 08 admissions</SectionLabel>
            <h2 className="font-display mt-5 text-[clamp(2rem,4.2vw,3.25rem)] font-bold leading-[1.04] tracking-[-0.03em] text-balance">
              Your first contract is <span className="text-bean-400">closer than you think.</span>
            </h2>
            <p className="mt-5 max-w-md text-base leading-relaxed text-white/65 sm:text-lg">
              Apply for the CGR Workshop. Our team will call you within 24 hours to understand your goals and share the
              investment details.
            </p>
            <ul className="mt-8 space-y-3">
              {["Limited seats per batch", "Pay in full or in instalments", "GST invoice for every payment"].map((t) => (
                <li key={t} className="flex items-center gap-3 text-white/85">
                  <span className="grid size-6 place-items-center rounded-full bg-bean-600">
                    <Check className="size-3.5" strokeWidth={3} />
                  </span>
                  {t}
                </li>
              ))}
            </ul>
            {!SITE_ONLY && (
            <p className="mt-8 text-sm text-white/45">
                Already a student?{" "}
                <Link href="/login" className="font-semibold text-white underline-offset-4 hover:underline">
                  Log in to your portal
                </Link>
              </p>
            )}
          </Reveal>
          <Reveal delay={0.1} className="lg:col-span-7">
            <ApplyForm tone="light" />
          </Reveal>
        </div>
      </div>
      </div>
    </section>
  );
}

/* ───────────── Sticky apply bar (phones and tablets) ───────────── */
export function StickyApplyBar() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const apply = document.getElementById("apply");
    let applyVisible = false;
    const update = () => setShow(window.scrollY > 640 && !applyVisible);
    const io = apply
      ? new IntersectionObserver(([e]) => {
          applyVisible = !!e?.isIntersecting;
          update();
        })
      : null;
    if (apply && io) io.observe(apply);
    window.addEventListener("scroll", update, { passive: true });
    update();
    return () => {
      window.removeEventListener("scroll", update);
      io?.disconnect();
    };
  }, []);

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          initial={{ y: 120 }}
          animate={{ y: 0 }}
          exit={{ y: 120 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden"
        >
          <div className="mx-auto flex max-w-lg items-center gap-3 rounded-[14px] bg-ink-950 py-2 pl-4 pr-2 text-white shadow-[0_16px_40px_-12px_rgb(0_0_0/0.55)]">
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block truncate text-sm font-semibold">Batch 08 · Admissions open</span>
              <span className="block truncate text-xs text-white/50">We call you within 24 hours</span>
            </span>
            <MkButton href="/apply" size="md" className="shrink-0">
              Apply now
            </MkButton>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
