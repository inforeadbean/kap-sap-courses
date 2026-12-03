"use client";

import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useState, useTransition } from "react";
import { ArrowLeft, Award, BookOpen, Check, Layers, Loader2, MessageCircleQuestion, PlayCircle, Users } from "lucide-react";
import { toast } from "sonner";
import { useT } from "@/components/i18n";
import { buyCourse } from "@/lib/actions/student";
import { DEFAULT_COVER } from "@/lib/course-covers";
import type { CatalogCourse, CatalogDetails } from "@/lib/types";
import { cn, formatINR, secondsLabel } from "@/lib/utils";
import { PageHeader } from "./ui";

const EASE = [0.16, 1, 0.3, 1] as const;
const clock = (sec: number) => (sec >= 3600 ? secondsLabel(sec) : `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, "0")}`);
const learnHref = (c: Pick<CatalogCourse, "slug">) => `/student/learn?course=${c.slug}`;

/** The Courses tab, same as the app: Explore (every course, photo on the left) and My courses (the ones I have). */
export function CoursesView({ courses }: { courses: CatalogCourse[] }) {
  const { t } = useT();
  const T = t.courses;
  const [pane, setPane] = useState<"explore" | "mine">("explore");
  const shown = pane === "mine" ? courses.filter((c) => c.owned) : courses;
  return (
    <div className="space-y-7">
      <PageHeader icon={BookOpen} title={T.title} sub={T.sub} />
      <div role="tablist" className="grid grid-cols-2 gap-1 rounded-xl bg-surface-2 p-1 sm:w-fit">
        {(
          [
            ["explore", T.explore],
            ["mine", T.mine],
          ] as const
        ).map(([k, label]) => (
          <button key={k} role="tab" aria-selected={pane === k} onClick={() => setPane(k)} className={cn("relative flex min-h-12 items-center justify-center rounded-lg px-6 text-base font-semibold", pane === k ? "text-fg" : "text-fg-muted hover:text-fg")}>
            {pane === k && <motion.span layoutId="courses-pane" transition={{ type: "spring", stiffness: 400, damping: 32 }} className="absolute inset-0 rounded-lg bg-surface shadow-sm ring-1 ring-line" />}
            <span className="relative">{label}</span>
          </button>
        ))}
      </div>
      <ul className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        {shown.map((c, i) => (
          <motion.li key={c.slug} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06, duration: 0.5, ease: EASE }}>
            <CourseRow c={c} />
          </motion.li>
        ))}
        {shown.length === 0 && <li className="col-span-full rounded-2xl border border-dashed border-line-strong p-10 text-center text-base text-fg-muted">{T.noMine}</li>}
      </ul>
    </div>
  );
}

