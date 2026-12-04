"use client";

import Image from "next/image";
import Link from "next/link";
import { motion } from "motion/react";
import { ArrowRight, ArrowUpRight, BookOpen, BookOpenCheck, CalendarClock, Check, ClipboardList, GraduationCap, Lock, MessageCircleQuestion, Pin, Play, PlayCircle, Target, Video, Wallet, type LucideIcon } from "lucide-react";
import { getJoinState } from "@/lib/join-window";
import type { Announcement, ClassSession, Enrollment, Installment } from "@/lib/types";
import type { Dict } from "@/lib/i18n/dict";
import { cn, durationLabel, formatINR } from "@/lib/utils";
import { Greeting, useNow } from "./shell";
import { useT, useFmt } from "@/components/i18n";
import { AddToCalendar, Countdown, SessionAction, TypeChip, dayHeading } from "./session-ui";
import { Bar, PageHeader, Section, ShowMore, btnPrimary, btnSecondary, card, labelCls, panel } from "@/components/portal/ui";
import { useState } from "react";
import { kapCurriculum as curriculum } from "@/content/site";
import { FEATURES } from "@/lib/features";

const EASE = [0.16, 1, 0.3, 1] as const;

/** One "what to do next" row on the dashboard, built server-side in app/student/page.tsx. */
export type TodoItem = {
  kind: "lesson" | "homework" | "recording";
  title: string;
  href: string;
  dueAt?: string;
  overdue?: boolean;
};

export type ResumeInfo = {
  title: string;
  href: string;
  watchedSec: number;
  durationSec: number;
  courseTitle: string;
  moduleTitle: string;
  lessonNo: number;
  lessonTotal: number;
  cover: string;
  upNext: { id: number; title: string; durationSec: number; locked: boolean; href: string }[];
};
export type PartProgress = { title: string; done: number; total: number };

