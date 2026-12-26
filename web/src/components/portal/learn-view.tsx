"use client";

import { Bar, PageHeader, PlayBadge, SearchBox, Segmented, ShowMore, btnPrimary, btnSecondary, card, labelCls, matches, panel } from "./ui";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BarChart3,
  BookOpen,
  CalendarClock,
  Clock,
  Check,
  ChevronDown,
  FileText,
  Layers,
  Loader2,
  Lock,
  MessageCircleQuestion,
  Play,
  PlayCircle,
  Radio,
  Video,
} from "lucide-react";
import { toast } from "sonner";
import { useT, useFmt } from "@/components/i18n";
import type { ClassSession, Course, Lesson, ProgramModule } from "@/lib/types";
import { useProgressVersion, withLocalProgress } from "@/lib/lesson-progress";
import { FEATURES } from "@/lib/features";
import { cn, secondsLabel } from "@/lib/utils";
import Image from "next/image";
import { DEFAULT_COVER } from "@/lib/course-covers";

const EASE = [0.16, 1, 0.3, 1] as const;

type Tab = "recordings" | "course";

/** A course with this device's progress folded in. */
type Mine = {
  course: Course;
  modules: ProgramModule[];
  all: Lesson[];
  done: number;
  totalSec: number;
  pct: number;
  resume: Lesson | undefined;
};

/**
 * "My learning", in the Udemy way: a grid of my courses with progress; open one and you get the course page
 * (what it is, a big Continue button, the full list of parts and lessons).
 * Built for older / non-technical students: big rows, plain words, no hidden gestures.
 */
