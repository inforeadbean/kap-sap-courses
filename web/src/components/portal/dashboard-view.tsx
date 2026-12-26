"use client";

import Image from "next/image";
import Link from "next/link";
import { motion } from "motion/react";
import { ArrowRight, ArrowUpRight, BookOpen, BookOpenCheck, CalendarClock, CalendarDays, Check, ClipboardList, GraduationCap, MessageCircleQuestion, Pin, Play, PlayCircle, Target, Video, Wallet, type LucideIcon } from "lucide-react";
import { getJoinState } from "@/lib/join-window";
import type { Announcement, ClassSession, Enrollment, Installment } from "@/lib/types";
import type { Dict } from "@/lib/i18n/dict";
import { cn, durationLabel, formatINR } from "@/lib/utils";
import { Greeting, useNow } from "./shell";
import { useT, useFmt } from "@/components/i18n";
import { AddToCalendar, Countdown, SessionAction, TypeChip, dayHeading } from "./session-ui";
import { Bar, Section, ShowMore, card } from "@/components/portal/ui";
import { useState } from "react";
import { kapCurriculum as curriculum } from "@/content/site";
import { FEATURES } from "@/lib/features";
import { noticeHref } from "@/lib/notice-links";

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
  program,
  start,
  courseNames,
  progressPct,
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
  /** The 52-week program is open to them: week chip and course journey show */
  program: boolean;
  /** No course is open yet: ask them to choose one, or say the request is waiting */
  start: "choose" | "waiting" | null;
  courseNames: string[];
  progressPct: number;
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
      <Welcome userName={userName} date={fmtDayLong(new Date(serverNow).toISOString())} line={program ? `${enrollment.program.title} · ${enrollment.batch.name}` : courseNames.join(" · ") || "Kitchen Auto Pilot"} week={program ? weekLabel : null} />

      {!FEATURES.live && !start && <Hero href={resume?.href ?? "/student/learn"} started={!!resume && resume.watchedSec > 0} />}

      {/* 1. The one thing to do now, and how far along you are */}
      {start ? (
        <StartCard waiting={start === "waiting"} />
      ) : (
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        {/* The next live class when there is one, else the lesson to carry on with */}
        {!FEATURES.live || !next ? (
          <ResumeCard resume={resume} />
        ) : (
          <motion.section variants={item} className="rb-hero relative isolate overflow-hidden rounded-[26px] border border-white/35 p-6 text-white shadow-[0_14px_30px_-12px_rgb(var(--accent-rgb)/0.6)] sm:p-8">
            <span aria-hidden className="absolute -bottom-16 -left-12 -z-10 size-40 rounded-full border border-white/25 bg-white/10" />
            <span aria-hidden className="absolute -right-10 -top-14 -z-10 size-44 rounded-full border border-white/20 bg-white/10" />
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

        <ProgressTiles pct={progressPct} done={lessonsDone} total={lessonsTotal} />
      </div>
      )}

      {todos.length > 0 && <TodoCard items={todos} />}

      {/* Stat tiles only matter when classes, attendance or fees are switched on */}
      {!start && (FEATURES.attendance || FEATURES.live || FEATURES.fees) && (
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
      <div className={cn("grid grid-cols-1 gap-5", program && "xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]")}>
          <motion.section variants={item} aria-labelledby="quick-title" className={cn("@container", program && "xl:col-span-2 2xl:col-span-1 2xl:col-start-1 2xl:row-start-1")}>
            <h2 id="quick-title" className="font-display text-[1.2rem] font-bold text-fg">{H.quickTitle}</h2>
            <ul className="mt-3 grid grid-cols-1 gap-3 @lg:grid-cols-2">
              {QUICK.map(({ href, key, icon: Icon }) => (
                <li key={href}>
                  <Link href={href} className={cn(card, "group flex h-full min-h-[4.75rem] items-center gap-3.5 p-4 transition-colors hover:border-line-strong hover:bg-surface-2/50")}>
                    <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-bean-600/10 text-bean-600 transition-transform group-hover:scale-105">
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
        <div className={cn("space-y-5", program && "xl:col-start-1 xl:row-start-2")}>
          {FEATURES.live && (program || upcoming.length > 0) && (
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
            <Section title={H.announcements} action={<Link href="/student/notices" className="text-sm font-semibold text-bean-700 hover:underline">{H.allNotices}</Link>}>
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
                          <h3 className="text-base font-semibold leading-snug text-fg">{noticeHref(a.link) ? <Link href={noticeHref(a.link)!} className="hover:underline">{a.title}</Link> : a.title}</h3>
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

        {program && (
          <motion.div variants={item} className="xl:col-start-2 xl:row-start-2 2xl:row-span-2 2xl:row-start-1">
            <Journey currentWeek={enrollment.currentWeek} weekLabel={weekLabel} parts={parts} />
          </motion.div>
        )}
      </div>
    </motion.div>
  );
}

/** Greeting row like the app: initials in a gradient circle, "Good morning, Name", the program line, date and week chips. */
function Welcome({ userName, date, line, week }: { userName: string; date: string; line: string; week: string | null }) {
  const initials = userName.split(" ").filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
  return (
    <motion.header variants={item} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
      <div className="flex min-w-0 items-center gap-3.5">
        <span aria-hidden className="grid size-14 shrink-0 place-items-center rounded-full bg-bean-600 text-lg font-extrabold text-white ring-4 ring-white/70">{initials}</span>
        <div className="min-w-0">
          <h1 className="font-display text-[1.6rem] font-extrabold leading-tight tracking-[-0.02em] text-fg sm:text-[2rem]">
            <Greeting name={userName} />
          </h1>
          <p className="truncate text-base text-fg-muted">{line}</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-white/90 bg-white/70 px-3 py-1.5 text-sm font-semibold text-fg shadow-[0_6px_18px_-8px_rgb(120_45_30/0.18)] backdrop-blur">
          <CalendarDays className="size-4 text-bean-600" /> {date}
        </span>
        {week && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/12 px-3 py-1.5 text-sm font-semibold text-emerald-700">
            <span aria-hidden className="size-1.5 rounded-full bg-emerald-500" /> {week}
          </span>
        )}
      </div>
    </motion.header>
  );
}

/**
 * The big banner like the app's Home: brand gradient, MD Sir's photo melting in on the right, the program promise and
 * one white button that carries on the lesson (or opens My learning).
 */
function Hero({ href, started }: { href: string; started: boolean }) {
  const H = useT().t.home;
  return (
    <motion.section variants={item}>
      <Link
        href={href}
        className="rb-hero group relative isolate flex min-h-[220px] overflow-hidden rounded-[26px] border border-white/35 text-white shadow-[0_14px_30px_-12px_rgb(var(--accent-rgb)/0.6)] sm:min-h-[250px] lg:min-h-[270px]"
      >
        <div className="absolute inset-y-0 right-0 -z-10 aspect-[3/4] max-w-[50%] [mask-image:linear-gradient(90deg,transparent,#000_35%)]">
          <Image src="/photos/md-bobby-singh-full.webp" alt="" fill priority sizes="(min-width: 1024px) 260px, 45vw" className="object-cover object-top transition-transform duration-700 group-hover:scale-[1.03]" />
        </div>
        <span aria-hidden className="absolute -bottom-16 -left-12 -z-10 size-40 rounded-full border border-white/25 bg-white/12" />
        <span aria-hidden className="absolute -top-8 left-[30%] -z-10 size-20 rounded-full border border-white/25 bg-white/12" />
        <div className="flex w-[64%] flex-col items-start gap-2.5 p-5 sm:w-[60%] sm:gap-3 sm:p-8 lg:max-w-2xl lg:p-10">
          <span className="rounded-full border border-white/40 bg-white/20 px-3 py-1 text-[11px] font-extrabold uppercase tracking-[0.12em]">{H.heroKicker}</span>
          <h2 className="font-display text-[1.45rem] font-extrabold leading-[1.15] tracking-[-0.02em] sm:text-[2.1rem] lg:text-[2.5rem]">{H.heroTitle}</h2>
          <p className="line-clamp-3 max-w-lg text-[0.88rem] leading-snug text-white/90 sm:text-lg">{H.heroSub}</p>
          <span className="mt-1.5 inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-2xl bg-white px-4 text-[0.9rem] font-extrabold sm:text-[0.95rem] text-bean-600 shadow-[0_6px_14px_-6px_rgb(0_0_0/0.3)] transition-transform group-hover:translate-x-0.5 sm:min-h-12 sm:px-5">
            {started ? H.heroContinue : H.heroStart} <ArrowRight className="size-4" />
          </span>
        </div>
      </Link>
    </motion.section>
  );
}

/** First visit, nothing open yet: choose a course and send a request, or wait for the answer. */
function StartCard({ waiting }: { waiting: boolean }) {
  const { t } = useT();
  const T = t.courses;
  return (
    <motion.section variants={item} className="rb-hero relative isolate overflow-hidden rounded-[26px] border border-white/35 p-6 text-white shadow-[0_14px_30px_-12px_rgb(var(--accent-rgb)/0.6)] sm:p-9">
      <span aria-hidden className="absolute -right-10 -top-14 -z-10 size-44 rounded-full border border-white/20 bg-white/10" />
      <h2 className="font-display max-w-xl text-2xl font-extrabold leading-tight tracking-tight sm:text-[2rem]">{waiting ? T.waitingTitle : T.startTitle}</h2>
      <p className="mt-2 max-w-xl text-base leading-relaxed text-white/90 sm:text-lg">{waiting ? T.startWaiting : T.startBody}</p>
      <Link href="/student/courses" className="mt-6 inline-flex min-h-12 items-center gap-2 rounded-2xl bg-white px-5 text-base font-extrabold text-bean-600">
        {waiting ? T.allTab : T.chooseCourse} <ArrowRight className="size-4" />
      </Link>
    </motion.section>
  );
}

/** Three small glass tiles like the app: course progress, lessons done, lessons left. */
function ProgressTiles({ pct, done, total }: { pct: number; done: number; total: number }) {
  const H = useT().t.home;
  const tiles: { icon: LucideIcon; value: string; label: string; bar?: number }[] = [
    { icon: Target, value: `${pct}%`, label: H.progress, bar: pct },
    { icon: BookOpenCheck, value: `${done}/${total}`, label: H.lessons },
    { icon: CalendarClock, value: String(Math.max(0, total - done)), label: H.lessonsLeft },
  ];
  return (
    <motion.section variants={item} aria-labelledby="progress-title">
      <h2 id="progress-title" className="font-display text-[1.2rem] font-bold text-fg">{H.progress}</h2>
      <ul className="mt-3 grid grid-cols-3 gap-3">
        {tiles.map(({ icon: Icon, value, label, bar }) => (
          <li key={label} className={cn(card, "flex flex-col p-3.5 sm:p-4")}>
            <span className="grid size-9 place-items-center rounded-xl bg-bean-600/10 text-bean-600 sm:size-10">
              <Icon className="size-[18px] sm:size-5" strokeWidth={2} />
            </span>
            <span className="font-display mt-3 text-[1.45rem] font-extrabold leading-none tracking-tight text-fg tabular-nums sm:text-[1.75rem]">{value}</span>
            <span className="mt-1.5 text-[13px] leading-snug text-fg-muted sm:text-sm">{label}</span>
            {bar !== undefined && <Bar pct={bar} className="mt-3" />}
          </li>
        ))}
      </ul>
    </motion.section>
  );
}

/**
 * The course path as a step list. Each part shows where it sits in the 52 weeks (done / you are here / later)
 * and how many of its lessons are done, so one card answers "where am I" and "how much is left".
 */
function Journey({ currentWeek, weekLabel, parts }: { currentWeek: number; weekLabel: string; parts: PartProgress[] }) {
  const H = useT().t.home;
  return (
    <Section title={H.journey} action={<span className="text-sm font-medium text-fg-muted">{weekLabel}</span>} className="h-full">
      <ol className="mt-1">
        {curriculum.map((c, i) => {
          const part = parts.find((p) => p.title === c.title);
          const allDone = !!part && part.total > 0 && part.done === part.total;
          const state = currentWeek > c.to || allDone ? "done" : currentWeek >= c.from ? "now" : "next";
          const n = i + 1;
          const last = i === curriculum.length - 1;
          return (
            <li key={c.title} className={cn("relative flex gap-4", !last && "pb-5")}>
              {!last && <span aria-hidden className={cn("absolute bottom-0 left-[13px] top-8 w-px", state === "done" ? "bg-emerald-600/40" : "bg-line-strong/70")} />}
              <span
                className={cn(
                  "relative grid size-7 shrink-0 place-items-center rounded-full text-xs font-semibold",
                  state === "done" ? "bg-emerald-600 text-white" : state === "now" ? "bg-bean-600 text-white" : "border border-line-strong bg-surface text-fg-muted",
                )}
              >
                {state === "done" ? <Check className="size-3.5" strokeWidth={3} /> : n}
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
 * "Continue learning", kept small like the app: course photo, the lesson to carry on, a thin bar with how much of
 * it is watched, and a round play button. The whole card opens the lesson (or My learning when all open lessons
 * are watched).
 */
function ResumeCard({ resume }: { resume: ResumeInfo | null }) {
  const H = useT().t.home;
  const pctWatched = resume && resume.durationSec ? Math.min(100, (resume.watchedSec / resume.durationSec) * 100) : 0;
  return (
    <motion.section variants={item} aria-labelledby="resume-title">
      <h2 id="resume-title" className="font-display text-[1.2rem] font-bold text-fg">{H.continueTitle}</h2>
      <Link href={resume?.href ?? "/student/learn"} className={cn(card, "group mt-3 flex items-center gap-3.5 p-3 transition-transform hover:-translate-y-0.5 sm:gap-4 sm:p-3.5")}>
        <span className="relative size-[72px] shrink-0 overflow-hidden rounded-2xl bg-surface-2 sm:size-[88px]">
          <Image src={resume?.cover ?? "/photos/course-kap.webp"} alt="" fill sizes="88px" className="object-cover" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[1.05rem] font-extrabold leading-snug text-fg">{resume ? resume.title : H.resumeEmptyTitle}</span>
          <span className="mt-0.5 block truncate text-sm text-fg-muted">
            {resume ? `${resume.moduleTitle ? `${resume.moduleTitle} · ` : ""}${H.lessonOf(resume.lessonNo, resume.lessonTotal)}` : H.continueLearning}
          </span>
          {resume && resume.durationSec > 0 && (
            <span className="mt-2 flex items-center gap-2.5">
              <Bar pct={pctWatched} className="flex-1" />
              <span className="shrink-0 text-[13px] font-semibold text-fg tabular-nums">{clock(resume.watchedSec)} / {clock(resume.durationSec)}</span>
            </span>
          )}
        </span>
        <span aria-label={resume ? (resume.watchedSec > 0 ? H.resumeCta : H.startCta) : H.continueLearning} className="grid size-12 shrink-0 place-items-center rounded-full bg-bean-600 text-white shadow-[0_10px_22px_-8px_rgb(var(--accent-rgb)/0.55)] transition-transform group-hover:scale-105 sm:size-14">
          {resume ? <Play className="ml-0.5 size-5 fill-current" /> : <ArrowRight className="size-5" />}
        </span>
      </Link>
    </motion.section>
  );
}
