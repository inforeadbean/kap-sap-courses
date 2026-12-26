import type { Metadata } from "next";
import { Suspense } from "react";
import { NoticesAdmin } from "@/components/admin/notices-view";
import { PortalSkeleton } from "@/components/portal/skeletons";
import { requireRole } from "@/lib/api/data";
import { getAdminNotices, getBatches } from "@/lib/api/data-admin";

export const metadata: Metadata = { title: "Notifications" };

export default function AdminNoticesPage() {
  return (
    <Suspense fallback={<PortalSkeleton variant="list" />}>
      <Notices />
    </Suspense>
  );
}

async function Notices() {
  const [user, { items, pushReady }, batches] = await Promise.all([requireRole(), getAdminNotices(), getBatches()]);
  return <NoticesAdmin items={items} pushReady={pushReady} canSend={user.role !== "coach"} batches={batches.map(({ id, name }) => ({ id, name }))} />;
}
