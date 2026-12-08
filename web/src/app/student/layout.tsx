import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getCurrentUser } from "@/lib/api/data";
import { LangProvider } from "@/components/i18n";
import { HelpButton, MobileTabBar, Sidebar, Topbar } from "@/components/portal/shell";
import { AdminSwitch, UserChip, UserChipSkeleton } from "@/components/portal/user-chip";
import { getLang, getTextSize } from "@/lib/i18n/server";
import { textSizeClass } from "@/lib/i18n/dict";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: { default: "Student portal", template: "%s · Kitchen Auto Pilot" }, robots: { index: false } };

/**
 * Easy-to-use portal for all students (many are older / non-technical):
 * larger base text (.portal-easy), big tap targets, simple words, English / हिंदी.
 * The language cookie is read on the server so the first paint is already in the right language.
 */
export default function StudentLayout({ children }: LayoutProps<"/student">) {
  return (
    <Suspense fallback={<div className="portal-easy min-h-dvh bg-bg" aria-busy />}>
      <StudentShell>{children}</StudentShell>
    </Suspense>
  );
}

async function StudentShell({ children }: { children: React.ReactNode }) {
  const [lang, size, user] = await Promise.all([getLang(), getTextSize(), getCurrentUser()]);
  // A student whose details are missing fills "Complete your profile" first (asked once; the photo can be skipped).
  if (user?.needsProfile) redirect("/complete-profile");
  const chip = (compact = false, dark = false) => (
    <Suspense fallback={<UserChipSkeleton compact={compact} dark={dark} />}>
      <UserChip compact={compact} dark={dark} href="/student/profile" />
    </Suspense>
  );
  return (
    <LangProvider lang={lang}>
      <div lang={lang === "hi" ? "hi" : "en-IN"} className={cn("portal-easy rb-themed min-h-dvh bg-bg lg:grid lg:grid-cols-[264px_minmax(0,1fr)]", textSizeClass[size])}>
        <Sidebar user={chip(false, true)} extra={<Suspense><AdminSwitch /></Suspense>} />
        <div className="rb-canvas min-w-0">
          {/* No avatar in the top bar: the sidebar card (desktop) and the My profile tab (phones) cover it. */}
          <Topbar extra={<Suspense><AdminSwitch compact /></Suspense>} />
          <main className="mx-auto w-full max-w-[1440px] px-4 pb-40 pt-6 sm:px-8 lg:px-10 lg:pb-16 lg:pt-10">{children}</main>
        </div>
        <MobileTabBar />
        <HelpButton />
      </div>
    </LangProvider>
  );
}