export function LearnView({
  courses,
  recordings = [],
}: {
  courses: Course[];
  /** Class recordings; only shown while live classes are on (lib/features.ts). */
  recordings?: ClassSession[];
}) {
  const { t } = useT();
  const params = useSearchParams();
  const router = useRouter();
  const hydrated = useProgressVersion() > 0;

  const mine: Mine[] = courses.map((course) => {
    const modules = course.modules.map((m) => ({ ...m, lessons: m.lessons.map((l) => withLocalProgress(l, hydrated)) }));
    const all = modules.flatMap((m) => m.lessons);
    const done = all.filter((l) => l.completed).length;
    return {
      course,
      modules,
      all,
      done,
      totalSec: all.reduce((a, l) => a + l.durationSec, 0),
      pct: all.length ? Math.round((done / all.length) * 100) : 0,
      resume: all.find((l) => !l.completed && !l.locked && l.watchedSec > 0) ?? all.find((l) => !l.completed && !l.locked),
    };
  });

  const [tab, setTab] = useState<Tab>(FEATURES.live && params.get("session") ? "recordings" : "course");
  const highlight = Number(params.get("session")) || null;
  // One course = go straight to it; several = the grid first.
  const slug = params.get("course");
  const active = mine.find((m) => m.course.slug === slug) ?? (mine.length === 1 ? mine[0] : undefined);

  // Long lists: a filter by state, a search box and 5 at a time.
  type Filter = "all" | "progress" | "new" | "finished";
  const stateOf = (m: Mine): Exclude<Filter, "all"> => (m.pct >= 100 ? "finished" : m.done > 0 || m.all.some((l) => l.watchedSec > 0) ? "progress" : "new");
  const [filter, setFilter] = useState<Filter>("all");
  const [q, setQ] = useState("");
  const STEP = 5;
  const [limit, setLimit] = useState(STEP);
  const count = (f: Filter) => (f === "all" ? mine.length : mine.filter((m) => stateOf(m) === f).length);
  const order: Record<Exclude<Filter, "all">, number> = { progress: 0, new: 1, finished: 2 };
  const listed = mine
    .filter((m) => (filter === "all" || stateOf(m) === filter) && matches(q, m.course.title, m.course.tagline))
    .sort((a, b) => order[stateOf(a)] - order[stateOf(b)]);
  const reset = () => setLimit(STEP);

  return (
    <div className="space-y-6">
      {active ? (
        <CoursePage mine={active} canGoBack={mine.length > 1} />
      ) : (
        <>
          <PageHeader icon={BookOpen} title={t.learn.title} sub={<>{t.learn.sub}</>} />
          {FEATURES.live && (
            <div role="tablist" className="grid grid-cols-2 gap-1 rounded-xl bg-surface-2 p-1 sm:w-fit">
              {(
                [
                  ["course", t.learn.tabLessons, BookOpen],
                  ["recordings", t.learn.tabRecordings, Video],
                ] as const
              ).map(([k, label, Icon]) => (
                <button
                  key={k}
                  role="tab"
                  aria-selected={tab === k}
                  onClick={() => setTab(k)}
                  className={cn("relative flex min-h-12 items-center justify-center gap-2 rounded-lg px-5 text-base font-semibold", tab === k ? "text-fg" : "text-fg-muted hover:text-fg")}
                >
                  {tab === k && <motion.span layoutId="learn-tab" transition={{ type: "spring", stiffness: 400, damping: 32 }} className="absolute inset-0 rounded-lg bg-surface shadow-sm ring-1 ring-line" />}
                  <Icon className="relative size-5" />
                  <span className="relative">{label}</span>
                </button>
              ))}
            </div>
          )}
          {FEATURES.live && tab === "recordings" ? (
            <Recordings items={recordings} highlight={highlight} />
          ) : (
            <div className="space-y-4">
              {mine.length > 3 && (
                <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                  <Segmented
                    id="learn-filter"
                    value={filter}
                    onChange={(f) => {
                      setFilter(f);
                      reset();
                    }}
                    className="overflow-x-auto"
                    items={[
                      { key: "all", label: t.common.all, count: count("all") },
                      { key: "progress", label: t.learn.filterInProgress, count: count("progress") },
                      { key: "new", label: t.learn.filterNotStarted, count: count("new") },
                      { key: "finished", label: t.learn.filterFinished, count: count("finished") },
                    ]}
                  />
                  {mine.length > 5 && (
                    <SearchBox
                      value={q}
                      onChange={(v) => {
                        setQ(v);
                        reset();
                      }}
                      placeholder={t.learn.searchPh}
                      className="w-full lg:max-w-xs"
                    />
                  )}
                </div>
              )}
              <ul className="space-y-4">
                {listed.slice(0, limit).map((m, i) => (
                  <motion.li key={m.course.slug} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 4) * 0.05, duration: 0.45, ease: EASE }}>
                    <CourseCard mine={m} onOpen={() => router.push(`/student/learn?course=${m.course.slug}`)} />
                  </motion.li>
                ))}
                {mine.length === 0 && (
                  <li className="col-span-full flex flex-col items-center gap-5 rounded-xl border border-dashed border-line-strong p-10 text-center text-base text-fg-muted">
                    {t.learn.noCourses}
                    <Link href="/student/courses" className={btnPrimary}>
                      {t.courses.chooseCourse} <ArrowRight className="size-4" />
                    </Link>
                  </li>
                )}
                {mine.length > 0 && listed.length === 0 && <li className="rounded-xl border border-dashed border-line-strong p-10 text-center text-base text-fg-muted">{t.common.noMatch}</li>}
              </ul>
              <ShowMore shown={limit} total={listed.length} step={STEP} onChange={setLimit} moreLabel={t.common.showMore} lessLabel={t.common.showLess} />
            </div>
          )}
        </>
      )}
    </div>
  );
}

