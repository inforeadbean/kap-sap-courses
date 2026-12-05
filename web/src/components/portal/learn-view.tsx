"use client";

import { Bar, PageHeader, SearchBox, Segmented, ShowMore, btnPrimary, btnSecondary, card, labelCls, matches, panel } from "./ui";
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
  ChevronsUpDown,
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
                {mine.length === 0 && <li className="col-span-full rounded-xl border border-dashed border-line-strong p-10 text-center text-base text-fg-muted">{t.learn.noCourses}</li>}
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
 * The course page (Dec 5 redesign). One clear header with the progress strip, a "next step" card that says
 * exactly what to do now (start, continue, wait for the next week, or get the certificate), the parts with their
 * own progress and status, and a side column with the numbers, the certificate and what the course includes.
 */
type Step = "empty" | "start" | "continue" | "waiting" | "finished";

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
  const nextModule = nextLocked ? modules.find((m) => m.id === nextLocked.moduleId) : undefined;
  // A whole part that has not opened yet: none of its lessons are open or done (only then is its first week the answer).
  const partClosed = (m: ProgramModule) => m.lessons.length > 0 && m.lessons.every((l) => l.locked && !l.completed);
  const program = course.kind === "program";

  // Parts open/closed: the part you are on starts open
  const startOpen = resume?.moduleId ?? nextLocked?.moduleId ?? modules[0]?.id;
  const [openState, setOpenState] = useState<{ course: string; ids: number[] } | null>(null);
  const openIds = openState && openState.course === course.slug ? openState.ids : startOpen !== undefined ? [startOpen] : [];
  const allOpen = modules.length > 0 && modules.every((m) => openIds.includes(m.id));
  const setOpen = (ids: number[]) => setOpenState({ course: course.slug, ids });
  const toggle = (id: number) => setOpen(openIds.includes(id) ? openIds.filter((x) => x !== id) : [...openIds, id]);

  const play = (l: Lesson) => {
    if (l.locked) return toast(L.lockedToast);
    router.push(`/student/learn/${l.id}`);
  };
  const lessonNo = (l: Lesson) => all.indexOf(l) + 1;
  const moduleOf = (l: Lesson) => modules.find((m) => m.id === l.moduleId);
  const partNo = (l: Lesson) => modules.findIndex((m) => m.id === l.moduleId) + 1;

  return (
    <div className="space-y-5">
      {canGoBack && (
        <Link href="/student/learn" className="inline-flex min-h-10 items-center gap-2 text-[15px] font-medium text-fg-muted hover:text-fg">
          <ArrowLeft className="size-[18px]" /> {L.backAll}
        </Link>
      )}

      {/* 1. Header: what the course is, and how far along you are */}
      <motion.header initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, ease: EASE }} className={cn(card, "@container overflow-hidden")}>
        <div className="flex flex-col gap-5 p-5 sm:p-6 @3xl:flex-row @3xl:items-center">
          <div className="relative aspect-[16/9] w-full shrink-0 overflow-hidden rounded-lg bg-surface-2 @3xl:w-56">
            <Image src={course.cover || DEFAULT_COVER} alt="" fill priority sizes="(min-width: 1024px) 224px, 100vw" className="object-cover" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-fg-muted">
              <span className="rounded-md bg-surface-2 px-2 py-0.5 text-xs font-medium text-fg-muted">{program ? L.program : L.shortCourse}</span>
              <span>
                {L.by} <span className="font-medium text-fg">{course.coach?.name ?? "Bobby Singh"}</span>
              </span>
            </div>
            <h1 className="font-display mt-2 text-[1.6rem] font-semibold leading-tight tracking-[-0.02em] text-fg sm:text-[1.85rem]">{course.title}</h1>
            {course.tagline && <p className="mt-1 max-w-3xl text-base leading-relaxed text-fg-muted">{course.tagline}</p>}
            <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-fg-muted">
              <li className="flex items-center gap-1.5"><Layers className="size-4" strokeWidth={1.75} /> {L.incParts(modules.length).split(",")[0]}</li>
              <li className="flex items-center gap-1.5"><PlayCircle className="size-4" strokeWidth={1.75} /> {L.lessons(all.length)}</li>
              <li className="flex items-center gap-1.5"><Clock className="size-4" strokeWidth={1.75} /> {clock(totalSec)}</li>
              {course.level && <li className="flex items-center gap-1.5"><BarChart3 className="size-4" strokeWidth={1.75} /> {course.level}</li>}
            </ul>
          </div>
        </div>
        {all.length > 0 && (
          <div className="flex flex-col gap-2 border-t border-line bg-surface-2/50 px-5 py-4 sm:flex-row sm:items-center sm:gap-5 sm:px-6">
            <span className="font-display text-xl font-semibold tabular-nums text-fg">{pct}%</span>
            <Bar pct={pct} tone={step === "finished" ? "good" : "brand"} className="h-2 w-full shrink-0 sm:w-auto sm:flex-1" />
            <span className="text-sm text-fg-muted">
              {L.finished(done, all.length)}
              {leftSec > 0 && step !== "finished" ? ` · ${L.timeLeft(clock(leftSec))}` : ""}
            </span>
          </div>
        )}
      </motion.header>

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-5">
          {/* 2. Next step: one clear thing to do */}
          <NextStep
            step={step}
            lesson={resume}
            meta={resume ? `${L.part(partNo(resume))} · ${moduleOf(resume)?.title ?? ""} · ${L.lessonOf(lessonNo(resume), all.length)}` : ""}
            waitingText={
              nextLocked?.releaseAt
                ? L.waitingOn(fmtDate(nextLocked.releaseAt))
                : program && nextModule && partClosed(nextModule)
                  ? L.waitingWeek(nextModule.weekFrom)
                  : program
                    ? L.waitingNext
                    : L.waitingSoon
            }
            onPlay={() => resume && play(resume)}
            onAgain={() => all[0] && play(all[0])}
          />

          {/* 3. The parts and their lessons */}
          <section>
            <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-semibold tracking-[-0.01em] text-fg">{L.courseContent}</h2>
                <p className="mt-0.5 text-sm text-fg-muted">{L.contentMeta(modules.length, all.length, clock(totalSec))}</p>
              </div>
              {modules.length > 1 && (
                <button type="button" onClick={() => setOpen(allOpen ? [] : modules.map((m) => m.id))} className="inline-flex min-h-10 items-center gap-1.5 rounded-lg px-2 text-[15px] font-medium text-fg underline-offset-4 hover:underline">
                  <ChevronsUpDown className="size-4 text-fg-muted" /> {allOpen ? L.closeAll : L.openAll}
                </button>
              )}
            </div>
            <div className={cn(card, "divide-y divide-line overflow-hidden")}>
              {modules.map((m, mi) => {
                const total = m.lessons.length;
                const mDone = m.lessons.filter((l) => l.completed).length;
                const empty = total === 0;
                const finished = !empty && mDone === total;
                const locked = partClosed(m);
                // The part you are on: where you continue, or (when everything open is watched) where the next lesson waits.
                const here = !finished && !locked && (resume ? resume.moduleId === m.id : nextLocked?.moduleId === m.id);
                const isOpen = openIds.includes(m.id);
                const when = !program ? null : m.weekFrom >= 1 && m.weekTo >= m.weekFrom && !(mi === 4) ? L.weeks(m.weekFrom, m.weekTo) : L.ongoing;
                const len = m.lessons.reduce((a, l) => a + l.durationSec, 0);
                return (
                  <section key={m.id}>
                    <button onClick={() => toggle(m.id)} aria-expanded={isOpen} className={cn("flex w-full items-center gap-4 px-5 py-4 text-left transition-colors hover:bg-surface-2/60", isOpen && "bg-surface-2/40")}>
                      <span className={cn("grid size-9 shrink-0 place-items-center rounded-full text-sm font-semibold", finished ? "bg-emerald-600 text-white" : here ? "bg-ink-900 text-white" : "border border-line-strong bg-surface text-fg-muted")}>
                        {finished ? <Check className="size-4" strokeWidth={3} /> : locked ? <Lock className="size-3.5" /> : mi + 1}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-fg-muted">
                          {L.part(mi + 1)}
                          {when ? ` · ${when}` : ""}
                          {here && <span className="inline-flex items-center gap-1 rounded-md bg-bean-50 px-1.5 py-px text-xs font-semibold text-bean-700"><span aria-hidden className="size-1.5 rounded-full bg-bean-600" />{L.partNow}</span>}
                          {finished && <span className="rounded-md bg-emerald-50 px-1.5 py-px text-xs font-semibold text-emerald-700">{L.done}</span>}
                          {locked && program && <span className="rounded-md bg-surface-2 px-1.5 py-px text-xs font-medium text-fg-muted">{L.partOpensWeek(m.weekFrom)}</span>}
                        </span>
                        <span className="mt-0.5 block text-base font-semibold leading-snug text-fg">{m.title}</span>
                        {empty ? (
                          <span className="mt-0.5 block text-sm text-fg-muted">{L.partEmpty}</span>
                        ) : (
                          <span className="mt-2 flex items-center gap-3">
                            <Bar pct={(mDone / total) * 100} tone={finished ? "good" : "brand"} className="h-1 max-w-48 flex-1" />
                            <span className="shrink-0 text-sm tabular-nums text-fg-muted">
                              {mDone}/{L.partMeta(total, clock(len))}
                            </span>
                          </span>
                        )}
                      </span>
                      <ChevronDown className={cn("size-5 shrink-0 text-fg-muted transition-transform", isOpen && "rotate-180")} />
                    </button>
                    <AnimatePresence initial={false}>
                      {isOpen && (
                        <motion.ol initial={{ height: 0 }} animate={{ height: "auto" }} exit={{ height: 0 }} transition={{ duration: 0.3, ease: EASE }} className="overflow-hidden border-t border-line bg-surface">
                          {empty ? (
                            <li className="px-5 py-5 text-sm text-fg-muted sm:pl-[4.5rem]">{L.partEmpty}</li>
                          ) : (
                            m.lessons.map((l) => <LessonRow key={l.id} l={l} n={lessonNo(l)} current={resume?.id === l.id} onPlay={() => play(l)} />)
                          )}
                        </motion.ol>
                      )}
                    </AnimatePresence>
                  </section>
                );
              })}
              {modules.length === 0 && <p className="px-5 py-8 text-center text-base text-fg-muted">{L.noLessonsYet}</p>}
            </div>
          </section>

          {course.description && (
            <section className={cn(card, "p-5 sm:p-6")}>
              <h2 className="font-display text-base font-semibold text-fg">{L.aboutCourse}</h2>
              <p className="mt-2 whitespace-pre-line text-base leading-relaxed text-fg-muted">{course.description}</p>
            </section>
          )}
        </div>

        {/* 4. Side: numbers, certificate, what is included */}
        <aside className="min-w-0 space-y-5 lg:sticky lg:top-24">
          <section className={cn(card, "p-5")}>
            <h2 className="font-display text-base font-semibold text-fg">{L.progressTitle}</h2>
            <dl className="mt-3 grid grid-cols-3 divide-x divide-line rounded-lg border border-line text-center">
              {[
                [L.statDone, done, "text-emerald-700"],
                [L.statToWatch, toWatch.length, "text-fg"],
                [L.statLater, later.length, "text-fg-muted"],
              ].map(([label, n, cls]) => (
                <div key={label as string} className="px-2 py-3">
                  <dd className={cn("font-display text-xl font-semibold tabular-nums", cls as string)}>{n as number}</dd>
                  <dt className="mt-0.5 text-xs leading-tight text-fg-muted">{label as string}</dt>
                </div>
              ))}
            </dl>
            {leftSec > 0 && step !== "finished" && (
              <p className="mt-3 flex items-center gap-2 text-sm text-fg-muted">
                <Clock className="size-4 shrink-0" strokeWidth={1.75} /> {L.timeLeft(clock(leftSec))}
              </p>
            )}
          </section>

          <section className={cn(card, "p-5")}>
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display flex items-center gap-2 text-base font-semibold text-fg">
                <Award className="size-[18px] text-fg-muted" strokeWidth={1.75} /> {L.certTitle}
              </h2>
              {step !== "finished" && all.length > 0 && <span className="text-sm text-fg-muted">{L.certLeft(all.length - done)}</span>}
            </div>
            <p className="mt-2 text-[15px] leading-snug text-fg-muted">{step === "finished" ? L.certReady : L.certNeed(all.length)}</p>
            {all.length > 0 && <Bar pct={pct} tone="good" className="mt-3" />}
            <Link href="/student/certificate" className="mt-3 inline-flex min-h-10 items-center gap-1.5 text-[15px] font-medium text-fg underline-offset-4 hover:underline">
              {L.seeCert} <ArrowRight className="size-4" />
            </Link>
          </section>

          <section className={cn(card, "p-5")}>
            <h2 className="font-display text-base font-semibold text-fg">{L.includes}</h2>
            <ul className="mt-3 space-y-2.5 text-[15px] text-fg">
              {[
                [PlayCircle, L.incVideo(clock(totalSec))],
                [Layers, L.incParts(modules.length)],
                [FileText, L.incNotes],
                [MessageCircleQuestion, L.incAsk],
                [Award, L.incCert],
              ].map(([Icon, text], i) => {
                const I = Icon as typeof Play;
                return (
                  <li key={i} className="flex items-start gap-3">
                    <I className="mt-0.5 size-[18px] shrink-0 text-fg-muted" strokeWidth={1.75} />
                    <span>{text as string}</span>
                  </li>
                );
              })}
            </ul>
          </section>
        </aside>
      </div>
    </div>
  );
}

