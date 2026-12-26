import type { Metadata } from "next";
import { Suspense } from "react";
import { DashboardView, type TodoItem } from "@/components/portal/dashboard-view";
import { PageTransition } from "@/components/portal/shell";
import { PortalSkeleton } from "@/components/portal/skeletons";
import { getCatalog } from "@/lib/api/data-catalog";
import { FEATURES } from "@/lib/features";
import { DEFAULT_COVER } from "@/lib/course-covers";
import { getAnnouncements, getAssignments, getCourses, getEnrollment, getPayments, getRequestTime, getSchedule, hasProgram, requireUser } from "@/lib/api/data";

export const metadata: Metadata = { title: "Dashboard" };

export default function DashboardPage() {
  return (
    <PageTransition>
      <Suspense fallback={<PortalSkeleton variant="dashboard" />}>
        <Dashboard />
      </Suspense>
    </PageTransition>
  );
}

async function Dashboard() {
  const user = await requireUser();
  const [enrollment, sessions, payments, courses, announcements, assignments, serverNow] = await Promise.all([
    getEnrollment(),
    FEATURES.live || FEATURES.attendance ? getSchedule() : Promise.resolve([]),
    FEATURES.fees ? getPayments() : Promise.resolve(null),
    getCourses(),
    getAnnouncements(),
    FEATURES.homework ? getAssignments() : Promise.resolve([]),
    getRequestTime(),
  ]);
  const program = hasProgram(user, enrollment);
  // No course open yet: the page asks them to choose one (or says their request is waiting).
  const waiting = courses.length === 0 && (await getCatalog()).some((c) => c.request?.status === "pending");
  const lessonsOf = (c: (typeof courses)[number]) => c.modules.flatMap((m) => m.lessons);
  const everyLesson = courses.flatMap(lessonsOf);
  const nextDue = payments?.installments.find((i) => i.status === "due" || i.status === "overdue" || i.status === "upcoming") ?? null;

  // "What should I do next?" — at most 4 plain-language items, most urgent first.
  const todos: TodoItem[] = [];
  // Carry on with the lesson already started, in whichever course it is; else the first open one.
  const resume = everyLesson.find((l) => !l.completed && !l.locked && l.watchedSec > 0) ?? everyLesson.find((l) => !l.completed && !l.locked);
  const course = courses.find((c) => resume && lessonsOf(c).includes(resume)) ?? courses[0];
  const lessons = course ? lessonsOf(course) : [];
  // The numbers are about the 52-week program when they are in it, else about all their courses together.
  const counted = program && courses[0] ? lessonsOf(courses[0]) : everyLesson;
  const lessonsDone = counted.filter((l) => l.completed).length;
  // With homework and live classes off, the big Resume card already shows this lesson.
  if (resume && (FEATURES.live || FEATURES.homework)) todos.push({ kind: "lesson", title: resume.watchedSec ? `Finish watching: ${resume.title}` : `Watch: ${resume.title}`, href: `/student/learn/${resume.id}` });
  for (const a of assignments.filter((x) => !x.submission).sort((x, y) => +new Date(x.dueAt) - +new Date(y.dueAt)).slice(0, 2)) {
    todos.push({ kind: "homework", title: `Submit homework: ${a.title}`, dueAt: a.dueAt, overdue: +new Date(a.dueAt) < serverNow, href: "/student/assignments" });
  }
  const week = 7 * 86_400_000;
  for (const r of sessions.filter((x) => x.recordingStatus === "ready" && serverNow - +new Date(x.startsAt) < week && !x.attendedSec).slice(-1)) {
    todos.push({ kind: "recording", title: `Missed class? Watch: ${r.title}`, href: r.recordingUrl ?? `/student/learn?session=${r.id}` });
  }

  return (
    <DashboardView
      todos={todos.slice(0, 4)}
      resume={
        resume
          ? {
              title: resume.title,
              href: `/student/learn/${resume.id}`,
              watchedSec: resume.watchedSec,
              durationSec: resume.durationSec,
              courseTitle: course?.title ?? "",
              moduleTitle: course?.modules.find((m) => m.id === resume.moduleId)?.title ?? "",
              lessonNo: lessons.indexOf(resume) + 1,
              lessonTotal: lessons.length,
              cover: course?.slug === "sales-auto-pilot" ? "/photos/course-sap.webp" : course?.slug === "kitchen-auto-pilot" ? "/photos/course-kap.webp" : course?.cover || DEFAULT_COVER,
              upNext: lessons
                .slice(lessons.indexOf(resume) + 1)
                .filter((l) => !l.completed)
                .slice(0, 3)
                .map((l) => ({ id: l.id, title: l.title, durationSec: l.durationSec, locked: l.locked, href: `/student/learn/${l.id}` })),
            }
          : null
      }
      program={program}
      start={courses.length > 0 ? null : waiting ? "waiting" : "choose"}
      courseNames={courses.map((c) => c.title)}
      parts={(program ? (courses[0]?.modules ?? []) : []).map((m) => ({ title: m.title, done: m.lessons.filter((l) => l.completed).length, total: m.lessons.length }))}
      userName={user.name}
      enrollment={enrollment}
      sessions={sessions}
      nextDue={nextDue}
      progressPct={program ? enrollment.progressPct : counted.length ? Math.round((lessonsDone / counted.length) * 100) : 0}
      lessonsDone={lessonsDone}
      lessonsTotal={counted.length}
      announcements={announcements}
      serverNow={serverNow}
    />
  );
}
