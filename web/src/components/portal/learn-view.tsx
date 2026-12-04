"use client";

import { Bar, PageHeader, SearchBox, Segmented, ShowMore, btnPrimary, card, labelCls, matches, panel } from "./ui";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Award,
  BookOpen,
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

/** The course page: dark header, then the curriculum on the left and a sticky "continue" card on the right. */
function CoursePage({ mine, canGoBack }: { mine: Mine; canGoBack: boolean }) {
  const { t } = useT();
  const router = useRouter();
  const { course, modules, all, done, totalSec, pct, resume } = mine;
  const resumeIndex = resume ? all.indexOf(resume) + 1 : 0;
  const [openState, setOpen] = useState<{ course?: string; id: number | null } | null>(null);
  // the open part falls back to the one you are on
  const open = openState && openState.course === course.slug ? openState.id : (resume?.moduleId ?? modules[0]?.id ?? null);
  const toggle = (id: number) => setOpen({ course: course.slug, id: open === id ? null : id });
  const play = (l: Lesson) => {
    if (l.locked) return toast(t.learn.lockedToast);
    router.push(`/student/learn/${l.id}`);
  };
  const cta = resume ? (resume.watchedSec > 0 || done > 0 ? t.learn.resume : t.learn.start) : t.learn.reviewCourse;

  return (
    <>
      {canGoBack && (
        <Link href="/student/learn" className="inline-flex min-h-11 items-center gap-2 text-base font-medium text-fg-muted hover:text-fg">
          <ArrowLeft className="size-5" /> {t.learn.backAll}
        </Link>
      )}

      {/* Header */}
      <motion.section initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: EASE }} className={cn(card, "grid overflow-hidden text-fg lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]")}>
        <div className="order-2 flex flex-col justify-center p-6 sm:p-8 lg:order-1">
          <span className="w-fit rounded-md bg-surface-2 px-2 py-0.5 text-xs font-medium text-fg-muted">{course.kind === "program" ? t.learn.program : t.learn.shortCourse}</span>
          <h1 className="font-display mt-3 text-[1.75rem] font-semibold leading-tight tracking-[-0.02em] sm:text-[2.1rem]">{course.title}</h1>
          {course.tagline && <p className="mt-2 max-w-xl text-base leading-relaxed text-fg-muted">{course.tagline}</p>}
          <p className="mt-4 text-sm text-fg-muted">
            {t.learn.by} <span className="font-medium text-fg">{(course.coach?.name ?? "Bobby Singh")}</span>
          </p>
          <div className="mt-4 flex flex-wrap gap-2 text-sm text-fg">
            {[course.level, t.learn.lessons(all.length), clock(totalSec)].map((c) => (
              <span key={c} className="rounded-md border border-line px-2 py-0.5 text-fg-muted">
                {c}
              </span>
            ))}
          </div>
        </div>
        <div className="relative order-1 aspect-[16/9] lg:order-2 lg:aspect-auto lg:min-h-[18rem]">
          <Image src={course.cover || DEFAULT_COVER} alt="" fill priority sizes="(min-width: 1024px) 520px, 100vw" className="object-cover" />
          
        </div>
      </motion.section>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        {/* Curriculum */}
        <div className="min-w-0 lg:order-1">
          {course.description && <p className={cn(card, "mb-6 p-6 text-base leading-relaxed text-fg")}>{course.description}</p>}
          <h2 className="font-display text-lg font-semibold tracking-[-0.01em] text-fg">{t.learn.courseContent}</h2>
          <p className="mb-3 mt-0.5 text-sm text-fg-muted">{t.learn.contentMeta(modules.length, all.length, clock(totalSec))}</p>
          <div className={cn(card, "divide-y divide-line overflow-hidden")}>
            {modules.map((m, mi) => {
              const mDone = m.lessons.filter((l) => l.completed).length;
              const isOpen = open === m.id;
              const empty = m.lessons.length === 0; // the team has not added lessons to this part yet
              const allLocked = !empty && m.lessons.every((l) => l.locked);
              const when = course.kind === "short" ? null : mi === 4 ? t.learn.ongoing : t.learn.weeks(m.weekFrom, m.weekTo);
              return (
                <section key={m.id} className={cn(isOpen && "bg-surface")}>
                  <button onClick={() => toggle(m.id)} aria-expanded={isOpen} className={cn("flex w-full items-center gap-4 px-5 py-4 text-left transition-colors hover:bg-surface-2/60", isOpen && "bg-surface-2/60")}>
                    <span className={cn("grid size-8 shrink-0 place-items-center rounded-full text-sm font-semibold", !empty && mDone === m.lessons.length ? "bg-emerald-600 text-white" : "border border-line-strong bg-surface text-fg-muted")}>
                      {!empty && mDone === m.lessons.length ? <Check className="size-4" strokeWidth={3} /> : allLocked ? <Lock className="size-3.5" /> : mi + 1}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm text-fg-muted">
                        {t.learn.part(mi + 1)}
                        {when ? ` · ${when}` : ""}
                      </span>
                      <span className="block text-base font-semibold leading-snug text-fg">{m.title}</span>
                      <span className="mt-0.5 block text-sm text-fg-muted">
                        {empty ? t.learn.partEmpty : `${mDone} / ${t.learn.partMeta(m.lessons.length, clock(m.lessons.reduce((a, l) => a + l.durationSec, 0)))}`}
                      </span>
                    </span>
                    <ChevronDown className={cn("size-5 shrink-0 text-fg-muted transition-transform", isOpen && "rotate-180")} />
                  </button>
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.ol initial={{ height: 0 }} animate={{ height: "auto" }} exit={{ height: 0 }} transition={{ duration: 0.35, ease: EASE }} className="overflow-hidden border-t border-line">
                        {m.lessons.map((l, li) => (
                          <LessonRow key={l.id} l={l} n={li + 1} current={resume?.id === l.id} onPlay={() => play(l)} />
                        ))}
                      </motion.ol>
                    )}
                  </AnimatePresence>
                </section>
              );
            })}
          </div>
        </div>

        {/* Continue + what is included */}
        <aside className="min-w-0 lg:sticky lg:top-24 lg:order-2 lg:h-fit">
          <div className={cn(card, "overflow-hidden")}>
            <div className="p-6">
              <p className="text-[15px] text-fg-muted">{t.learn.finished(done, all.length)}</p>
              <Bar pct={pct} className="mt-2.5 h-2" />
              {resume ? (
                <p className="mt-4 text-base text-fg">
                  <span className="block text-sm text-fg-muted">{t.learn.lessonOf(resumeIndex, all.length)}</span>
                  {resume.title}
                  {resume.watchedSec > 0 && resume.type !== "pdf" ? <span className="block text-sm text-fg-muted">{t.learn.left(clock(resume.durationSec - resume.watchedSec))}</span> : null}
                </p>
              ) : (
                <p className="mt-4 text-base font-semibold text-fg">{t.learn.allDone}</p>
              )}
              <motion.button
                whileTap={{ scale: 0.97 }}
                onClick={() => (resume ? play(resume) : all[0] && play(all[0]))}
                disabled={all.length === 0}
                className={cn(btnPrimary, "mt-5 w-full disabled:opacity-50")}
              >
                <Play className="size-4 fill-current" /> {cta}
              </motion.button>
              <h3 className="mt-6 border-t border-line pt-5 text-[15px] font-semibold text-fg">{t.learn.includes}</h3>
              <ul className="mt-3 space-y-2.5 text-[15px] text-fg">
                {[
                  [PlayCircle, t.learn.incVideo(clock(totalSec))],
                  [Layers, t.learn.incParts(modules.length)],
                  [FileText, t.learn.incNotes],
                  [MessageCircleQuestion, t.learn.incAsk],
                  [Award, t.learn.incCert],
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
            </div>
          </div>
        </aside>
      </div>
    </>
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
