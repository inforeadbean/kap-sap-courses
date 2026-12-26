import "server-only";
import type { CatalogCourse, CatalogDetails, Course, User } from "../types";
import { apiFetch, isMock } from "./client";
import { getCourses, requireUser } from "./data";
import { MOCK_LOCKED, mockShortCourses } from "./mock";
import { store } from "./mock-store";

/** Mock mode: the locked demo courses, with this student's request if there is one. */
const locked = (user: User, open: Course[]): CatalogCourse[] =>
  mockShortCourses()
    .filter((c) => MOCK_LOCKED.has(c.slug) && !open.some((o) => o.slug === c.slug))
    .map((c) => {
      const r = store.courseRequests.find((x) => x.student.id === user.id && x.course.slug === c.slug);
      return { ...fromCourse(c), owned: false, request: r ? { status: r.status, requestedAt: r.requestedAt, reply: r.reply } : null };
    });

/** Laravel sends absolute photo URLs; the site serves the same files from /public/photos, so keep just the path. */
const coverPath = (url: string | null) => {
  if (!url) return null;
  try {
    const p = new URL(url, "http://x").pathname;
    return p.startsWith("/photos/") ? p : null;
  } catch {
    return null;
  }
};

const fromCourse = (c: Course): CatalogCourse => {
  const lessons = c.modules.flatMap((m) => m.lessons);
  return {
    slug: c.slug,
    title: c.title,
    tagline: c.tagline,
    kind: c.kind,
    level: c.level,
    durationWeeks: c.kind === "program" ? 52 : null,
    coverUrl: c.cover ?? null,
    lessons: lessons.length,
    modulesCount: c.modules.length,
    durationSec: lessons.reduce((a, l) => a + l.durationSec, 0),
    learners: 0,
    nextBatch: null,
    owned: true,
    request: null,
  };
};

/** Every course, with its length and whether it is open to this student or locked. Same as GET /home in the app. */
export async function getCatalog(): Promise<CatalogCourse[]> {
  const user = await requireUser();
  if (isMock) {
    const open = await getCourses();
    return [...open.map(fromCourse), ...locked(user, open)];
  }
  const home = await apiFetch<{ featured: CatalogCourse[] }>("/home");
  return home.featured.map((c) => ({ ...c, coverUrl: coverPath(c.coverUrl) }));
}

export async function getCatalogCourse(slug: string): Promise<CatalogDetails | null> {
  const user = await requireUser();
  if (isMock) {
    const open = await getCourses();
    const c = open.find((x) => x.slug === slug) ?? mockShortCourses().find((x) => x.slug === slug && MOCK_LOCKED.has(x.slug));
    const shut = locked(user, open).find((x) => x.slug === slug);
    return c ? { ...fromCourse(c), ...(shut ?? {}), description: c.description ?? null, learn: [], includes: [], audience: [], modules: c.modules.map((m) => ({ title: m.title, lessons: m.lessons.length, weeks: null })), coach: { name: c.coach.name, title: c.coach.title } } : null;
  }
  try {
    const c = await apiFetch<CatalogDetails>(`/home/courses/${encodeURIComponent(slug)}`);
    return { ...c, coverUrl: coverPath(c.coverUrl) };
  } catch {
    return null;
  }
}
