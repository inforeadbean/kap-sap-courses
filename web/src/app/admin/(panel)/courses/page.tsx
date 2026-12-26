import type { Metadata } from "next";
import { Suspense } from "react";
import { CourseList } from "@/components/admin/course-list";
import { CoursesView } from "@/components/admin/courses-view";
import { Page } from "@/components/admin/ui";
import { PortalSkeleton } from "@/components/portal/skeletons";
import { getRequestTime } from "@/lib/api/data";
import { getAdminCourses } from "@/lib/api/data-admin";

export const metadata: Metadata = { title: "Courses" };

export default function CoursesPage({ searchParams }: PageProps<"/admin/courses">) {
  return (
    <Suspense fallback={<PortalSkeleton variant="list" />}>
      <Courses searchParams={searchParams} />
    </Suspense>
  );
}

async function Courses({ searchParams }: { searchParams: PageProps<"/admin/courses">["searchParams"] }) {
  const [courses, serverNow, sp] = await Promise.all([getAdminCourses(), getRequestTime(), searchParams]);
  const created = typeof sp.created === "string" ? sp.created : null;
  // Course content: the cohort program first, then the self-paced courses.
  const content = [...courses].sort((a, b) => (a.kind === b.kind ? 0 : a.kind === "program" ? -1 : 1));
  return (
    <div className="space-y-10">
      <Page>
        <CourseList courses={courses} serverNow={serverNow} highlight={created} />
      </Page>
      <CoursesView key={content.map((c) => c.slug).join(",")} courses={content} />
    </div>
  );
}
