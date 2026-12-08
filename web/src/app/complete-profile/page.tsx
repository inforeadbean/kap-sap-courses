import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { LangProvider } from "@/components/i18n";
import { ProfileSetup } from "@/components/portal/profile-setup";
import { Logo } from "@/components/ui/logo";
import { requireUser } from "@/lib/api/data";
import { getLang, getTextSize } from "@/lib/i18n/server";
import { textSizeClass } from "@/lib/i18n/dict";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Complete your profile", robots: { index: false } };

/**
 * Asked once after the first sign-in while a student's details are missing (the student layout sends them
 * here), and reused as "Edit my details" from My profile (?edit=1). Outside /student so it has no menu.
 */
export default function CompleteProfilePage({ searchParams }: PageProps<"/complete-profile">) {
  return (
    <Suspense fallback={<div className="portal-easy min-h-dvh bg-bg" aria-busy />}>
      <Setup searchParams={searchParams} />
    </Suspense>
  );
}

async function Setup({ searchParams }: { searchParams: PageProps<"/complete-profile">["searchParams"] }) {
  const [user, lang, size, sp] = await Promise.all([requireUser(), getLang(), getTextSize(), searchParams]);
  const edit = sp.edit === "1" && !user.needsProfile;
  return (
    <LangProvider lang={lang}>
      <div lang={lang === "hi" ? "hi" : "en-IN"} className={cn("portal-easy rb-themed min-h-dvh bg-bg", textSizeClass[size])}>
        <header className="mx-auto flex w-full max-w-xl items-center justify-between px-4 pt-6 sm:pt-10">
          {edit ? (
            <Link href="/student/profile" aria-label="Kitchen Auto Pilot">
              <Logo sub={false} imgClassName="h-12" priority />
            </Link>
          ) : (
            <Logo sub={false} imgClassName="h-12" priority />
          )}
        </header>
        <main className="px-4 pb-16 pt-6 sm:pt-8">
          <ProfileSetup user={user} edit={edit} />
        </main>
      </div>
    </LangProvider>
  );
}
