"use client";

import { ArrowDown, Check } from "lucide-react";
import { Reveal, Spotlight, Stagger } from "@/components/motion/primitives";
import { curriculum, pillars } from "@/content/site";
import { cn } from "@/lib/utils";

export function SectionLabel({ children, dark = false }: { children: React.ReactNode; dark?: boolean }) {
  return (
    <div className={cn("text-xs font-semibold uppercase tracking-[0.18em]", dark ? "text-bean-400" : "text-bean-600")}>{children}</div>
  );
}

/**
 * Section heading, editorial style: a hairline across the container with the label on it, then the title on
 * the wide left of a 12-column grid and the help line on the right, sharing the title's last line. No empty
 * middle column, and every section starts on the same left edge.
 */
export function SectionHead({
  label,
  title,
  sub,
  index,
  dark = false,
  center = false,
  className,
}: {
  label: string;
  title: React.ReactNode;
  sub?: React.ReactNode;
  /** Optional section number shown at the right end of the hairline, e.g. "02". */
  index?: string;
  dark?: boolean;
  center?: boolean;
  className?: string;
}) {
  return (
    <Reveal className={className}>
      <div className={cn("flex items-center justify-between gap-4 border-t pt-4", dark ? "border-white/15" : "border-ink-950/15")}>
        <SectionLabel dark={dark}>{label}</SectionLabel>
        {index && <span className={cn("font-mono text-xs", dark ? "text-white/40" : "text-ink-400")}>{index}</span>}
      </div>
      <div className={cn("mt-6 grid grid-cols-1 gap-5 sm:mt-8", center ? "mx-auto max-w-3xl text-center" : "lg:grid-cols-12 lg:items-end lg:gap-10")}>
        <h2
          className={cn(
            "font-display text-[clamp(2rem,4.2vw,3.25rem)] font-bold leading-[1.04] tracking-[-0.03em] text-balance",
            dark ? "text-white" : "text-ink-950",
            !center && "lg:col-span-7",
          )}
        >
          {title}
        </h2>
        {sub && (
          <p className={cn("max-w-xl text-base leading-relaxed sm:text-[17px]", dark ? "text-white/65" : "text-ink-500", center ? "mx-auto" : "lg:col-span-5 lg:pb-1.5")}>
            {sub}
          </p>
        )}
      </div>
    </Reveal>
  );
}

/* ───────────── CGR pillars: the problem, then the fix ───────────── */
export function Pillars() {
  return (
    <section id="program" className="relative bg-cream-50 py-16 sm:py-20 lg:py-24">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <SectionHead
          label="The CGR framework"
          title={
            <>
              Three problems every caterer knows.{" "}
              <span className="text-bean-600">One system that fixes them.</span>
            </>
          }
          sub="Every class, case study and mentorship call maps back to Cash, Growth and Royalty, the operating system Bobby Singh has used across 20+ years of contract food."
        />

        <Stagger
          className="mt-12 grid grid-cols-1 gap-5 sm:mt-16 md:grid-cols-3"
          gap={0.1}
        >
          {pillars.map((p, i) => {
            const dark = i === 1;
            return (
              <Spotlight
                key={p.title}
                className={cn(
                  "h-full rounded-2xl border p-6 transition-transform duration-500 hover:-translate-y-1 sm:p-8",
                  dark
                    ? "border-ink-800 bg-ink-950 text-white"
                    : "border-line bg-white text-ink-900",
                )}
                color={dark ? "rgb(248 48 63 / 0.22)" : "rgb(248 48 63 / 0.08)"}
              >
                <div className="flex items-center justify-between">
                  <span className="font-display grid size-14 place-items-center rounded-xl bg-bean-600 text-3xl font-extrabold text-white">
                    {p.letter}
                  </span>
                  <span
                    className={cn(
                      "font-mono text-sm",
                      dark ? "text-white/30" : "text-ink-300",
                    )}
                  >
                    0{i + 1}
                  </span>
                </div>

                <div
                  className={cn(
                    "mt-7 rounded-2xl p-4",
                    dark ? "bg-white/[0.05]" : "bg-cream-50",
                  )}
                >
                  <div
                    className={cn(
                      "text-[11px] font-semibold uppercase tracking-[0.18em]",
                      dark ? "text-white/40" : "text-ink-300",
                    )}
                  >
                    The problem
                  </div>
                  <p
                    className={cn(
                      "mt-1.5 text-sm leading-relaxed",
                      dark ? "text-white/70" : "text-ink-500",
                    )}
                  >
                    {p.problem}
                  </p>
                </div>
                <ArrowDown
                  aria-hidden
                  className={cn(
                    "mx-auto my-3 size-4",
                    dark ? "text-bean-400" : "text-bean-500",
                  )}
                />

                <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-bean-500">
                  The CGR fix
                </div>
                <h3 className="font-display mt-1 text-3xl font-bold tracking-tight">
                  {p.title}
                </h3>
                <p
                  className={cn(
                    "mt-3 leading-relaxed",
                    dark ? "text-white/65" : "text-ink-400",
                  )}
                >
                  {p.blurb}
                </p>
                <ul className="mt-6 space-y-2.5">
                  {p.points.map((pt) => (
                    <li
                      key={pt}
                      className="flex items-center gap-2.5 text-sm font-medium"
                    >
                      <span className="grid size-5 shrink-0 place-items-center rounded-full bg-bean-600 text-white">
                        <Check className="size-3" strokeWidth={3} />
                      </span>
                      {pt}
                    </li>
                  ))}
                </ul>
              </Spotlight>
            );
          })}
        </Stagger>
      </div>
    </section>
  );
}

