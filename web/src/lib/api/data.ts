import "server-only";
import { FEATURES } from "../features";
import { cache } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import type {
  ReminderPrefs,
  Assignment,
  BillingProfile,
  CertificateEntry,
  Doubt,
  Announcement,
  ClassSession,
  Course,
  Enrollment,
  PaymentSummary,
  ProgramModule,
  User,
} from "../types";
import { apiFetch, getToken, isMock } from "./client";
import * as mock from "./mock";
import * as mstore from "./mock-store";
import { verifyMockToken } from "../auth-config";
import { PROGRAM_COVER } from "../course-covers";
import { computeNeedsProfile } from "../profile";
import type { Role } from "../types";


export const getCurrentUser = cache(async (): Promise<User | null> => {
  const token = await getToken();
  if (!token) return null;
  if (isMock) {
    const u = verifyMockToken(token);
    if (!u) return null;
    // The sign-in identifier counts as proven; the rest comes from "Complete your profile" (mock store).
    const merged: User = { phoneVerified: !!u.phone, emailVerified: !!u.email && !u.phone, ...u, ...mstore.store.profiles.get(u.id) };
    return { ...merged, needsProfile: computeNeedsProfile(merged) };
  }
  try {
    return await apiFetch<User>("/me");
  } catch {
    return null;
  }
});

/** For portal pages: returns the user or bounces to /login. */
export async function requireUser(): Promise<User> {
  // Portal data is per-request (and the mock data is time-relative), so opt out of prerendering here.
  await connection();
  const user = await getCurrentUser();
  if (!user) redirect((await getToken()) ? "/auth/clear" : "/login");
  return user;
}

export const ADMIN_ROLES: Role[] = ["super_admin", "admin", "coach"];

/** For admin pages: user must hold one of the given roles, else bounce. */
export async function requireRole(roles: Role[] = ADMIN_ROLES): Promise<User> {
  await connection();
  const user = await getCurrentUser();
  if (!user) redirect((await getToken()) ? "/auth/clear?to=/admin/login" : "/admin/login");
  if (!roles.includes(user.role)) redirect("/student");
  return user;
}

export const isAdminRole = (role: Role) => ADMIN_ROLES.includes(role);

/** cache(): one /my/enrollments call per page render, however many helpers ask for it. */
export const getEnrollment = cache(async (): Promise<Enrollment> => {
  const user = await requireUser();
  if (isMock) return mock.mockEnrollment(new Date());
  const list = await apiFetch<Enrollment[]>("/my/enrollments");
  return list[0] ?? noBatchEnrollment(user);
});

/** id of the stand-in enrollment below; pages can check `enrollment.id === NO_BATCH`. */
export const NO_BATCH = 0;

/**
 * Stand-in for someone signed in without a batch: a team member previewing the portal, or a student whose
 * batch was removed or not set yet. Pages render instead of crashing. Team members still see the whole
 * course (the API lets the team preview it); a student without a batch sees no locked program content.
 */
function noBatchEnrollment(user: User): Enrollment {
  const team = user.role !== "student";
  const today = new Date().toISOString().slice(0, 10);
  return {
    id: NO_BATCH,
    status: "pending",
    enrolledAt: new Date().toISOString(),
    batch: {
      id: NO_BATCH,
      programId: NO_BATCH,
      name: team ? "Team preview" : "No course yet",
      startDate: today,
      endDate: today,
      seats: 0,
      seatsTaken: 0,
      coach: { id: NO_BATCH, name: "Bobby Singh", title: "MD, Red Bean Hospitality" },
      price: 0,
      status: "upcoming",
    },
    program: { id: NO_BATCH, title: "Kitchen Auto Pilot", slug: "kitchen-auto-pilot", durationWeeks: 52 },
    progressPct: 0,
    attendancePct: 0,
    currentWeek: team ? 52 : 1,
  };
}

export async function getSchedule(range?: { from?: string; to?: string }): Promise<ClassSession[]> {
  await requireUser();
  if (isMock) return mstore.withSessionOverlays(mock.mockSessions(new Date()));
  const q = new URLSearchParams(Object.entries(range ?? {}).filter(([, v]) => v) as [string, string][]);
  return apiFetch<ClassSession[]>(`/my/schedule?${q}`);
}

