import type { Metadata } from "next";
import { Suspense } from "react";
import { NoticesView } from "@/components/portal/notices-view";
import { PageTransition } from "@/components/portal/shell";
import { PortalSkeleton } from "@/components/portal/skeletons";
import { getAnnouncements } from "@/lib/api/data";

export const metadata: Metadata = { title: "Notifications" };

export default function NoticesPage() {
  return (
    <PageTransition>
      <Suspense fallback={<PortalSkeleton variant="list" />}>
        <Notices />
      </Suspense>
    </PageTransition>
  );
}

async function Notices() {
  return <NoticesView items={await getAnnouncements()} />;
}
