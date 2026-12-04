"use client";

import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useState, useTransition } from "react";
import { ArrowLeft, ArrowRight, Award, BookOpen, Check, Layers, Loader2, MessageCircleQuestion, PlayCircle, Users } from "lucide-react";
import { toast } from "sonner";
import { useT } from "@/components/i18n";
import { buyCourse } from "@/lib/actions/student";
import { DEFAULT_COVER } from "@/lib/course-covers";
import type { CatalogCourse, CatalogDetails } from "@/lib/types";
import { cn, formatINR, secondsLabel } from "@/lib/utils";
import { PageHeader, card } from "./ui";

const EASE = [0.16, 1, 0.3, 1] as const;
const clock = (sec: number) => (sec >= 3600 ? secondsLabel(sec) : `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, "0")}`);
const learnHref = (c: Pick<CatalogCourse, "slug">) => `/student/learn?course=${c.slug}`;

/** The Courses tab, same as the app: Explore (every course) and My courses (the ones I have), as big photo cards. */
export function CoursesView({ courses }: { courses: CatalogCourse[] }) {
  const { t } = useT();
  const T = t.courses;
  const [pane, setPane] = useState<"explore" | "mine">("explore");
  const shown = pane === "mine" ? courses.filter((c) => c.owned) : courses;
  const counts = { explore: courses.length, mine: courses.filter((c) => c.owned).length };
  return (
    <div className="space-y-8">
      <PageHeader
        icon={BookOpen}
        title={T.title}
        sub={T.sub}
        actions={
          <div role="tablist" className="grid w-full grid-cols-2 gap-1 rounded-full bg-surface-2 p-1 sm:w-auto">
            {(
              [
                ["explore", T.explore],
                ["mine", T.mine],
              ] as const
            ).map(([k, label]) => (
              <button key={k} role="tab" aria-selected={pane === k} onClick={() => setPane(k)} className={cn("relative flex min-h-12 items-center justify-center gap-2 rounded-full px-5 text-base font-semibold", pane === k ? "text-bean-700" : "text-fg-muted hover:text-fg")}>
                {pane === k && <motion.span layoutId="courses-pane" transition={{ type: "spring", stiffness: 400, damping: 32 }} className="absolute inset-0 rounded-full bg-white shadow-[0_4px_14px_-6px_rgb(21_23_28/0.25)]" />}
                <span className="relative">{label}</span>
                <span className={cn("relative rounded-full px-2 text-xs tabular-nums", pane === k ? "bg-bean-100 text-bean-700" : "bg-white text-fg-muted")}>{counts[k]}</span>
              </button>
            ))}
          </div>
        }
      />
      <ul className="grid grid-cols-1 gap-6 md:grid-cols-2">
        {shown.map((c, i) => (
          <motion.li key={c.slug} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06, duration: 0.5, ease: EASE }}>
            <CourseCard c={c} />
          </motion.li>
        ))}
        {shown.length === 0 && <li className="col-span-full rounded-3xl border border-dashed border-line-strong p-10 text-center text-base text-fg-muted">{T.noMine}</li>}
      </ul>
    </div>
  );
}

