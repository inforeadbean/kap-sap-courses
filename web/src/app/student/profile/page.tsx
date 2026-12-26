import type { Metadata } from "next";
import { Suspense } from "react";
import { PageTransition } from "@/components/portal/shell";
import { PortalSkeleton } from "@/components/portal/skeletons";
import { ProfileView } from "@/components/portal/profile-view";
import { FEATURES } from "@/lib/features";
import { getAssignments, getCourses, getEnrollment, getReminderPrefs, hasProgram, requireUser } from "@/lib/api/data";
import { getTextSize } from "@/lib/i18n/server";

export const metadata: Metadata = { title: "My profile" };

export default function ProfilePage() {
  return (
    <PageTransition>
      <Suspense fallback={<PortalSkeleton variant="list" />}>
        <Profile />
      </Suspense>
    </PageTransition>
  );
}

async function Profile() {
  const [user, enrollment, courses, assignments, prefs, textSize] = await Promise.all([requireUser(), getEnrollment(), getCourses(), FEATURES.homework ? getAssignments() : Promise.resolve([]), getReminderPrefs(), getTextSize()]);
  const program = hasProgram(user, enrollment);
  // The certificate steps are about the 52-week program when it is open, else about every open course.
  const lessons = (program ? courses.slice(0, 1) : courses).flatMap((c) => c.modules.flatMap((m) => m.lessons));
  return (
    <ProfileView
      user={user}
      batchName={program ? enrollment.batch.name : null}
      since={enrollment.enrolledAt}
      textSize={textSize}
      prefs={prefs}
      cert={{
        attendancePct: enrollment.attendancePct,
        lessonsDone: lessons.filter((l) => l.completed).length,
        lessonsTotal: lessons.length,
        homeworkSent: assignments.filter((a) => a.submission).length,
        homeworkTotal: assignments.length,
      }}
    />
  );
}
