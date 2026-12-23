import type { Metadata } from "next";
import Link from "next/link";
import { AndroidCard, IphoneCard } from "@/components/marketing/get-app";
import { brand } from "@/content/site";

export const metadata: Metadata = {
  title: "Get the app",
  description: "Download the Kitchen Auto Pilot app for Android, or add the student portal to your iPhone home screen.",
  alternates: { canonical: "/app" },
};

/** kitchenfoodconsultant.in/app: the link the team shares on WhatsApp so students can install the app. */
export default function GetAppPage() {
  return (
    <article className="bg-cream-50 pb-20 pt-32 text-ink-900 sm:pb-24 sm:pt-40">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-bean-700">Kitchen Auto Pilot app</p>
        <h1 className="font-display mt-3 max-w-3xl text-4xl font-bold tracking-tight text-ink-950 sm:text-5xl">
          Your classes and lessons, on your phone.
        </h1>
        <p className="mt-4 max-w-2xl text-[17px] leading-relaxed text-ink-600">
          Watch lessons, join live classes, ask questions and get your certificate. Sign in with the username and password our
          team gave you, or with an OTP.
        </p>
        <p lang="hi" className="mt-1 max-w-2xl text-[16px] text-ink-500">
          लेसन देखें, लाइव क्लास जॉइन करें, सवाल पूछें और सर्टिफ़िकेट पाएँ।
        </p>

        <div className="mt-10 grid gap-5 lg:grid-cols-2">
          <AndroidCard />
          <IphoneCard />
        </div>

        <div className="mt-10 flex flex-col gap-3 border-t border-ink-950/10 pt-8 text-[15px] text-ink-600 sm:flex-row sm:items-center sm:justify-between">
          <span>
            Stuck? Write to <a href={`mailto:${brand.email}`} className="font-medium text-bean-700 underline underline-offset-4">{brand.email}</a>
          </span>
          <span className="flex gap-5">
            <Link href="/privacy" className="hover:text-bean-700">Privacy Policy</Link>
            <Link href="/delete-account" className="hover:text-bean-700">Delete account</Link>
          </span>
        </div>
      </div>
    </article>
  );
}
