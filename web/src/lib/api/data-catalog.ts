import "server-only";
import type { CatalogCourse, CatalogDetails, Course } from "../types";
import { apiFetch, isMock } from "./client";
import { getCourses, requireUser } from "./data";
import { MOCK_FOR_SALE, mockShortCourses } from "./mock";

/** Mock mode: demo courses for sale, shown as not bought with a price (+18% GST). */
const forSale = (): CatalogCourse[] =>
  mockShortCourses()
    .filter((c) => c.slug in MOCK_FOR_SALE)
    .map((c) => {
      const price = MOCK_FOR_SALE[c.slug]!;
      const gst = Math.round(price * 0.18);
      return { ...fromCourse(c), owned: false, price, gst, total: price + gst };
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
    price: null,
    gst: 0,
    total: null,
    nextBatch: null,
    owned: true,
  };
};

/** Every course the academy sells, with price, length and whether the student already has it. Same as GET /home in the app. */
export async function getCatalog(): Promise<CatalogCourse[]> {
  await requireUser();
  if (isMock) return [...(await getCourses()).map(fromCourse), ...forSale()];
  const home = await apiFetch<{ featured: CatalogCourse[] }>("/home");
  return home.featured.map((c) => ({ ...c, coverUrl: coverPath(c.coverUrl) }));
}

export async function getCatalogCourse(slug: string): Promise<CatalogDetails | null> {
  await requireUser();
  if (isMock) {
    const c = (await getCourses()).find((x) => x.slug === slug) ?? mockShortCourses().find((x) => x.slug === slug && x.slug in MOCK_FOR_SALE);
    const sale = forSale().find((x) => x.slug === slug);
    return c ? { ...fromCourse(c), ...(sale ?? {}), description: c.description ?? null, learn: [], includes: [], audience: [], modules: c.modules.map((m) => ({ title: m.title, lessons: m.lessons.length, weeks: null })), coach: { name: c.coach.name, title: c.coach.title } } : null;
  }
  try {
    const c = await apiFetch<CatalogDetails>(`/home/courses/${encodeURIComponent(slug)}`);
    return { ...c, coverUrl: coverPath(c.coverUrl) };
  } catch {
    return null;
  }
}
