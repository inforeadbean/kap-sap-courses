import type { Metadata } from "next";
import { Suspense } from "react";
import { CoursesView, type CourseProgress } from "@/components/portal/courses-view";
import { PageTransition } from "@/components/portal/shell";
import { PortalSkeleton } from "@/components/portal/skeletons";
import { getCourses } from "@/lib/api/data";
import { getCatalog } from "@/lib/api/data-catalog";

export const metadata: Metadata = { title: "Courses" };

export default function CoursesPage() {
  return (
    <PageTransition>
      <Suspense fallback={<PortalSkeleton variant="learn" />}>
        <Courses />
      </Suspense>
    </PageTransition>
  );
}

async function Courses() {
  // The catalogue says what exists and what is bought; the student's own courses add progress and the coach.
  const [catalog, mine] = await Promise.all([getCatalog(), getCourses().catch(() => [])]);
  const progress: Record<string, CourseProgress> = {};
  for (const c of mine) {
    const lessons = c.modules.flatMap((m) => m.lessons);
    progress[c.slug] = { done: lessons.filter((l) => l.completed).length, total: lessons.length, started: lessons.some((l) => l.watchedSec > 0), coach: c.coach?.name ?? null };
  }
  return <CoursesView courses={catalog} progress={progress} />;
}