export async function getSessionById(id: number): Promise<ClassSession | null> {
  await requireUser();
  if (isMock) return mstore.withSessionOverlays(mock.mockSessions(new Date())).find((s) => s.id === id) ?? null;
  try {
    return await apiFetch<ClassSession>(`/sessions/${id}`);
  } catch {
    return null;
  }
}

export const getModules = cache(async (): Promise<ProgramModule[]> => {
  await requireUser();
  if (isMock) return mock.mockModules(new Date()).map((m) => ({ ...m, lessons: [...m.lessons, ...(mstore.store.lessonsAdded.get(m.id) ?? [])] }));
  const [user, e] = await Promise.all([requireUser(), getEnrollment()]);
  // The program is locked for a student whose seat is not active yet (the API would refuse them).
  if (!hasProgram(user, e)) return [];
  return apiFetch<ProgramModule[]>(`/programs/${e.program.slug}/modules`);
});

/** Is the 52-week program open to this person? (Approved by our team, in a batch, or a team member.) */
export const hasProgram = (user: User, e: Enrollment) => user.role !== "student" || e.status === "active" || e.status === "completed";

/** Everything the student can watch: the program first (when it is open to them), then the other courses. */
export const getCourses = cache(async (): Promise<Course[]> => {
  const [user, enrollment, modules] = await Promise.all([requireUser(), getEnrollment(), getModules()]);
  const program: Course = {
    id: enrollment.program.id,
    slug: enrollment.program.slug,
    title: enrollment.program.title,
    tagline: "Your 52-week program (52 Sundays × 2 hours = 104 hours): step-by-step video lessons from Bobby Singh.",
    kind: "program",
    level: "Advanced",
    cover: PROGRAM_COVER,
    coach: enrollment.batch.coach,
    modules,
  };
  // Admin edits to the program change its name, summary and photo only; its lessons stay the student's own.
  const programEdit = isMock ? mstore.store.courseOverrides.get(program.slug) : undefined;
  if (programEdit) Object.assign(program, { title: programEdit.title, tagline: programEdit.tagline, cover: programEdit.cover ?? program.cover });
  const shortCourses = mock.mockShortCourses()
    .filter((c) => !mock.MOCK_LOCKED.has(c.slug) || mstore.store.courseRequests.some((r) => r.student.id === user.id && r.course.slug === c.slug && r.status === "approved"))
    .map(mstore.withCourseEdits)
    .filter((c): c is Course => c !== null && c.status !== "draft");
  const all = isMock
    ? [program, ...shortCourses, ...mstore.publishedCourses(await getRequestTime())]
    : [...(hasProgram(user, enrollment) ? [program] : []), ...(await apiFetch<Course[]>("/my/courses?kind=short"))];
  return all.map(withoutLockedMedia);
});

/** Never send a locked lesson's video/poster URL to the browser: it would be readable in the page data. */
function withoutLockedMedia(c: Course): Course {
  return {
    ...c,
    modules: c.modules.map((m) => ({ ...m, lessons: m.lessons.map((l) => (l.locked ? { ...l, videoSrc: null, posterSrc: null } : l)) })),
  };
}

/** One lesson with its course and module, for the player. Null when it does not exist for this student. */
export async function getLesson(id: number) {
  const courses = await getCourses();
  for (const course of courses) {
    for (const mod of course.modules) {
      const lesson = mod.lessons.find((l) => l.id === id);
      if (lesson) return { course, module: mod, lesson };
    }
  }
  return null;
}

export async function getPayments(): Promise<PaymentSummary> {
  await requireUser();
  if (isMock) return mock.mockPayments(new Date());
  return apiFetch<PaymentSummary>("/my/payments");
}

export async function getAnnouncements(): Promise<Announcement[]> {
  await requireUser();
  if (isMock) return mock.mockAnnouncements(new Date());
  return apiFetch<Announcement[]>("/my/announcements");
}

/** Request time on the server, so client views can render time-relative state before hydration. */
export async function getRequestTime(): Promise<number> {
  await connection();
  return Date.now();
}

