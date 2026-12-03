import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CourseDetailsView } from "@/components/portal/courses-view";
import { PageTransition } from "@/components/portal/shell";
import { PortalSkeleton } from "@/components/portal/skeletons";
import { getCatalogCourse } from "@/lib/api/data-catalog";

export const metadata: Metadata = { title: "Course" };

export default function CourseDetailsPage({ params }: PageProps<"/student/courses/[slug]">) {
  return (
    <PageTransition>
      <Suspense fallback={<PortalSkeleton variant="learn" />}>
        <Details params={params} />
      </Suspense>
    </PageTransition>
  );
}

async function Details({ params }: { params: PageProps<"/student/courses/[slug]">["params"] }) {
  const { slug } = await params;
  const course = await getCatalogCourse(slug);
  if (!course) notFound();
  return <CourseDetailsView c={course} />;
}