/** One course: a big photo, what it is, how long, and one clear button (Open when it is yours). */
function CourseCard({ c }: { c: CatalogCourse }) {
  const { t, lang } = useT();
  const T = t.courses;
  const detail = `/student/courses/${c.slug}`;
  return (
    <article className={cn(card, "group flex h-full flex-col overflow-hidden")}>
      <Link href={c.owned ? learnHref(c) : detail} className="relative block aspect-[16/9] overflow-hidden bg-surface-2" aria-label={c.title}>
        <Image src={c.coverUrl || DEFAULT_COVER} alt="" fill sizes="(min-width: 1280px) 640px, (min-width: 768px) 50vw, 100vw" className="object-cover transition-transform duration-700 ease-[cubic-bezier(.16,1,.3,1)] group-hover:scale-[1.04]" />
        <span className="absolute inset-0 bg-gradient-to-t from-ink-950/50 via-transparent to-transparent" />
        <span className="absolute left-4 top-4 rounded-full bg-white px-3 py-1 text-xs font-bold uppercase tracking-[0.1em] text-ink-950">{c.kind === "program" ? T.program : T.selfPaced}</span>
        {c.owned && (
          <span className="absolute right-4 top-4 inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-2.5 py-1 text-xs font-bold text-white">
            <Check className="size-3.5" strokeWidth={3} /> {T.enrolled}
          </span>
        )}
      </Link>

      <div className="flex flex-1 flex-col p-6 sm:p-7">
        <Link href={detail} className="font-display text-2xl font-bold leading-tight tracking-[-0.02em] text-fg hover:text-bean-700">
          {c.title}
        </Link>
        {c.tagline && <p className={cn("mt-2 line-clamp-2 text-base leading-relaxed text-fg-muted", lang === "hi" && "leading-[1.7]")}>{c.tagline}</p>}

        <div className="mt-4 flex items-center gap-3">
          <span className="grid size-9 place-items-center rounded-full bg-bean-100 text-xs font-bold text-bean-700">BS</span>
          <span className="text-sm leading-tight">
            <span className="block font-semibold text-fg">Bobby Singh</span>
            <span className="block text-fg-muted">MD, Red Bean Hospitality</span>
          </span>
        </div>

        <ul className="mt-5 flex flex-wrap gap-x-5 gap-y-2 border-t border-line pt-4 text-sm text-fg-muted">
          <li className="flex items-center gap-1.5"><PlayCircle className="size-4" /> {T.videos(c.lessons, clock(c.durationSec))}</li>
          {c.modulesCount > 0 && <li className="flex items-center gap-1.5"><Layers className="size-4" /> {T.parts(c.modulesCount)}</li>}
          <li className="flex items-center gap-1.5"><Users className="size-4" /> {T.learning(c.learners)}</li>
        </ul>

        {!c.owned && c.nextBatch && (
          <p className="mt-4 inline-flex w-fit items-center gap-2 rounded-full bg-amber-50 px-3 py-1.5 text-sm font-medium text-amber-900">
            <Users className="size-4" /> {T.nextBatch(c.nextBatch.name, c.nextBatch.seatsLeft)}
          </p>
        )}

        <div className="mt-auto flex flex-wrap items-center justify-between gap-4 pt-6">
          {c.owned ? (
            <span className="inline-flex items-center gap-1.5 text-base font-semibold text-emerald-700">
              <Check className="size-5" strokeWidth={2.5} /> {T.enrolled}
            </span>
          ) : (
            <span>
              <span className="font-display block text-2xl font-bold text-fg">{c.price ? formatINR(c.price) : T.onRequest}</span>
              {c.price ? <span className="text-sm text-fg-muted">+ GST</span> : null}
            </span>
          )}
          <Link
            href={c.owned ? learnHref(c) : detail}
            className={cn(
              "inline-flex min-h-12 items-center gap-2 rounded-full px-6 text-base font-semibold transition-colors",
              c.owned ? "bg-bean-600 text-white shadow-[var(--btn-glow)] hover:bg-bean-700" : "border border-line-strong bg-white text-fg hover:bg-surface-2",
            )}
          >
            {c.owned ? T.openCourse : T.viewDetails} <ArrowRight className="size-4" />
          </Link>
        </div>
      </div>
    </article>
  );
}