export async function getAssignments(): Promise<Assignment[]> {
  const user = await requireUser();
  if (isMock) return mstore.studentAssignments(user, new Date());
  return apiFetch<Assignment[]>("/my/assignments");
}

export async function getDoubts(): Promise<Doubt[]> {
  const user = await requireUser();
  if (isMock) return mstore.studentDoubts(user, new Date());
  return apiFetch<Doubt[]>("/my/doubts");
}

export async function getBillingProfile(): Promise<BillingProfile | null> {
  const user = await requireUser();
  if (isMock) return mstore.store.billing.get(user.id) ?? null;
  return apiFetch<BillingProfile | null>("/my/billing-profile");
}

export async function getReminderPrefs(): Promise<ReminderPrefs> {
  const user = await requireUser();
  if (isMock) return mstore.store.prefs.get(user.id) ?? mstore.DEFAULT_PREFS;
  return apiFetch<ReminderPrefs>("/my/reminder-prefs");
}

/** Certificates: the steps left on each course and the certificate once earned. */
export async function getCertificates(): Promise<CertificateEntry[]> {
  const user = await requireUser();
  if (!isMock) return apiFetch<CertificateEntry[]>("/my/certificates");

  // Mock: same rules as the Laravel CertificateService, from the demo enrollment.
  const [e, modules, assignments] = await Promise.all([getEnrollment(), getModules(), getAssignments()]);
  const lessons = modules.flatMap((m) => m.lessons);
  const lessonsDone = lessons.filter((l) => l.completed).length;
  const sent = assignments.filter((a) => a.submission).length;
  const allSteps: CertificateEntry["steps"] = [
    { key: "attendance", label: "Attend 75% or more of the classes", done: e.attendancePct >= 75, current: e.attendancePct, total: 100, unit: "%" },
    { key: "lessons", label: "Finish every lesson", done: lessons.length > 0 && lessonsDone >= lessons.length, current: lessonsDone, total: lessons.length, unit: null },
    // The program certificate also waits for the batch to finish (a running batch has only part of the lessons out).
    { key: "weeks", label: `Complete all ${e.program.durationWeeks} weeks of the course`, done: e.currentWeek > e.program.durationWeeks, current: Math.min(e.currentWeek, e.program.durationWeeks), total: e.program.durationWeeks, unit: null },
    { key: "homework", label: "Send all your homework", done: assignments.length > 0 && sent >= assignments.length, current: sent, total: assignments.length, unit: null },
    { key: "final", label: "Pass the final test", done: false, current: 0, total: 1, unit: null, hint: "The final test is in the last week." },
  ];
  // Steps for switched-off features (lib/features.ts) are not asked for. The final test goes with homework.
  const steps = allSteps.filter((x) => (x.key !== "attendance" || FEATURES.attendance) && (x.key !== "homework" && x.key !== "final" || FEATURES.homework));
  // Each self-paced course: earned once every lesson is done (the demo has one finished course).
  const shortEntries: CertificateEntry[] = (await getCourses())
    .filter((c) => c.kind === "short")
    .map((c) => {
      const ls = c.modules.flatMap((m) => m.lessons);
      const d = ls.filter((l) => l.completed).length;
      const earned = ls.length > 0 && d >= ls.length;
      return {
        course: { id: c.id, slug: c.slug, title: c.title, kind: "short" as const, batchName: null },
        status: earned ? ("earned" as const) : ("in_progress" as const),
        steps: [{ key: "lessons", label: "Finish every lesson", done: earned, current: d, total: ls.length, unit: null }],
        stepsDone: earned ? 1 : 0,
        certificate: earned ? { code: `RB-DEMO${c.id}K2Q`, studentName: user.name, courseTitle: c.title, issuedAt: new Date(Date.now() - 3 * 86_400_000).toISOString(), url: null } : null,
      };
    });
  return [
    { course: { id: e.program.id, slug: e.program.slug, title: e.program.title, kind: "program", batchName: e.batch.name }, status: "in_progress", steps, stepsDone: steps.filter((x) => x.done).length, certificate: null },
    ...shortEntries,
  ];
}