/** One course in "My learning": a wide row with the photo, what comes next, the progress and one big button. */
function CourseCard({ mine, onOpen }: { mine: Mine; onOpen: () => void }) {
  const { t } = useT();
  const { course, pct, done, all, totalSec, resume } = mine;
  const cta = pct >= 100 ? t.learn.reviewCourse : done === 0 ? t.learn.start : t.learn.resume;
  return (
    <button
      onClick={onOpen}
      className={cn(card, "@container group grid w-full overflow-hidden text-left transition-colors hover:border-line-strong")}
    >
      <span className="grid grid-cols-1 @2xl:grid-cols-[minmax(0,15rem)_minmax(0,1fr)] @4xl:grid-cols-[minmax(0,15rem)_minmax(0,1fr)_minmax(0,15rem)]">
        <span className="relative m-4 mb-0 block aspect-[16/9] overflow-hidden rounded-lg bg-surface-2 @2xl:mb-4 @2xl:mr-0 @2xl:aspect-auto @2xl:min-h-[10rem]">
          <Image src={course.cover || DEFAULT_COVER} alt="" fill sizes="(min-width: 1024px) 304px, 100vw" className="object-cover transition-transform duration-700 ease-[cubic-bezier(.16,1,.3,1)] group-hover:scale-[1.02]" />
          <span className="absolute left-2.5 top-2.5 rounded-md bg-white/95 px-2 py-0.5 text-xs font-medium text-ink-900">{course.kind === "program" ? t.learn.program : t.learn.shortCourse}</span>
        </span>

        <span className="flex min-w-0 flex-col p-5 sm:p-6">
          <span className="font-display text-xl font-semibold leading-snug tracking-[-0.015em] text-fg">{course.title}</span>
          <span className="mt-1 text-base text-fg-muted">
            {(course.coach?.name ?? "Bobby Singh")} · {t.learn.partMeta(all.length, clock(totalSec))}
          </span>
          {resume && (
            <span className={cn(panel, "mt-4 flex items-start gap-3 p-3.5")}>
              <PlayCircle className="mt-0.5 size-5 shrink-0 text-fg-muted" strokeWidth={1.75} />
              <span className="min-w-0">
                <span className={cn(labelCls, "block")}>{t.home.upNext}</span>
                <span className="block truncate text-base font-medium text-fg">{resume.title}</span>
              </span>
            </span>
          )}
        </span>

        <span className="flex flex-col justify-center gap-3.5 border-t border-line p-5 sm:p-6 @2xl:col-span-2 @4xl:col-span-1 @4xl:border-l @4xl:border-t-0">
          <span className="flex items-end justify-between gap-3">
            <span>
              <span className="font-display block text-3xl font-semibold tracking-[-0.02em] text-fg tabular-nums">{pct}%</span>
              <span className="text-sm text-fg-muted">{done === 0 ? t.learn.startCourse : t.learn.pctDone(pct)}</span>
            </span>
            <span className="text-sm text-fg-muted tabular-nums">{done}/{all.length}</span>
          </span>
          <Bar pct={pct} />
          <span className={cn(btnPrimary, "group-hover:bg-bean-700")}>
            <Play className="size-4 fill-current" /> {cta}
          </span>
        </span>
      </span>
    </button>
  );
}

/**
 * The course page as a "watch page" (design B, picked Dec 5 from design/course-page-looks): a big card with the
 * next lesson to play, the course name with one clear button, tabs (Overview / About / Certificate), and the full
 * lesson list beside it (sticky on desktop). Every state of the course is worded: start, continue, waiting for the
 * next week (everything open is watched), finished, and no lessons yet.
 */
type Step = "empty" | "start" | "continue" | "waiting" | "finished";
type Tab2 = "overview" | "about" | "cert";