/** The one thing to do now, worded for each state of the course. */
function NextStep({ step, lesson, meta, waitingText, onPlay, onAgain }: { step: Step; lesson?: Lesson; meta: string; waitingText: string; onPlay: () => void; onAgain: () => void }) {
  const { t } = useT();
  const L = t.learn;
  if (step === "empty") return null;
  const watchedPct = lesson && lesson.durationSec ? Math.min(100, (lesson.watchedSec / lesson.durationSec) * 100) : 0;
  const icon =
    step === "finished" ? <Award className="size-5" strokeWidth={1.75} /> : step === "waiting" ? <CalendarClock className="size-5" strokeWidth={1.75} /> : <Play className="ml-0.5 size-5 fill-current" />;
  const title = step === "finished" ? L.stepFinished : step === "waiting" ? L.stepWaiting : step === "continue" ? L.stepContinue : L.stepStart;

  return (
    <motion.section initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, delay: 0.05, ease: EASE }} className={cn(card, "@container p-5 sm:p-6")}>
      <div className="flex flex-col gap-5 @xl:flex-row @xl:items-center">
        <span className={cn("grid size-12 shrink-0 place-items-center rounded-full", step === "finished" ? "bg-emerald-50 text-emerald-700" : step === "waiting" ? "bg-surface-2 text-fg-muted" : "bg-bean-600 text-white")}>{icon}</span>
        <div className="min-w-0 flex-1">
          <p className={labelCls}>{title}</p>
          {(step === "continue" || step === "start") && lesson ? (
            <>
              <h2 className="font-display mt-1 text-xl font-semibold leading-snug text-fg">{lesson.title}</h2>
              <p className="mt-0.5 text-sm text-fg-muted">{meta}</p>
              {step === "continue" && lesson.type !== "pdf" && lesson.durationSec > 0 && (
                <div className="mt-3 flex max-w-md items-center gap-3">
                  <Bar pct={watchedPct} className="flex-1" />
                  <span className="shrink-0 text-sm tabular-nums text-fg-muted">{L.left(clock(Math.max(0, lesson.durationSec - lesson.watchedSec)))}</span>
                </div>
              )}
            </>
          ) : (
            <p className="mt-1 text-base leading-snug text-fg">{step === "finished" ? L.finishedBody : waitingText}</p>
          )}
        </div>
        <div className="flex shrink-0 flex-col gap-2 @xl:w-52">
          {(step === "continue" || step === "start") && (
            <button type="button" onClick={onPlay} className={cn(btnPrimary, "w-full")}>
              <Play className="size-4 fill-current" /> {step === "continue" ? L.resume : L.start}
            </button>
          )}
          {step === "finished" && (
            <>
              <Link href="/student/certificate" className={cn(btnPrimary, "w-full")}>
                <Award className="size-[18px]" /> {L.seeCert}
              </Link>
              <button type="button" onClick={onAgain} className={cn(btnSecondary, "w-full")}>
                {L.reviewCourse}
              </button>
            </>
          )}
          {step === "waiting" && (
            <button type="button" onClick={onAgain} className={cn(btnSecondary, "w-full")}>
              {L.reviewCourse}
            </button>
          )}
        </div>
      </div>
    </motion.section>
  );
}

function LessonRow({
  l,
  n,
  current,
  onPlay,
}: {
  l: Lesson;
  n: number;
  current: boolean;
  onPlay: () => void;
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
        current && "bg-surface-2/70",
      )}
    >
      <button
        onClick={onPlay}
        aria-disabled={l.locked}
        className={cn(
          "flex min-h-16 w-full items-center gap-4 py-3 pl-7 pr-5 text-left transition-colors hover:bg-surface-2",
          l.locked && "cursor-not-allowed",
        )}
      >
        <span
          className={cn(
            "grid size-7 shrink-0 place-items-center rounded-full text-xs font-medium",
            l.completed
              ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/20"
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
              "block text-[15px] font-medium leading-snug",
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
              "inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-lg px-3.5 text-sm font-semibold",
              current
                ? "bg-bean-600 text-white"
                : "border border-line text-fg",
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
                    <span className="grid size-14 place-items-center rounded-full bg-white text-bean-600 shadow-sm">
                      <Play className="ml-0.5 size-6 fill-current" />
                    </span>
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