/** 754 -> "12:34", 3725 -> "1:02:05" */
const clock = (sec: number) => {
  const s = Math.max(0, Math.round(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${r}` : `${m}:${r}`;
};

const item = {
  hidden: { opacity: 0, y: 8 },
  show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: EASE } },
};

/** Big labelled shortcuts. Every tile says what it is and what you can do there. */
const QUICK: { href: string; key: keyof Dict["nav"]; icon: LucideIcon }[] = [
  { href: "/student/learn", key: "learn", icon: PlayCircle },
  { href: "/student/courses", key: "courses", icon: BookOpen },
  { href: "/student/doubts", key: "doubts", icon: MessageCircleQuestion },
  { href: "/student/certificate", key: "certificate", icon: GraduationCap },
];

export function DashboardView({
  todos = [],
  resume = null,
  userName,
  enrollment,
  sessions,
  nextDue,
  lessonsDone,
  lessonsTotal,
  announcements,
  serverNow,
  parts = [],
}: {
  todos?: TodoItem[];
  /** The lesson to carry on with; shown as the main card while live classes are off. */
  resume?: ResumeInfo | null;
  userName: string;
  enrollment: Enrollment;
  sessions: ClassSession[];
  nextDue: Installment | null;
  lessonsDone: number;
  lessonsTotal: number;
  announcements: Announcement[];
  serverNow: number;
  parts?: PartProgress[];
}) {
  const { fmtDate, fmtDayLong, fmtTime, fmtDay, locale } = useFmt();
  const { t } = useT();
  const dayL = { today: t.common.today, tomorrow: t.common.tomorrow, yesterday: t.common.yesterday, fmtDay };
  const H = t.home;
  const now = useNow();
  const ref = now ?? serverNow;
  const upcoming = sessions.filter((s) => s.status !== "cancelled" && +new Date(s.endsAt) > ref);
  const next = upcoming[0];
  const later = upcoming.slice(1, 5);
  const js = next && now ? getJoinState(next, now) : null;
  const weekLabel = H.week(enrollment.currentWeek, enrollment.program.durationWeeks);
  // Long notice lists open 4 at a time; pinned ones always come first.
  const NOTICE_STEP = 4;
  const [noticesShown, setNoticesShown] = useState(NOTICE_STEP);
  const notices = [...announcements].sort((a, b) => Number(b.pinned) - Number(a.pinned));

  return (
    <motion.div initial="hidden" animate="show" variants={{ show: { transition: { staggerChildren: 0.05 } } }} className="space-y-6 lg:space-y-7">
      <motion.div variants={item}>
        <PageHeader
          eyebrow={fmtDayLong(new Date(serverNow).toISOString())}
          title={<Greeting name={userName} />}
          sub={
            <span className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <span>{enrollment.program.title} · {enrollment.batch.name}</span>
              <span className="inline-flex items-center gap-1.5 rounded-md border border-line bg-surface px-2 py-0.5 text-sm font-medium text-fg">
                <span aria-hidden className="size-1.5 rounded-full bg-emerald-500" />
                {weekLabel}
              </span>
            </span>
          }
        />
      </motion.div>

      {/* 1. The one thing to do now, and how far along you are */}
      <div className="grid grid-cols-1 gap-5 2xl:grid-cols-3">
        {!FEATURES.live ? (
          <ResumeCard resume={resume} />
        ) : (
          <motion.section variants={item} className="relative overflow-hidden rounded-[20px] bg-ink-950 p-6 text-white sm:p-8 2xl:col-span-2">
            {next ? (
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-base font-medium text-white/70">{js?.state === "open" && js.live ? H.happeningNow : H.nextUp}</span>
                  <TypeChip type={next.type} />
                </div>
                <h2 className="mt-3 max-w-xl text-2xl font-bold leading-tight tracking-tight sm:text-3xl">{next.title}</h2>
                <p className="mt-2 text-base text-white/70">
                  {next.coach.name} · {dayHeading(next.startsAt, now, dayL)}, {fmtTime(next.startsAt)} IST · {durationLabel(next.startsAt, next.endsAt)}
                </p>
                <div className="mt-8 flex flex-wrap items-end justify-between gap-6">
                  <div>
                    {js?.state === "upcoming" ? (
                      <>
                        <div className="text-sm text-white/65">{H.startsIn}</div>
                        <Countdown ms={+new Date(next.startsAt) - ref} className="mt-1 text-4xl font-bold sm:text-5xl" />
                      </>
                    ) : js?.state === "open" ? (
                      <>
                        <div className="text-sm text-white/65">{js.live ? H.liveFor : H.startsIn}</div>
                        <Countdown ms={Math.abs(ref - +new Date(next.startsAt))} className="mt-1 text-4xl font-semibold text-white sm:text-5xl" />
                      </>
                    ) : (
                      <div className="h-14 w-48 animate-pulse rounded-xl bg-white/5" />
                    )}
                  </div>
                  <div className="flex items-center gap-2 [&_.border-line]:border-white/15">
                    <SessionAction session={next} js={js} size="lg" invert />
                    {js?.state === "upcoming" && <AddToCalendar session={next} />}
                  </div>
                </div>
              </div>
            ) : (
              <div className="py-10 text-white/65">{H.noClasses}</div>
            )}
          </motion.section>
        )}

        <ProgressCard pct={enrollment.progressPct} done={lessonsDone} total={lessonsTotal} goal={parts.find((p) => p.done < p.total) ?? null} />
      </div>

      {todos.length > 0 && <TodoCard items={todos} />}

      {/* Stat tiles only matter when classes, attendance or fees are switched on */}
      {(FEATURES.attendance || FEATURES.live || FEATURES.fees) && (
        <motion.div variants={item} className={cn("grid grid-cols-2 gap-4", FEATURES.live && FEATURES.attendance && FEATURES.fees ? "lg:grid-cols-4" : "lg:grid-cols-3")}>
          {FEATURES.attendance && <Stat icon={Target} label={H.attendance} value={`${enrollment.attendancePct}%`} hint={H.last4} bar={enrollment.attendancePct} />}
          <Stat icon={BookOpenCheck} label={H.lessons} value={`${lessonsDone}/${lessonsTotal}`} hint={FEATURES.live ? H.recordedLive : H.lessonsHint} bar={lessonsTotal ? (lessonsDone / lessonsTotal) * 100 : 0} />
          {FEATURES.live && <Stat icon={CalendarClock} label={H.classesWeek} value={String(upcoming.filter((s) => +new Date(s.startsAt) - ref < 7 * 86_400_000).length)} hint={H.next7} />}
          {FEATURES.fees && (
            <Stat
              icon={Wallet}
              label={H.nextFee}
              value={nextDue ? formatINR(nextDue.amount) : H.allPaid}
              hint={nextDue ? H.due(fmtDate(nextDue.dueDate)) : H.thanks}
              href="/student/payments"
              tone={nextDue?.status === "due" || nextDue?.status === "overdue" ? "warn" : undefined}
            />
          )}
        </motion.div>
      )}


      {/* 2. Shortcuts, notices (and classes, when on) beside the course journey */}
      {/* Up to 1279px everything stacks. Laptop: shortcuts row, then notices | journey. Wide desktop: shortcuts + notices | journey. */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
          <motion.section variants={item} aria-labelledby="quick-title" className="@container xl:col-span-2 2xl:col-span-1 2xl:col-start-1 2xl:row-start-1">
            <h2 id="quick-title" className="font-display text-[1.05rem] font-semibold text-fg">{H.quickTitle}</h2>
            <ul className="mt-3 grid grid-cols-1 gap-3 @lg:grid-cols-2">
              {QUICK.map(({ href, key, icon: Icon }) => (
                <li key={href}>
                  <Link href={href} className={cn(card, "group flex h-full min-h-[4.75rem] items-center gap-3.5 p-4 transition-colors hover:border-line-strong hover:bg-surface-2/50")}>
                    <span className="grid size-10 shrink-0 place-items-center rounded-lg border border-line bg-surface text-fg-muted transition-colors group-hover:text-fg">
                      <Icon className="size-5" strokeWidth={1.75} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-base font-semibold leading-snug text-fg">{t.nav[key]}</span>
                      <span className="mt-0.5 block text-sm leading-snug text-fg-muted">{H.quick[key]}</span>
                    </span>
                    <ArrowRight className="size-4 shrink-0 text-fg-muted transition-transform group-hover:translate-x-0.5 group-hover:text-fg" />
                  </Link>
                </li>
              ))}
            </ul>
          </motion.section>
        <div className="space-y-5 xl:col-start-1 xl:row-start-2">
          {FEATURES.live && (
            <motion.div variants={item}>
              <Section title={H.comingUp} action={<Link href="/student/schedule" className="text-[15px] font-medium text-fg hover:underline">{H.fullSchedule}</Link>}>
                <ul className="-my-1 divide-y divide-line">
                  {later.map((s) => (
                    <li key={s.id} className="flex items-center gap-4 py-3.5">
                      <div className="w-14 shrink-0 text-center">
                        <div className="text-xs font-medium uppercase text-fg-muted">{new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: "Asia/Kolkata" }).format(new Date(s.startsAt))}</div>
                        <div className="text-xl font-bold text-fg">{new Intl.DateTimeFormat(locale, { day: "numeric", timeZone: "Asia/Kolkata" }).format(new Date(s.startsAt))}</div>
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-base font-medium text-fg">{s.title}</div>
                        <div className="truncate text-sm text-fg-muted">
                          {fmtTime(s.startsAt)} · {s.coach.name}
                        </div>
                      </div>
                      <span className="hidden sm:inline-flex"><TypeChip type={s.type} /></span>
                    </li>
                  ))}
                  {later.length === 0 && <li className="py-6 text-base text-fg-muted">{H.nothingElse}</li>}
                </ul>
              </Section>
            </motion.div>
          )}

          <motion.div variants={item}>
            <Section title={H.announcements} action={notices.length > NOTICE_STEP ? <span className="text-sm text-fg-muted tabular-nums">{notices.length}</span> : undefined}>
              {announcements.length === 0 ? (
                <p className="py-4 text-base text-fg-muted">{H.noNotices}</p>
              ) : (
                <>
                <ul className="-my-1 divide-y divide-line">
                  {notices.slice(0, noticesShown).map((a) => (
                    <li key={a.id} className="py-4">
                      <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
                        <div className="min-w-0">
                          {a.pinned && (
                            <span className="mb-1.5 inline-flex items-center gap-1 rounded-md bg-surface-2 px-2 py-0.5 text-xs font-medium text-fg-muted">
                              <Pin className="size-3" /> {H.pinned}
                            </span>
                          )}
                          <h3 className="text-base font-semibold leading-snug text-fg">{a.title}</h3>
                          <p className="mt-1 max-w-3xl text-base leading-relaxed text-fg-muted">{a.body}</p>
                        </div>
                        <time dateTime={a.createdAt} className="shrink-0 text-sm text-fg-muted sm:pt-0.5">{fmtDayLong(a.createdAt)}</time>
                      </div>
                    </li>
                  ))}
                </ul>
                {notices.length > NOTICE_STEP && (
                  <div className="mt-3 border-t border-line pt-4">
                    <ShowMore shown={noticesShown} total={notices.length} step={NOTICE_STEP} onChange={setNoticesShown} moreLabel={t.common.showMore} lessLabel={t.common.showLess} />
                  </div>
                )}
                </>
              )}
            </Section>
          </motion.div>
        </div>

        <motion.div variants={item} className="xl:col-start-2 xl:row-start-2 2xl:row-span-2 2xl:row-start-1">
          <Journey currentWeek={enrollment.currentWeek} weekLabel={weekLabel} parts={parts} />
        </motion.div>
      </div>
    </motion.div>
  );
}

/** Progress in plain numbers: a big percentage, one bar, lessons done / left. */
function ProgressCard({ pct, done, total, goal }: { pct: number; done: number; total: number; goal: PartProgress | null }) {
  const H = useT().t.home;
  return (
    <motion.section variants={item} className={cn(card, "@container p-5 sm:p-6")}>
      <div className="flex h-full flex-col gap-6 @3xl:grid @3xl:grid-cols-2 @3xl:items-center @3xl:gap-10">
        <div>
          <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
            <div>
              <h2 className={labelCls}>{H.progress}</h2>
              <div className="font-display mt-1 text-4xl font-semibold tracking-tight text-fg tabular-nums">{pct}%</div>
            </div>
            <dl className="flex gap-6 pb-1.5">
              <div>
                <dt className={labelCls}>{H.lessons}</dt>
                <dd className="text-lg font-semibold text-fg tabular-nums">{done}/{total}</dd>
              </div>
              <div>
                <dt className={labelCls}>{H.lessonsLeft}</dt>
                <dd className="text-lg font-semibold text-fg tabular-nums">{Math.max(0, total - done)}</dd>
              </div>
            </dl>
          </div>
          <Bar pct={pct} className="mt-4 h-2" />
        </div>

        <div className="flex flex-1 flex-col gap-4">
          {goal && (
            <div className={cn(panel, "flex items-start gap-3 p-4")}>
              <Target className="mt-0.5 size-5 shrink-0 text-fg-muted" strokeWidth={1.75} />
              <span className="min-w-0">
                <span className="block text-sm text-fg-muted">{H.nextGoal}</span>
                <span className="block text-base font-semibold leading-snug text-fg">{H.finishPart(goal.title, goal.total - goal.done)}</span>
              </span>
            </div>
          )}
          <Link href="/student/learn" className="mt-auto inline-flex min-h-11 items-center gap-1.5 self-start text-[15px] font-semibold text-fg underline-offset-4 hover:underline @3xl:mt-0">
            {H.continueLearning} <ArrowRight className="size-4" />
          </Link>
        </div>
      </div>
    </motion.section>
  );
}

/**
 * The course path as a step list. Each part shows where it sits in the 16 weeks (done / you are here / later)
 * and how many of its lessons are done, so one card answers "where am I" and "how much is left".
 */
function Journey({ currentWeek, weekLabel, parts }: { currentWeek: number; weekLabel: string; parts: PartProgress[] }) {
  const H = useT().t.home;
  return (
    <Section title={H.journey} action={<span className="text-sm font-medium text-fg-muted">{weekLabel}</span>} className="h-full">
      <ol className="mt-1">
        {curriculum.map((c, i) => {
          const month = c.tag.startsWith("Month") ? Number(c.tag.replace(/\D/g, "")) - 1 : null;
          const part = parts.find((p) => p.title === c.title);
          const allDone = !!part && part.total > 0 && part.done === part.total;
          const state =
            c.tag === "Ongoing"
              ? allDone ? "done" : "ongoing"
              : month === null
                ? currentWeek > 16 || allDone ? "done" : "next"
                : currentWeek > (month + 1) * 4 || allDone ? "done" : currentWeek > month * 4 ? "now" : "next";
          const n = curriculum.slice(0, i + 1).filter((x) => x.tag !== "Ongoing").length;
          const last = i === curriculum.length - 1;
          return (
            <li key={c.title} className={cn("relative flex gap-4", !last && "pb-5")}>
              {!last && <span aria-hidden className={cn("absolute bottom-0 left-[13px] top-8 w-px", state === "done" ? "bg-emerald-600/40" : "bg-line-strong/70")} />}
              <span
                className={cn(
                  "relative grid size-7 shrink-0 place-items-center rounded-full text-xs font-semibold",
                  state === "done" ? "bg-emerald-600 text-white" : state === "now" ? "bg-ink-900 text-white" : "border border-line-strong bg-surface text-fg-muted",
                )}
              >
                {state === "done" ? <Check className="size-3.5" strokeWidth={3} /> : c.tag === "Ongoing" ? "∞" : n}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                  <span className="text-sm text-fg-muted">
                    {c.tag} · {c.weeks}
                  </span>
                  {part && part.total > 0 && <span className={cn("text-sm tabular-nums", allDone ? "font-semibold text-emerald-700" : "text-fg-muted")}>{H.partLessons(part.done, part.total)}</span>}
                </div>
                <div className={cn("text-base font-semibold leading-snug", state === "next" ? "text-fg-muted" : "text-fg")}>{c.title}</div>
                {part && part.total > 0 && <Bar pct={(part.done / part.total) * 100} tone={allDone ? "good" : "brand"} className="mt-2" />}
                {state === "now" && <span className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-bean-700"><span aria-hidden className="size-1.5 rounded-full bg-bean-600" />{H.journeyNow}</span>}
              </div>
            </li>
          );
        })}
      </ol>
    </Section>
  );
}

/** Plain KPI tile (only shown when classes, attendance or fees are switched on). */
function Stat({ icon: Icon, label, value, hint, bar, href, tone }: { icon: LucideIcon; label: string; value: string; hint: string; bar?: number; href?: string; tone?: "warn" }) {
  const body = (
    <div className={cn(card, "group h-full p-5 transition-colors hover:border-line-strong", tone === "warn" && "border-amber-300")}>
      <div className="flex items-center justify-between">
        <Icon className={cn("size-5", tone === "warn" ? "text-amber-700" : "text-fg-muted")} strokeWidth={1.75} />
        {href && <ArrowUpRight className="size-4 text-fg-muted transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />}
      </div>
      <div className="font-display mt-3 text-2xl font-semibold tracking-tight text-fg">{value}</div>
      <div className="mt-0.5 text-sm text-fg-muted">
        {label} · {hint}
      </div>
      {bar !== undefined && <Bar pct={bar} className="mt-3" />}
    </div>
  );
  return href ? <Link href={href}>{body}</Link> : body;
}

const todoMeta = {
  lesson: { icon: PlayCircle, cls: "border border-line text-fg-muted" },
  homework: { icon: ClipboardList, cls: "border border-line text-fg-muted" },
  recording: { icon: Video, cls: "border border-line text-fg-muted" },
} as const;

/** Big, plain-language "what to do next" list. Every row is one large tap target. */
function TodoCard({ items }: { items: TodoItem[] }) {
  const { fmtDate } = useFmt();
  const H = useT().t.home;
  const cta = { lesson: H.ctaLesson, homework: H.ctaHomework, recording: H.ctaRecording } as const;
  return (
    <motion.section variants={item} className={cn(card, "overflow-hidden")}>
      <div className="px-5 pb-2 pt-5 sm:px-6">
        <h2 className="font-display text-[1.05rem] font-semibold text-fg">{H.todo}</h2>
        <p className="text-base text-fg-muted">{H.todoCount(items.length)}</p>
      </div>
      <ul>
        {items.map((t) => {
          const m = todoMeta[t.kind];
          const Icon = m.icon;
          return (
            <li key={t.href + t.title} className="border-t border-line first:border-t-0">
              <Link href={t.href} className="group flex min-h-16 items-center gap-4 px-5 py-4 transition-colors hover:bg-surface-2 sm:px-6">
                <span className={cn("grid size-10 shrink-0 place-items-center rounded-lg", m.cls)}>
                  <Icon className="size-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-base font-medium leading-snug text-fg">{t.title}</span>
                  {t.dueAt && <span className={cn("mt-0.5 block text-sm", t.overdue ? "font-medium text-bean-700" : "text-fg-muted")}>{t.overdue ? H.late : H.due(fmtDate(t.dueAt))}</span>}
                </span>
                <span className="hidden shrink-0 items-center gap-1 text-[15px] font-semibold text-fg sm:inline-flex">
                  {cta[t.kind]} <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
                </span>
                <ArrowRight className="size-5 shrink-0 text-fg-muted sm:hidden" />
              </Link>
            </li>
          );
        })}
      </ul>
    </motion.section>
  );
}

/**
 * Main card while live classes are off: course photo, the lesson to carry on with (part, number, how much is
 * watched) and one big button, plus the next lessons so the card is useful on wide screens too.
 */
function ResumeCard({ resume }: { resume: ResumeInfo | null }) {
  const H = useT().t.home;
  const pctWatched = resume && resume.durationSec ? Math.min(100, (resume.watchedSec / resume.durationSec) * 100) : 0;
  return (
    <motion.section variants={item} className={cn(card, "@container overflow-hidden 2xl:col-span-2")}>
      <div className="grid h-full grid-cols-1 @xl:grid-cols-[minmax(0,15rem)_minmax(0,1fr)] @4xl:grid-cols-[minmax(0,15rem)_minmax(0,1fr)_minmax(0,17rem)]">
        <div className="relative m-4 mb-0 aspect-[16/9] overflow-hidden rounded-lg bg-surface-2 @xl:mb-4 @xl:mr-0 @xl:aspect-auto @xl:min-h-[14rem]">
          <Image src={resume?.cover ?? "/photos/course-kap.webp"} alt="" fill priority sizes="(min-width: 768px) 240px, 100vw" className="object-cover" />
          {resume && (
            <Link href={resume.href} aria-label={resume.watchedSec > 0 ? H.resumeCta : H.startCta} className="absolute inset-0 grid place-items-center bg-ink-950/15 transition-colors hover:bg-ink-950/25">
              <span className="grid size-12 place-items-center rounded-full bg-white/95 text-ink-900 shadow-sm">
                <Play className="ml-0.5 size-5 fill-current" />
              </span>
            </Link>
          )}
        </div>

        <div className="flex min-w-0 flex-col p-5 sm:p-6">
          <span className={labelCls}>
            {resume ? (resume.watchedSec > 0 ? H.resumeWhere : H.resumeStart) : H.resumeNone}
          </span>
          {resume ? (
            <>
              <h2 className="font-display mt-1.5 text-[1.4rem] font-semibold leading-snug tracking-[-0.015em] text-fg">{resume.title}</h2>
              <p className="mt-1 text-base text-fg-muted">
                {resume.moduleTitle ? `${resume.moduleTitle} · ` : ""}
                {H.lessonOf(resume.lessonNo, resume.lessonTotal)}
              </p>
              {resume.durationSec > 0 && (
                <div className="mt-5 max-w-md">
                  <Bar pct={pctWatched} />
                  <p className="mt-2 text-sm text-fg-muted tabular-nums">{H.watchedOf(clock(resume.watchedSec), clock(resume.durationSec))}</p>
                </div>
              )}
              <div className="mt-6 @xl:mt-auto @xl:pt-6">
                <Link href={resume.href} className={cn(btnPrimary, "w-full @xl:w-auto")}>
                  <Play className="size-4 fill-current" /> {resume.watchedSec > 0 ? H.resumeCta : H.startCta}
                </Link>
              </div>
            </>
          ) : (
            <>
              <h2 className="font-display mt-1.5 text-[1.4rem] font-semibold leading-snug text-fg">{H.resumeEmptyTitle}</h2>
              <div className="mt-6 @xl:mt-auto @xl:pt-6">
                <Link href="/student/learn" className={btnSecondary}>
                  {H.continueLearning} <ArrowRight className="size-4" />
                </Link>
              </div>
            </>
          )}
        </div>

        {resume && resume.upNext.length > 0 && (
          <div className="border-t border-line p-5 @xl:col-span-2 @4xl:col-span-1 @4xl:border-l @4xl:border-t-0">
            <h3 className={labelCls}>{H.upNext}</h3>
            <ol className="mt-3 grid grid-cols-1 gap-1 @2xl:grid-cols-3 @2xl:gap-3 @4xl:grid-cols-1 @4xl:gap-1">
              {resume.upNext.map((l, i) => {
                const body = (
                  <>
                    <span className={cn("grid size-7 shrink-0 place-items-center rounded-full border text-xs font-semibold", l.locked ? "border-line text-fg-muted/70" : "border-line-strong text-fg")}>
                      {l.locked ? <Lock className="size-3.5" /> : resume.lessonNo + i + 1}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={cn("block text-[15px] font-medium leading-snug", l.locked ? "text-fg-muted" : "text-fg")}>{l.title}</span>
                      <span className="mt-0.5 block text-sm text-fg-muted">{l.locked ? H.opensLater : clock(l.durationSec)}</span>
                    </span>
                  </>
                );
                return (
                  <li key={l.id}>
                    {l.locked ? (
                      <div className="flex items-start gap-3 rounded-lg px-2 py-2.5">{body}</div>
                    ) : (
                      <Link href={l.href} className="flex items-start gap-3 rounded-lg px-2 py-2.5 transition-colors hover:bg-surface-2">{body}</Link>
                    )}
                  </li>
                );
              })}
            </ol>
          </div>
        )}
      </div>
    </motion.section>
  );
}
