"use client";

import { PageHeader, card } from "./ui";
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

  return (
    <div className="space-y-7">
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
            <ul className="space-y-5">
              {[...mine].sort((a, b) => Number(b.done > 0 && b.pct < 100) - Number(a.done > 0 && a.pct < 100)).map((m, i) => (
                <motion.li key={m.course.slug} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06, duration: 0.5, ease: EASE }}>
                  <CourseCard mine={m} onOpen={() => router.push(`/student/learn?course=${m.course.slug}`)} />
                </motion.li>
              ))}
              {mine.length === 0 && <li className="col-span-full rounded-2xl border border-dashed border-line-strong p-10 text-center text-base text-fg-muted">{t.learn.noCourses}</li>}
            </ul>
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
      className={cn(card, "@container group grid w-full overflow-hidden text-left transition-[box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:shadow-[0_22px_50px_-24px_rgb(20_17_15/0.35)]")}
    >
      <span className="grid grid-cols-1 @2xl:grid-cols-[minmax(0,17rem)_minmax(0,1fr)] @4xl:grid-cols-[minmax(0,16rem)_minmax(0,1fr)_minmax(0,15rem)]">
        <span className="relative block aspect-[16/9] overflow-hidden bg-surface-2 @2xl:aspect-auto @2xl:min-h-[13rem]">
          <Image src={course.cover || DEFAULT_COVER} alt="" fill sizes="(min-width: 1024px) 304px, 100vw" className="object-cover transition-transform duration-700 ease-[cubic-bezier(.16,1,.3,1)] group-hover:scale-[1.04]" />
          <span className="absolute left-4 top-4 rounded-full bg-white px-3 py-1 text-xs font-bold uppercase tracking-[0.1em] text-ink-950">{course.kind === "program" ? t.learn.program : t.learn.shortCourse}</span>
          <span className="absolute inset-0 grid place-items-center bg-ink-950/0 transition-colors group-hover:bg-ink-950/20">
            <span className="grid size-14 place-items-center rounded-full bg-white text-bean-600 opacity-0 shadow-lg transition-opacity group-hover:opacity-100">
              <Play className="ml-0.5 size-6 fill-current" />
            </span>
          </span>
        </span>

        <span className="flex min-w-0 flex-col p-6 sm:p-7">
          <span className="font-display text-2xl font-bold leading-tight tracking-[-0.02em] text-fg">{course.title}</span>
          <span className="mt-1 text-base text-fg-muted">
            {(course.coach?.name ?? "Bobby Singh")} · {t.learn.partMeta(all.length, clock(totalSec))}
          </span>
          {resume && (
            <span className="mt-5 flex items-start gap-3 rounded-2xl bg-bean-50 p-3.5">
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-bean-600 text-white">
                <Play className="ml-0.5 size-4 fill-current" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm text-fg-muted">{t.home.upNext}</span>
                <span className="block truncate text-base font-semibold text-fg">{resume.title}</span>
              </span>
            </span>
          )}
        </span>

        <span className="flex flex-col justify-center gap-4 border-t border-line p-6 sm:p-7 @2xl:col-span-2 @4xl:col-span-1 @4xl:border-l @4xl:border-t-0">
          <span className="flex items-end justify-between gap-3">
            <span>
              <span className="font-display block text-4xl font-bold tracking-[-0.02em] text-fg tabular-nums">{pct}%</span>
              <span className="text-sm text-fg-muted">{done === 0 ? t.learn.startCourse : t.learn.pctDone(pct)}</span>
            </span>
            <span className="text-sm text-fg-muted tabular-nums">{done}/{all.length}</span>
          </span>
          <span className="block h-2.5 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
            <span className="block h-full rounded-full bg-bean-600" style={{ width: `${pct}%` }} />
          </span>
          <span className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-bean-600 shadow-[var(--btn-glow)] px-5 text-base font-semibold text-white transition-colors group-hover:bg-bean-700">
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
      <motion.section initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: EASE }} className="grid overflow-hidden rounded-3xl bg-[linear-gradient(120deg,var(--color-bean-50),#ffffff_58%)] text-fg ring-1 ring-bean-100 shadow-[0_14px_34px_-16px_rgb(var(--accent-rgb)/0.2)] lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <div className="order-2 flex flex-col justify-center p-6 sm:p-10 lg:order-1">
          <span className="w-fit rounded-full bg-white px-3 py-1 text-xs font-bold uppercase tracking-[0.1em] text-bean-700 ring-1 ring-bean-100">{course.kind === "program" ? t.learn.program : t.learn.shortCourse}</span>
          <h1 className="font-display mt-4 text-3xl font-extrabold leading-[1.1] tracking-[-0.02em] sm:text-[2.6rem]">{course.title}</h1>
          {course.tagline && <p className="mt-3 max-w-xl text-base leading-relaxed text-fg-muted sm:text-lg">{course.tagline}</p>}
          <p className="mt-4 text-sm text-fg-muted">
            {t.learn.by} <span className="font-semibold text-fg">{(course.coach?.name ?? "Bobby Singh")}</span>
          </p>
          <div className="mt-5 flex flex-wrap gap-2 text-sm text-fg">
            {[course.level, t.learn.lessons(all.length), clock(totalSec)].map((c) => (
              <span key={c} className="rounded-full bg-white px-3 py-1 text-fg ring-1 ring-bean-100">
                {c}
              </span>
            ))}
          </div>
        </div>
        <div className="relative order-1 aspect-[16/9] lg:order-2 lg:aspect-auto lg:min-h-[20rem]">
          <Image src={course.cover || DEFAULT_COVER} alt="" fill priority sizes="(min-width: 1024px) 520px, 100vw" className="object-cover" />
          
        </div>
      </motion.section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        {/* Curriculum */}
        <div className="min-w-0 lg:order-1">
          {course.description && <p className={cn(card, "mb-6 p-6 text-[17px] leading-relaxed text-fg sm:p-7")}>{course.description}</p>}
          <h2 className="font-display text-2xl font-bold tracking-[-0.02em] text-fg">{t.learn.courseContent}</h2>
          <p className="mb-4 mt-1 text-sm text-fg-muted">{t.learn.contentMeta(modules.length, all.length, clock(totalSec))}</p>
          <div className="space-y-3">
            {modules.map((m, mi) => {
              const mDone = m.lessons.filter((l) => l.completed).length;
              const isOpen = open === m.id;
              const empty = m.lessons.length === 0; // the team has not added lessons to this part yet
              const allLocked = !empty && m.lessons.every((l) => l.locked);
              const when = course.kind === "short" ? null : mi === 4 ? t.learn.ongoing : t.learn.weeks(m.weekFrom, m.weekTo);
              return (
                <section key={m.id} className={cn("overflow-hidden rounded-2xl border bg-surface", isOpen ? "border-line-strong" : "border-line")}>
                  <button onClick={() => toggle(m.id)} aria-expanded={isOpen} className="flex w-full items-center gap-4 p-5 text-left">
                    <span className={cn("grid size-11 shrink-0 place-items-center rounded-xl text-base font-semibold", !empty && mDone === m.lessons.length ? "bg-emerald-50 text-emerald-700" : empty || allLocked ? "bg-surface-2 text-fg-muted" : "bg-bean-50 text-bean-700")}>
                      {!empty && mDone === m.lessons.length ? <Check className="size-6" strokeWidth={3} /> : allLocked ? <Lock className="size-5" /> : mi + 1}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm text-fg-muted">
                        {t.learn.part(mi + 1)}
                        {when ? ` · ${when}` : ""}
                      </span>
                      <span className="block text-lg font-semibold leading-snug text-fg sm:text-xl">{m.title}</span>
                      <span className="mt-0.5 block text-sm text-fg-muted">
                        {empty ? t.learn.partEmpty : `${mDone} / ${t.learn.partMeta(m.lessons.length, clock(m.lessons.reduce((a, l) => a + l.durationSec, 0)))}`}
                      </span>
                    </span>
                    <ChevronDown className={cn("size-6 shrink-0 text-fg-muted transition-transform", isOpen && "rotate-180")} />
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
            <div className="p-6 sm:p-7">
              <p className="text-base text-fg-muted">{t.learn.finished(done, all.length)}</p>
              <div className="mt-2.5 h-3 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-valuenow={done} aria-valuemin={0} aria-valuemax={all.length}>
                <motion.div initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.6, ease: EASE }} className="h-full rounded-full bg-bean-600" />
              </div>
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
                className="mt-5 flex min-h-14 w-full items-center justify-center gap-3 rounded-full bg-bean-600 shadow-[var(--btn-glow)] px-6 text-lg font-semibold text-white transition-colors hover:bg-bean-700 disabled:opacity-50"
              >
                <Play className="size-5 fill-current" /> {cta}
              </motion.button>
              <h3 className="mt-6 text-base font-semibold text-fg">{t.learn.includes}</h3>
              <ul className="mt-3 space-y-2.5 text-base text-fg">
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
            cls: "text-bean-700",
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
        "border-b border-line last:border-0",
        current && "bg-bean-50/60",
      )}
    >
      <button
        onClick={onPlay}
        aria-disabled={l.locked}
        className={cn(
          "flex min-h-[4.5rem] w-full items-center gap-4 px-5 py-3 text-left transition-colors hover:bg-surface-2",
          l.locked && "cursor-not-allowed",
        )}
      >
        <span
          className={cn(
            "grid size-10 shrink-0 place-items-center rounded-full text-base font-semibold",
            l.completed
              ? "bg-emerald-100 text-emerald-700"
              : l.locked
                ? "bg-surface-2 text-fg-muted"
                : "bg-bean-100 text-bean-700",
          )}
        >
          {l.completed ? (
            <Check className="size-5" strokeWidth={3} />
          ) : l.locked ? (
            <Lock className="size-4" />
          ) : (
            n
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span
            className={cn(
              "block text-base font-medium leading-snug",
              l.locked ? "text-fg-muted" : "text-fg",
            )}
          >
            {l.title}
            {l.isPreview && (
              <span className="ml-2 rounded-full bg-gold-400/30 px-2 py-0.5 text-xs font-semibold text-amber-800">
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
            <span className="mt-2 block h-1.5 w-full max-w-56 overflow-hidden rounded-full bg-surface-2">
              <span
                className="block h-full rounded-full bg-bean-500"
                style={{ width: `${(l.watchedSec / l.durationSec) * 100}%` }}
              />
            </span>
          )}
        </span>
        {action && (
          <span
            className={cn(
              "inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-4 text-sm font-semibold",
              current
                ? "bg-bean-600 text-white"
                : "border border-line-strong text-fg",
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
      <p className="rounded-2xl border border-dashed border-line-strong py-12 text-center text-base text-fg-muted">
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
                "group w-full overflow-hidden rounded-2xl border bg-surface text-left transition-all duration-300",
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