/* ───────────── Curriculum: a 16-week overview bar, then the modules ───────────── */
const MONTHS = curriculum.filter((m) => m.tag.startsWith("Month"));
const ONGOING = curriculum.find((m) => m.tag === "Ongoing");
const FINAL = curriculum.find((m) => m.tag === "Final");

export function Curriculum() {
  return (
    <section
      id="curriculum"
      className="relative overflow-hidden bg-ink-950 py-20 text-white sm:py-28"
    >

      <div className="relative mx-auto max-w-7xl px-5 sm:px-8">
        <SectionHead
          dark
          label="The 16-week curriculum"
          title={
            <>
              From kitchen layout to{" "}
              <span className="text-bean-400">
                signed contracts.
              </span>
            </>
          }
          sub="A practical, month-by-month path through healthcare F&B consultancy, with business development running alongside every week."
        />

        {/* Overview: 4 months in a row, business development under all of them, capstone at the end */}
        <Reveal
          delay={0.1}
          className="mt-12 rounded-2xl border border-white/10 bg-white/[0.03] p-4 sm:mt-16 sm:p-6"
        >
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-[repeat(4,1fr)_0.8fr]">
            {MONTHS.map((m, i) => (
              <a
                key={m.title}
                href={`#module-${i + 1}`}
                className="group rounded-2xl border border-white/10 bg-white/[0.04] p-3.5 transition-colors hover:border-bean-500/50 hover:bg-bean-600/10 sm:p-4"
              >
                <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-bean-400">
                  {m.tag}
                </div>
                <div className="font-display mt-1 text-sm font-semibold leading-snug sm:text-base">
                  {m.title}
                </div>
                <div className="mt-1 text-xs text-white/40">{m.weeks}</div>
              </a>
            ))}
            {FINAL && (
              <a
                href="#module-6"
                className="col-span-2 rounded-2xl bg-gradient-to-br from-bean-600 to-bean-800 p-3.5 sm:col-span-4 sm:p-4 lg:col-span-1 lg:row-span-2"
              >
                <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/70">
                  {FINAL.tag} · {FINAL.weeks}
                </div>
                <div className="font-display mt-1 text-sm font-semibold leading-snug sm:text-base">
                  {FINAL.title}
                </div>
                <div className="mt-1 text-xs text-white/70">
                  Live project + certificate
                </div>
              </a>
            )}
            {ONGOING && (
              <a
                href="#module-5"
                className="col-span-2 flex items-center justify-between gap-3 rounded-2xl border border-dashed border-white/15 px-4 py-3 text-sm sm:col-span-4"
              >
                <span>
                  <span className="font-display font-semibold">
                    {ONGOING.title}
                  </span>
                  <span className="text-white/45">
                    {" "}
                    runs alongside all 16 weeks
                  </span>
                </span>
                <span className="hidden shrink-0 text-xs text-white/40 sm:block">
                  Weeks 1–16
                </span>
              </a>
            )}
          </div>
        </Reveal>

        <p className="mt-8 text-sm text-white/45 md:hidden">
          Swipe to see every module →
        </p>
        <Reveal delay={0.05} className="-mx-5 mt-3 sm:-mx-6 md:mx-0 md:mt-5">
          <ul className="flex snap-x snap-mandatory gap-3 overflow-x-auto px-5 pb-2 [scrollbar-width:none] sm:px-6 md:grid md:grid-cols-2 md:gap-4 md:overflow-visible md:px-0 lg:grid-cols-3 [&::-webkit-scrollbar]:hidden">
            {curriculum.map((m, i) => (
              <li
                key={m.title}
                className="w-[84%] shrink-0 snap-start sm:w-[60%] md:w-auto"
              >
                <Spotlight
                  className="h-full rounded-2xl border border-white/10 bg-white/[0.03] p-6 transition-colors hover:border-white/20 sm:p-7"
                  color="rgb(248 48 63 / 0.12)"
                >
                  <div
                    id={`module-${i + 1}`}
                    className="flex scroll-mt-32 items-center gap-3 text-xs"
                  >
                    <span
                      className={cn(
                        "rounded-full px-3 py-1 font-semibold uppercase tracking-wider",
                        m.tag === "Final"
                          ? "bg-white text-bean-700"
                          : "bg-bean-600",
                      )}
                    >
                      {m.tag}
                    </span>
                    <span className="text-white/45">{m.weeks}</span>
                    <span className="ml-auto font-mono text-white/25">
                      0{i + 1}
                    </span>
                  </div>
                  <h3 className="font-display mt-4 text-xl font-semibold tracking-tight sm:text-2xl">
                    {m.title}
                  </h3>
                  <ul className="mt-4 space-y-2">
                    {m.topics.map((t) => (
                      <li
                        key={t}
                        className="flex items-center gap-2.5 text-sm text-white/70"
                      >
                        <Check className="size-4 shrink-0 text-bean-400" />
                        {t}
                      </li>
                    ))}
                  </ul>
                </Spotlight>
              </li>
            ))}
          </ul>
        </Reveal>
      </div>
    </section>
  );
}
