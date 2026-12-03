import type { Metadata } from "next";
import { Suspense } from "react";
import { CoursesView } from "@/components/portal/courses-view";
import { PageTransition } from "@/components/portal/shell";
import { PortalSkeleton } from "@/components/portal/skeletons";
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
  return <CoursesView courses={await getCatalog()} />;
}
