import type { Metadata } from "next";
import { Suspense } from "react";
import { RequestsView } from "@/components/admin/requests-view";
import { PortalSkeleton } from "@/components/portal/skeletons";
import { requireRole } from "@/lib/api/data";
import { getBatches, getCourseRequests } from "@/lib/api/data-admin";

export const metadata: Metadata = { title: "Course requests" };

export default function CourseRequestsPage() {
  return (
    <Suspense fallback={<PortalSkeleton variant="list" />}>
      <Requests />
    </Suspense>
  );
}

async function Requests() {
  const [user, rows, batches] = await Promise.all([requireRole(), getCourseRequests(), getBatches()]);
  return (
    <RequestsView
      rows={rows}
      canDecide={user.role !== "coach"}
      batches={batches.map(({ id, name, programTitle, seats, seatsTaken, status }) => ({ id, name, programTitle, seats, seatsTaken, status }))}
    />
  );
}