/** One course: the photo on the left, the details on the right. */
function CourseRow({ c }: { c: CatalogCourse }) {
  const { t } = useT();
  const T = t.courses;
  return (
    <div className="flex min-h-44 overflow-hidden rounded-2xl border border-line bg-surface transition-shadow hover:shadow-[0_18px_36px_-22px_rgb(0_0_0/0.35)]">
      <Link href={`/student/courses/${c.slug}`} className="relative block w-[38%] max-w-60 shrink-0 bg-surface-2" aria-label={c.title}>
        <Image src={c.coverUrl || DEFAULT_COVER} alt="" fill sizes="240px" className="object-cover" />
        <span className="absolute left-2.5 top-2.5 rounded-full bg-bean-600 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-white">{c.kind === "program" ? T.program : T.selfPaced}</span>
      </Link>
      <div className="flex min-w-0 flex-1 flex-col p-5">
        <Link href={`/student/courses/${c.slug}`} className="text-lg font-semibold leading-snug text-fg hover:underline sm:text-xl">
          {c.title}
        </Link>
        <p className="mt-1 text-sm text-fg-muted">Bobby Singh</p>
        <p className="mt-2 flex items-center gap-1.5 text-sm text-fg-muted">
          <PlayCircle className="size-4" /> {T.videos(c.lessons, clock(c.durationSec))}
        </p>
        <p className="mt-1 flex items-center gap-1.5 text-sm text-fg-muted">
          <Users className="size-4" /> {T.learning(c.learners)}
        </p>
        <div className="mt-auto flex items-center justify-between gap-3 pt-4">
          {c.owned ? <span className="text-base font-semibold text-emerald-700">{T.enrolled}</span> : <span className="text-lg font-bold text-fg">{c.price ? formatINR(c.price) : T.onRequest}</span>}
          <Link href={c.owned ? learnHref(c) : `/student/courses/${c.slug}`} className="inline-flex min-h-11 items-center rounded-full bg-bean-600 px-6 text-base font-semibold text-white transition-colors hover:bg-bean-500">
            {c.owned ? T.open : T.view}
          </Link>
        </div>
      </div>
    </div>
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

      <section className="relative overflow-hidden rounded-[28px] bg-ink-950 p-6 text-white grain sm:p-8">
        <div aria-hidden className="absolute -right-24 -top-24 size-80 rounded-full bg-bean-600/40 blur-3xl" />
        <div className="relative max-w-3xl">
          <span className="inline-flex rounded-full bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-white/80">{c.kind === "program" ? T.program : T.selfPaced}</span>
          <h1 className="font-display mt-4 text-3xl font-bold leading-tight tracking-tight sm:text-4xl">{c.title}</h1>
          {c.tagline && <p className="mt-3 text-base text-white/75 sm:text-lg">{c.tagline}</p>}
          <div className="mt-5 flex flex-wrap gap-2 text-sm text-white/85">
            {[c.level, T.videos(c.lessons, clock(c.durationSec)), T.learning(c.learners)].filter(Boolean).map((x) => (
              <span key={x} className="rounded-full border border-white/15 px-3 py-1">
                {x}
              </span>
            ))}
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-6 lg:order-1">
          {c.description && <p className="rounded-2xl border border-line bg-surface p-5 text-base leading-relaxed text-fg">{c.description}</p>}
          {blocks.map((b) => (
            <section key={b.title} className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
              <h2 className="text-xl font-semibold text-fg">{b.title}</h2>
              <ul className="mt-4 grid grid-cols-1 gap-x-6 gap-y-3 md:grid-cols-2">
                {b.items.map((x) => (
                  <li key={x} className="flex items-start gap-3 text-base text-fg">
                    <Check className="mt-1 size-4 shrink-0 text-emerald-600" strokeWidth={3} /> {x}
                  </li>
                ))}
              </ul>
            </section>
          ))}
          <section className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
            <h2 className="text-xl font-semibold text-fg">{T.partsTitle}</h2>
            <ol className="mt-4 divide-y divide-line">
              {c.modules.map((m, i) => (
                <li key={m.title} className="flex items-center gap-4 py-3">
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-bean-50 text-sm font-semibold text-bean-700">{i + 1}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-base font-medium text-fg">{m.title}</span>
                    <span className="text-sm text-fg-muted">{T.partMeta(m.lessons, m.weeks)}</span>
                  </span>
                </li>
              ))}
            </ol>
          </section>
          <section className="flex items-center gap-4 rounded-2xl border border-line bg-surface p-5 sm:p-6">
            <span className="grid size-14 shrink-0 place-items-center rounded-full bg-bean-600 text-xl font-bold text-white">{c.coach.name[0]}</span>
            <div>
              <div className="text-sm text-fg-muted">{T.coachTitle}</div>
              <div className="text-lg font-semibold text-fg">{c.coach.name}</div>
              <div className="text-sm text-fg-muted">{c.coach.title}</div>
            </div>
          </section>
        </div>

        <aside className="min-w-0 lg:sticky lg:top-24 lg:order-2 lg:h-fit">
          <div className="overflow-hidden rounded-2xl border border-line bg-surface shadow-[0_1px_2px_rgb(17_17_20/0.04)]">
            <div className="relative aspect-video w-full bg-surface-2">
              <Image src={c.coverUrl || DEFAULT_COVER} alt="" fill sizes="360px" className="object-cover" />
            </div>
            <div className="p-5">
              {c.owned ? (
                <>
                  <p className="text-base font-semibold text-emerald-700">{T.enrolled}</p>
                  <Link href={learnHref(c)} className="mt-4 flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-bean-600 px-6 text-lg font-semibold text-white hover:bg-bean-500">
                    <PlayCircle className="size-5" /> {T.openCourse}
                  </Link>
                </>
              ) : (
                <>
                  <div className="text-3xl font-bold text-fg">{c.price ? formatINR(c.price) : T.onRequest}</div>
                  {c.price ? <p className="mt-1 text-sm text-fg-muted">{T.priceGst(formatINR(c.price))}</p> : null}
                  {c.nextBatch && <p className="mt-3 text-sm text-fg-muted">{T.nextBatch(c.nextBatch.name.split(" · ")[0]!, c.nextBatch.seatsLeft)}</p>}
                  <button onClick={() => setAsk(true)} className="mt-4 flex min-h-14 w-full items-center justify-center rounded-2xl bg-bean-600 px-6 text-lg font-semibold text-white hover:bg-bean-500">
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
            <motion.div role="dialog" aria-modal initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 16 }} className="fixed inset-x-4 top-1/2 z-[71] mx-auto max-w-md -translate-y-1/2 rounded-3xl bg-surface p-6 shadow-2xl">
              <h2 className="text-xl font-semibold text-fg">{T.confirmTitle(c.title)}</h2>
              <p className="mt-2 text-base text-fg-muted">{T.confirmBody(c.total ? formatINR(c.total) : "")}</p>
              <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                <button onClick={() => setAsk(false)} disabled={pending} className="min-h-12 rounded-full border border-line-strong px-6 text-base font-semibold text-fg hover:bg-surface-2">
                  {T.cancel}
                </button>
                <button onClick={buy} disabled={pending} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-bean-600 px-6 text-base font-semibold text-white hover:bg-bean-500">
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