function CoursePage({ mine, canGoBack }: { mine: Mine; canGoBack: boolean }) {
  const { t } = useT();
  const { fmtDate } = useFmt();
  const router = useRouter();
  const L = t.learn;
  const { course, modules, all, done, totalSec, pct, resume } = mine;

  // Where the student stands
  const later = all.filter((l) => l.locked && !l.completed);
  const toWatch = all.filter((l) => !l.locked && !l.completed);
  const nextLocked = later[0];
  const watchedSec = all.reduce((a, l) => a + (l.completed ? l.durationSec : Math.min(l.watchedSec, l.durationSec)), 0);
  const leftSec = Math.max(0, totalSec - watchedSec);
  const step: Step = all.length === 0 ? "empty" : done >= all.length ? "finished" : resume ? (done > 0 || resume.watchedSec > 0 ? "continue" : "start") : "waiting";
  const program = course.kind === "program";
  const nextModule = nextLocked ? modules.find((m) => m.id === nextLocked.moduleId) : undefined;
  // A whole part that has not opened yet: none of its lessons are open or done (only then is its first week the answer).
  const partClosed = (m: ProgramModule) => m.lessons.length > 0 && m.lessons.every((l) => l.locked && !l.completed);
  const waitingText = nextLocked?.releaseAt
    ? L.waitingOn(fmtDate(nextLocked.releaseAt))
    : program && nextModule && partClosed(nextModule)
      ? L.waitingWeek(nextModule.weekFrom)
      : program
        ? L.waitingNext
        : L.waitingSoon;

  // Lesson list: the part you are on starts open
  const startOpen = resume?.moduleId ?? nextLocked?.moduleId ?? modules[0]?.id;
  const [openState, setOpenState] = useState<{ course: string; ids: number[] } | null>(null);
  const openIds = openState && openState.course === course.slug ? openState.ids : startOpen !== undefined ? [startOpen] : [];
  const toggle = (id: number) => setOpenState({ course: course.slug, ids: openIds.includes(id) ? openIds.filter((x) => x !== id) : [...openIds, id] });
  const [tab, setTab] = useState<Tab2>("overview");

  const play = (l: Lesson) => {
    if (l.locked) return toast(L.lockedToast);
    router.push(`/student/learn/${l.id}`);
  };
  const lessonNo = (l: Lesson) => all.indexOf(l) + 1;
  const partNo = (l: Lesson) => modules.findIndex((m) => m.id === l.moduleId) + 1;
  // The course photo, not the video poster: posters carry their own titles, which would clash with the caption.
  const poster = course.cover || DEFAULT_COVER;
  const watchedPct = resume && resume.durationSec ? Math.min(100, (resume.watchedSec / resume.durationSec) * 100) : 0;
  const coach = course.coach?.name ?? "Bobby Singh";

  // The one main button, under the player
  const mainAction =
    step === "continue" || step === "start" ? (
      <button type="button" onClick={() => resume && play(resume)} className={cn(btnPrimary, "w-full sm:w-auto")}>
        <Play className="size-4 fill-current" /> {step === "continue" ? L.continueLesson(lessonNo(resume!)) : L.startLesson(lessonNo(resume!))}
      </button>
    ) : step === "finished" ? (
      <Link href="/student/certificate" className={cn(btnPrimary, "w-full sm:w-auto")}>
        <Award className="size-[18px]" /> {L.seeCert}
      </Link>
    ) : step === "waiting" ? (
      <button type="button" onClick={() => all[0] && play(all[0])} className={cn(btnSecondary, "w-full sm:w-auto")}>
        <Play className="size-4 fill-current" /> {L.reviewCourse}
      </button>
    ) : null;

  const progressCard = (
    <section className={cn(card, "p-5")}>
      <h3 className="font-display text-base font-semibold text-fg">{L.progressTitle}</h3>
      <div className="mt-3 flex items-center gap-5">
        <Ring pct={pct} good={step === "finished"} />
        <dl className="min-w-0 flex-1 space-y-2">
          {[
            [L.statDone, done, "bg-emerald-500"],
            [L.statToWatch, toWatch.length, "bg-bean-600"],
            [L.statLater, later.length, "bg-ink-300"],
          ].map(([label, n, dot]) => (
            <div key={label as string} className="flex items-center gap-2.5 text-[15px]">
              <span aria-hidden className={cn("size-2.5 shrink-0 rounded-full", dot as string)} />
              <dt className="flex-1 text-fg-muted">{label as string}</dt>
              <dd className="font-display font-extrabold text-fg tabular-nums">{n as number}</dd>
            </div>
          ))}
        </dl>
      </div>
      {leftSec > 0 && step !== "finished" && (
        <p className="mt-4 flex items-center gap-2 rounded-xl bg-surface-2 px-3 py-2.5 text-sm font-medium text-fg">
          <Clock className="size-4 shrink-0 text-bean-600" strokeWidth={2} /> {L.timeLeft(clock(leftSec))}
        </p>
      )}
    </section>
  );
  const certCard = (
    <section className={cn(card, "p-5")}>
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-display flex items-center gap-2 text-base font-semibold text-fg">
          <span className="grid size-8 place-items-center rounded-lg bg-bean-600/10 text-bean-600"><Award className="size-[18px]" strokeWidth={2} /></span> {L.certTitle}
        </h3>
        {step !== "finished" && all.length > 0 && <span className="text-sm text-fg-muted">{L.certLeft(all.length - done)}</span>}
      </div>
      <p className="mt-2 text-[15px] leading-snug text-fg-muted">{step === "finished" ? L.certReady : L.certNeed(all.length)}</p>
      {all.length > 0 && <Bar pct={pct} tone="good" className="mt-3" />}
      <Link href="/student/certificate" className="mt-3 inline-flex min-h-10 items-center gap-1.5 text-[15px] font-medium text-fg underline-offset-4 hover:underline">
        {L.seeCert} <ArrowRight className="size-4" />
      </Link>
    </section>
  );

  return (
    <div className="space-y-4">
      {canGoBack && (
        <Link href="/student/learn" className="inline-flex min-h-10 items-center gap-2 text-[15px] font-medium text-fg-muted hover:text-fg">
          <ArrowLeft className="size-[18px]" /> {L.backAll}
        </Link>
      )}

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_380px] lg:grid-rows-[auto_1fr]">
        <div className="min-w-0 space-y-4 lg:col-start-1 lg:row-start-1">
          {/* 1. The player card: the next lesson, or what to do now */}
          <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, ease: EASE }} className="relative aspect-video overflow-hidden rounded-[24px] bg-ink-950 shadow-[0_14px_30px_-14px_rgb(60_20_10/0.45)]">
            <Image src={poster} alt="" fill priority sizes="(min-width: 1024px) 900px, 100vw" className={cn("object-cover", (step === "waiting" || step === "finished" || step === "empty") && "opacity-40")} />
            <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
            {(step === "continue" || step === "start") && resume ? (
              <>
                <button type="button" onClick={() => play(resume)} aria-label={step === "continue" ? L.continueLesson(lessonNo(resume)) : L.startLesson(lessonNo(resume))} className="group absolute inset-0 grid place-items-center">
                  <PlayBadge size="lg" />
                </button>
                <div className="pointer-events-none absolute inset-x-0 bottom-0 hidden p-4 text-white sm:block sm:p-6">
                  <p className="text-sm text-white/85">
                    {step === "continue" ? L.resume : L.start} · {L.part(partNo(resume))} · {L.lessonOf(lessonNo(resume), all.length)}
                  </p>
                  <h2 className="font-display mt-1 text-lg font-semibold leading-snug sm:text-2xl">{resume.title}</h2>
                  {resume.type !== "pdf" && resume.durationSec > 0 && (
                    <div className="mt-3 flex items-center gap-3">
                      <span className="block h-1.5 flex-1 overflow-hidden rounded-full bg-white/30">
                        <span className="block h-full rounded-full bg-bean-600" style={{ width: `${watchedPct}%` }} />
                      </span>
                      <span className="shrink-0 text-sm tabular-nums text-white/90">{L.watchedOfTime(clock(resume.watchedSec), clock(resume.durationSec))}</span>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="absolute inset-0 grid place-items-center p-6 text-center text-white">
                <div className="max-w-lg">
                  <span className={cn("mx-auto grid size-14 place-items-center rounded-full", step === "finished" ? "bg-emerald-600" : "bg-white/15")}>
                    {step === "finished" ? <Award className="size-7" strokeWidth={1.75} /> : <CalendarClock className="size-7" strokeWidth={1.75} />}
                  </span>
                  <h2 className="font-display mt-3 text-xl font-semibold sm:text-2xl">{step === "finished" ? L.stepFinished : step === "waiting" ? L.stepWaiting : L.partEmpty}</h2>
                  <p className="mt-1.5 text-[15px] leading-snug text-white/85">{step === "finished" ? L.finishedBody : step === "waiting" ? waitingText : L.noLessonsYet}</p>
                </div>
              </div>
            )}
          </motion.div>

          {/* Phones: the lesson caption sits under the small player instead of on it */}
          {(step === "continue" || step === "start") && resume && (
            <div className="-mt-1 sm:hidden">
              <p className="text-sm text-fg-muted">
                {step === "continue" ? L.resume : L.start} · {L.part(partNo(resume))} · {L.lessonOf(lessonNo(resume), all.length)}
              </p>
              <p className="mt-0.5 text-base font-semibold leading-snug text-fg">{resume.title}</p>
              {resume.type !== "pdf" && resume.durationSec > 0 && (
                <div className="mt-2 flex items-center gap-3">
                  <Bar pct={watchedPct} className="flex-1" />
                  <span className="shrink-0 text-sm tabular-nums text-fg-muted">{L.watchedOfTime(clock(resume.watchedSec), clock(resume.durationSec))}</span>
                </div>
              )}
            </div>
          )}

          {/* 2. The course and its one main button */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <h1 className="font-display text-[1.5rem] font-semibold leading-tight tracking-[-0.02em] text-fg sm:text-[1.7rem]">{course.title}</h1>
              <ul className="mt-1 flex flex-wrap gap-x-3.5 gap-y-0.5 text-sm text-fg-muted">
                <li>
                  {L.by} <span className="font-medium text-fg">{coach}</span>
                </li>
                <li>{program ? L.program : L.shortCourse}</li>
                <li>
                  {L.lessons(all.length)} · {clock(totalSec)}
                </li>
                {all.length > 0 && <li className="font-medium text-fg">{L.pctDone(pct)}</li>}
              </ul>
            </div>
            <div className="shrink-0">{mainAction}</div>
          </div>

        </div>

        {/* 4. The lesson list, beside the player (sticky on desktop) */}
        <aside className={cn(card, "flex min-w-0 flex-col overflow-hidden lg:sticky lg:top-24 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:max-h-[calc(100dvh-7.5rem)]")}>
          <div className="border-b border-line p-4 sm:p-5">
            <h2 className="font-display text-base font-semibold text-fg">{L.courseContent}</h2>
            <p className="mt-0.5 text-sm text-fg-muted">{L.contentDone(done, all.length, modules.length)}</p>
            {all.length > 0 && <Bar pct={pct} tone={step === "finished" ? "good" : "brand"} className="mt-2.5" />}
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain" data-lenis-prevent>
            {modules.map((m, mi) => {
              const total = m.lessons.length;
              const mDone = m.lessons.filter((l) => l.completed).length;
              const empty = total === 0;
              const finished = !empty && mDone === total;
              const closed = partClosed(m);
              const here = !finished && !closed && (resume ? resume.moduleId === m.id : nextLocked?.moduleId === m.id);
              const isOpen = openIds.includes(m.id);
              const when = !program ? null : mi === 4 ? L.ongoing : L.weeks(m.weekFrom, m.weekTo);
              return (
                <section key={m.id} className="border-b border-line last:border-b-0">
                  <button type="button" onClick={() => toggle(m.id)} aria-expanded={isOpen} className={cn("flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-surface-2/70 sm:px-5", isOpen ? "bg-surface-2/70" : "bg-surface-2/30")}>
                    <span className={cn("grid size-9 shrink-0 place-items-center rounded-full text-sm font-bold", finished ? "bg-emerald-600 text-white" : here ? "bg-bean-600 text-white shadow-[0_8px_18px_-8px_rgb(var(--accent-rgb)/0.6)]" : closed ? "bg-ink-100 text-fg-muted" : "border border-line-strong bg-surface text-fg-muted")}>
                      {finished ? <Check className="size-3.5" strokeWidth={3} /> : closed ? <Lock className="size-3" /> : mi + 1}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] font-semibold leading-snug text-fg">{m.title}</span>
                      <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-fg-muted">
                        {when && <span>{when}</span>}
                        {here && <span className="font-semibold text-bean-700">· {L.partNow}</span>}
                        {closed && program && <span>· {L.partOpensWeek(m.weekFrom)}</span>}
                        {empty && <span>· {L.partEmpty}</span>}
                      </span>
                    </span>
                    {!empty && <span className={cn("shrink-0 text-sm tabular-nums", finished ? "font-medium text-emerald-700" : "text-fg-muted")}>{mDone}/{total}</span>}
                    <ChevronDown className={cn("size-4 shrink-0 text-fg-muted transition-transform", isOpen && "rotate-180")} />
                  </button>
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.ol initial={{ height: 0 }} animate={{ height: "auto" }} exit={{ height: 0 }} transition={{ duration: 0.25, ease: EASE }} className="overflow-hidden bg-surface">
                        {empty ? (
                          <li className="border-t border-line px-5 py-4 text-sm text-fg-muted">{L.partEmpty}</li>
                        ) : (
                          m.lessons.map((l) => <LessonRow key={l.id} l={l} n={lessonNo(l)} current={resume?.id === l.id} onPlay={() => play(l)} compact />)
                        )}
                      </motion.ol>
                    )}
                  </AnimatePresence>
                </section>
              );
            })}
            {modules.length === 0 && <p className="px-5 py-8 text-center text-[15px] text-fg-muted">{L.noLessonsYet}</p>}
          </div>
        </aside>

        {/* 3. Tabs: overview, about, certificate (after the lesson list on phones) */}
        <div className="min-w-0 lg:col-start-1 lg:row-start-2">
          <div role="tablist" aria-label={course.title} className="flex w-full gap-1 overflow-x-auto rounded-2xl border border-white/90 bg-white/60 p-1 backdrop-blur sm:w-fit">
            {(
              [
                ["overview", L.tabOverview],
                ["about", L.aboutCourse],
                ["cert", L.certTitle],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                role="tab"
                aria-selected={tab === k}
                onClick={() => setTab(k)}
                className={cn("min-h-11 flex-1 shrink-0 whitespace-nowrap rounded-xl px-3 text-[15px] font-semibold sm:flex-none sm:px-4 transition-colors", tab === k ? "bg-bean-600 text-white shadow-[0_8px_18px_-8px_rgb(var(--accent-rgb)/0.6)]" : "text-fg-muted hover:bg-white/70 hover:text-fg")}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="pt-4">
            {tab === "overview" && <div className="grid grid-cols-1 gap-4 md:grid-cols-2">{progressCard}{certCard}</div>}
            {tab === "about" && (
              <section className={cn(card, "p-5 sm:p-6")}>
                {(course.description || course.tagline) && <p className="whitespace-pre-line text-base leading-relaxed text-fg">{course.description || course.tagline}</p>}
                <h3 className={cn("text-[15px] font-semibold text-fg", (course.description || course.tagline) && "mt-5 border-t border-line pt-5")}>{L.includes}</h3>
                <ul className="mt-3 grid grid-cols-1 gap-2.5 text-[15px] text-fg sm:grid-cols-2">
                  {[
                    [PlayCircle, L.incVideo(clock(totalSec))],
                    [Layers, L.incParts(modules.length)],
                    [FileText, L.incNotes],
                    [MessageCircleQuestion, L.incAsk],
                    [Award, L.incCert],
                    [BarChart3, course.level],
                  ].map(([Icon, text], i) => {
                    const I = Icon as typeof Play;
                    return (
                      <li key={i} className="flex items-center gap-3">
                        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-bean-600/10 text-bean-600"><I className="size-[18px]" strokeWidth={2} /></span>
                        <span>{text as string}</span>
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}
            {tab === "cert" && certCard}
          </div>
        </div>
      </div>
    </div>
  );
}

/** Round progress ring like the app: brand gradient (green when the course is finished) with the % in the middle. */
function Ring({ pct, good }: { pct: number; good?: boolean }) {
  const r = 44;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(100, pct));
  return (
    <span className="relative grid size-[104px] shrink-0 place-items-center">
      <svg viewBox="0 0 104 104" className="absolute inset-0 -rotate-90" aria-hidden>
        <defs>
          <linearGradient id="rb-ring" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" style={{ stopColor: "var(--color-bean-600)" }} />
            <stop offset="1" style={{ stopColor: "var(--color-bean-400)" }} />
          </linearGradient>
        </defs>
        <circle cx="52" cy="52" r={r} fill="none" strokeWidth="10" style={{ stroke: "var(--color-ink-100)" }} />
        <circle cx="52" cy="52" r={r} fill="none" strokeWidth="10" strokeLinecap="round" stroke={good ? "#059669" : "url(#rb-ring)"} strokeDasharray={c} strokeDashoffset={c * (1 - v / 100)} className="transition-[stroke-dashoffset] duration-700" />
      </svg>
      <span className="font-display text-[1.4rem] font-extrabold text-fg tabular-nums">{Math.round(v)}%</span>
    </span>
  );
}

function LessonRow({
  l,
  n,
  current,
  onPlay,
  compact = false,
}: {
  l: Lesson;
  n: number;
  current: boolean;
  onPlay: () => void;
  /** Tighter row for the lesson list beside the player. */
  compact?: boolean;
}) {
  const { t } = useT();
  const { fmtDate } = useFmt();
  const status = l.completed
    ? { text: t.learn.done, cls: "text-emerald-700" }
    : l.locked
      ? {
          text: l.releaseAt
            ? t.tabs.opensOn(fmtDate(l.releaseAt))
            : t.learn.locked,
          cls: "text-fg-muted",
        }
      : l.watchedSec > 0 && l.type !== "pdf"
        ? {
            text: t.learn.left(clock(l.durationSec - l.watchedSec)),
            cls: "text-fg",
          }
        : {
            text: l.type === "pdf" ? "PDF" : clock(l.durationSec),
            cls: "text-fg-muted",
          };
  const action = l.locked
    ? null
    : l.completed
      ? t.learn.watch
      : l.watchedSec > 0
        ? t.learn.resume
        : l.type === "pdf"
          ? t.learn.read
          : t.learn.watch;

  return (
    <li
      className={cn(
        "border-t border-line",
        current && "bg-bean-600/[0.06]",
      )}
    >
      <button
        onClick={onPlay}
        aria-disabled={l.locked}
        className={cn(
          compact ? "flex min-h-14 w-full items-center gap-3 py-2.5 pl-5 pr-4 text-left transition-colors hover:bg-surface-2" : "flex min-h-16 w-full items-center gap-4 py-3 pl-7 pr-5 text-left transition-colors hover:bg-surface-2",
          l.locked && "cursor-not-allowed",
        )}
      >
        <span
          className={cn(
            "grid size-7 shrink-0 place-items-center rounded-full text-xs font-medium",
            l.completed
              ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/20"
              : current
                ? "bg-bean-600 font-bold text-white"
                : l.locked
                ? "text-fg-muted"
                : "text-fg-muted ring-1 ring-line-strong",
          )}
        >
          {l.completed ? (
            <Check className="size-3.5" strokeWidth={3} />
          ) : l.locked ? (
            <Lock className="size-3.5" />
          ) : (
            n
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span
            className={cn(
              compact ? "block text-sm font-medium leading-snug" : "block text-[15px] font-medium leading-snug",
              l.locked ? "text-fg-muted" : "text-fg",
            )}
          >
            {l.title}
            {l.isPreview && (
              <span className="ml-2 rounded-md bg-surface-2 px-1.5 py-0.5 text-xs font-medium text-fg-muted">
                {t.learn.free}
              </span>
            )}
          </span>
          <span
            className={cn(
              "mt-0.5 flex items-center gap-1.5 text-sm",
              status.cls,
            )}
          >
            {l.type === "pdf" ? <FileText className="size-3.5" /> : null}
            {status.text}
          </span>
          {!l.completed && l.watchedSec > 0 && (
            <Bar pct={(l.watchedSec / l.durationSec) * 100} className="mt-2 h-1 w-full max-w-56" />
          )}
        </span>
        {action && (
          <span
            className={cn(
              compact ? "inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-bold" : "inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full px-4 text-sm font-bold",
              current
                ? "bg-bean-600 text-white shadow-[0_8px_18px_-8px_rgb(var(--accent-rgb)/0.6)]"
                : "border border-line bg-white/70 text-fg",
            )}
          >
            {l.type === "pdf" ? (
              <FileText className="size-4" />
            ) : (
              <Play className="size-4 fill-current" />
            )}
            {action}
          </span>
        )}
      </button>
    </li>
  );
}

/** "3:30", "0:12": exact, since demo clips are seconds long. Hour-long videos fall back to "1h 5m". */
function clock(sec: number) {
  if (sec >= 3600) return secondsLabel(sec);
  return `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, "0")}`;
}

function Recordings({
  items,
  highlight,
}: {
  items: ClassSession[];
  highlight: number | null;
}) {
  const { fmtDate } = useFmt();
  const { t } = useT();
  if (!items.length)
    return (
      <p className="rounded-xl border border-dashed border-line-strong py-12 text-center text-base text-fg-muted">
        {t.learn.recNone}
      </p>
    );
  const open = (s: ClassSession) =>
    s.recordingStatus === "ready"
      ? toast(t.learn.recSoon)
      : toast(t.learn.recProcessingToast);
  return (
    <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {items.map((s, i) => {
        const ready = s.recordingStatus === "ready";
        return (
          <motion.li
            key={s.id}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.04, duration: 0.5, ease: EASE }}
          >
            <button
              onClick={() => open(s)}
              className={cn(
                "group w-full overflow-hidden rounded-xl border bg-surface text-left transition-all duration-300",
                highlight === s.id
                  ? "border-bean-400 ring-4 ring-bean-500/10"
                  : "border-line",
              )}
            >
              <div className="relative aspect-video overflow-hidden bg-gradient-to-br from-ink-800 to-ink-950">
                <div className="absolute inset-0 grid place-items-center">
                  {ready ? (
                    <PlayBadge />
                  ) : s.recordingStatus === "recording" ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-bean-600 px-3.5 py-2 text-sm font-semibold text-white">
                      <Radio className="size-4 animate-pulse" />{" "}
                      {t.learn.recLive}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-2 text-sm font-medium text-white backdrop-blur">
                      <Loader2 className="size-4 animate-spin" />{" "}
                      {t.learn.recProcessing}
                    </span>
                  )}
                </div>
                {s.recordingDurationSec && (
                  <span className="absolute bottom-2 right-2 rounded bg-black/60 px-2 py-0.5 font-mono text-xs text-white">
                    {secondsLabel(s.recordingDurationSec)}
                  </span>
                )}
              </div>
              <div className="p-4">
                <div className="line-clamp-2 text-base font-semibold leading-snug text-fg">
                  {s.title}
                </div>
                <div className="mt-1 text-sm text-fg-muted">
                  {fmtDate(s.startsAt)} · {s.coach.name}
                </div>
              </div>
            </button>
          </motion.li>
        );
      })}
    </ul>
  );
}