/** A course's sales page: what you learn, what is inside, the price and Buy now (or Open if it is yours). */
export function CourseDetailsView({ c }: { c: CatalogDetails }) {
  const { t } = useT();
  const T = t.courses;
  const [ask, setAsk] = useState(false);
  const [pending, start] = useTransition();
  const buy = () =>
    start(async () => {
      const res = await buyCourse(c.slug);
      setAsk(false);
      if (res.ok) toast.success(T.requested, { description: res.data.message });
      else toast.error(res.error);
    });
  const blocks: { title: string; items: string[] }[] = [
    { title: T.learnTitle, items: c.learn },
    { title: T.includesTitle, items: c.includes },
    { title: T.audienceTitle, items: c.audience },
  ].filter((b) => b.items.length > 0);

  return (
    <div className="space-y-6">
      <Link href="/student/courses" className="inline-flex min-h-11 items-center gap-2 text-base font-medium text-fg-muted hover:text-fg">
        <ArrowLeft className="size-5" /> {T.back}
      </Link>

      <section className="grid overflow-hidden rounded-3xl bg-[linear-gradient(120deg,var(--color-bean-50),#ffffff_58%)] text-fg ring-1 ring-bean-100 shadow-[0_14px_34px_-16px_rgb(var(--accent-rgb)/0.2)] lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <div className="order-2 flex flex-col justify-center p-6 sm:p-10 lg:order-1">
          <span className="w-fit rounded-full bg-white px-3 py-1 text-xs font-bold uppercase tracking-[0.1em] text-bean-700 ring-1 ring-bean-100">{c.kind === "program" ? T.program : T.selfPaced}</span>
          <h1 className="font-display mt-4 text-3xl font-extrabold leading-[1.1] tracking-[-0.02em] sm:text-[2.6rem]">{c.title}</h1>
          {c.tagline && <p className="mt-3 max-w-xl text-base leading-relaxed text-fg-muted sm:text-lg">{c.tagline}</p>}
          <div className="mt-6 flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-full bg-ink-950 text-sm font-bold text-white">{(c.coach?.name ?? "Bobby Singh").split(" ").map((w) => w[0]).join("").slice(0, 2)}</span>
            <span className="text-sm leading-tight">
              <span className="block font-semibold">{c.coach?.name ?? "Bobby Singh"}</span>
              <span className="block text-fg-muted">{c.coach?.title ?? "MD, Red Bean Hospitality"}</span>
            </span>
          </div>
          <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2 border-t border-bean-100 pt-5 text-sm text-fg-muted">
            {c.level && <li>{c.level}</li>}
            <li className="flex items-center gap-1.5"><PlayCircle className="size-4" /> {T.videos(c.lessons, clock(c.durationSec))}</li>
            {c.modulesCount > 0 && <li className="flex items-center gap-1.5"><Layers className="size-4" /> {T.parts(c.modulesCount)}</li>}
            <li className="flex items-center gap-1.5"><Users className="size-4" /> {T.learning(c.learners)}</li>
          </ul>
        </div>
        <div className="relative order-1 aspect-[16/9] lg:order-2 lg:aspect-auto lg:min-h-[22rem]">
          <Image src={c.coverUrl || DEFAULT_COVER} alt="" fill priority sizes="(min-width: 1024px) 560px, 100vw" className="object-cover" />
          
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0 space-y-6 lg:order-1">
          {c.description && <p className={cn(card, "p-6 text-[17px] leading-relaxed text-fg sm:p-7")}>{c.description}</p>}
          {blocks.map((b) => (
            <section key={b.title} className={cn(card, "p-6 sm:p-7")}>
              <h2 className="font-display text-xl font-semibold tracking-[-0.01em] text-fg">{b.title}</h2>
              <ul className="mt-4 grid grid-cols-1 gap-x-6 gap-y-3 md:grid-cols-2">
                {b.items.map((x) => (
                  <li key={x} className="flex items-start gap-3 text-base text-fg">
                    <Check className="mt-1 size-4 shrink-0 text-emerald-600" strokeWidth={3} /> {x}
                  </li>
                ))}
              </ul>
            </section>
          ))}
          <section className={cn(card, "p-6 sm:p-7")}>
            <h2 className="font-display text-xl font-semibold tracking-[-0.01em] text-fg">{T.partsTitle}</h2>
            <ol className="mt-4 divide-y divide-line">
              {c.modules.map((m, i) => (
                <li key={m.title} className="flex items-center gap-4 py-3.5">
                  <span className="grid size-10 shrink-0 place-items-center rounded-full bg-bean-100 text-sm font-bold text-bean-700">{i + 1}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-base font-medium text-fg">{m.title}</span>
                    <span className="text-sm text-fg-muted">{T.partMeta(m.lessons, m.weeks)}</span>
                  </span>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <aside className="min-w-0 lg:sticky lg:top-24 lg:order-2 lg:h-fit">
          <div className={cn(card, "overflow-hidden")}>
            <div className="p-6 sm:p-7">
              {c.owned ? (
                <>
                  <p className="text-base font-semibold text-emerald-700">{T.enrolled}</p>
                  <Link href={learnHref(c)} className="mt-4 flex min-h-14 w-full items-center justify-center gap-2 rounded-full bg-bean-600 shadow-[var(--btn-glow)] px-6 text-lg font-semibold text-white hover:bg-bean-700">
                    <PlayCircle className="size-5" /> {T.openCourse}
                  </Link>
                </>
              ) : (
                <>
                  <div className="font-display text-4xl font-bold tracking-[-0.02em] text-fg">{c.price ? formatINR(c.price) : T.onRequest}</div>
                  {c.price ? <p className="mt-1 text-sm text-fg-muted">{T.priceGst(formatINR(c.price))}</p> : null}
                  {c.nextBatch && <p className="mt-4 rounded-lg bg-amber-50 px-3 py-2 text-sm font-medium text-amber-900">{T.nextBatch(c.nextBatch.name.split(" · ")[0]!, c.nextBatch.seatsLeft)}</p>}
                  <button onClick={() => setAsk(true)} className="mt-5 flex min-h-14 w-full items-center justify-center rounded-full bg-bean-600 shadow-[var(--btn-glow)] px-6 text-lg font-semibold text-white hover:bg-bean-700">
                    {T.buyNow}
                  </button>
                </>
              )}
              <ul className="mt-6 space-y-2.5 border-t border-line pt-5 text-base text-fg">
                {[
                  [PlayCircle, T.videos(c.lessons, clock(c.durationSec))],
                  [Layers, t.learn.incParts(c.modulesCount)],
                  [MessageCircleQuestion, t.learn.incAsk],
                  [Award, t.learn.incCert],
                ].map(([Icon, text], i) => {
                  const I = Icon as typeof Award;
                  return (
                    <li key={i} className="flex items-start gap-3">
                      <I className="mt-0.5 size-5 shrink-0 text-fg-muted" />
                      <span>{text as string}</span>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        </aside>
      </div>

      <AnimatePresence>
        {ask && (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => !pending && setAsk(false)} className="fixed inset-0 z-[70] bg-ink-950/50 backdrop-blur-sm" />
            <motion.div role="dialog" aria-modal initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 16 }} className="fixed inset-x-4 top-1/2 z-[71] mx-auto max-w-md -translate-y-1/2 rounded-3xl bg-surface p-6 shadow-2xl sm:p-7">
              <h2 className="text-xl font-semibold text-fg">{T.confirmTitle(c.title)}</h2>
              <p className="mt-2 text-base text-fg-muted">{T.confirmBody(c.total ? formatINR(c.total) : "")}</p>
              <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                <button onClick={() => setAsk(false)} disabled={pending} className="min-h-12 rounded-full border border-line-strong px-6 text-base font-semibold text-fg hover:bg-surface-2">
                  {T.cancel}
                </button>
                <button onClick={buy} disabled={pending} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-bean-600 shadow-[var(--btn-glow)] px-6 text-base font-semibold text-white hover:bg-bean-700">
                  {pending && <Loader2 className="size-4 animate-spin" />} {T.confirmYes}
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
