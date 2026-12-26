import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminSidebar, AdminTopbar } from "@/components/admin/shell";
import { UserChip, UserChipSkeleton } from "@/components/portal/user-chip";
import { getAllDoubts, getCourseRequests, getLeads } from "@/lib/api/data-admin";

export const metadata: Metadata = { title: { default: "Admin console", template: "%s · Kitchen Auto Pilot admin" }, robots: { index: false } };

const Count = ({ n }: { n: number }) => (n ? <span className="relative ml-auto rounded-md bg-bean-600 px-1.5 py-px text-[11px] font-semibold tabular-nums text-white">{n}</span> : null);
async function NewLeadsBadge() {
  return <Count n={(await getLeads()).filter((l) => l.status === "new").length} />;
}
async function WaitingRequestsBadge() {
  return <Count n={(await getCourseRequests()).filter((r) => r.status === "pending").length} />;
}
async function OpenDoubtsBadge() {
  return <Count n={(await getAllDoubts()).filter((d) => d.status === "open").length} />;
}

export default function AdminPanelLayout({ children }: LayoutProps<"/admin">) {
  const chip = (opts: { compact?: boolean; dark?: boolean }) => (
    <Suspense fallback={<UserChipSkeleton {...opts} />}>
      <UserChip {...opts} />
    </Suspense>
  );
  const badges = {
    "/admin/requests": <Suspense><WaitingRequestsBadge /></Suspense>,
    "/admin/leads": <Suspense><NewLeadsBadge /></Suspense>,
    "/admin/doubts": <Suspense><OpenDoubtsBadge /></Suspense>,
  };
  return (
    <div className="admin-ui rb-themed min-h-dvh bg-bg lg:grid lg:grid-cols-[248px_minmax(0,1fr)]">
      <AdminSidebar user={chip({ dark: true })} badges={badges} />
      <div className="rb-canvas min-w-0">
        <AdminTopbar user={chip({})} mobileUser={chip({ dark: true })} badges={badges} />
        <main className="mx-auto w-full max-w-[1600px] px-4 pb-16 pt-6 sm:px-6 lg:px-8 lg:pt-8">{children}</main>
      </div>
    </div>
  );
}
