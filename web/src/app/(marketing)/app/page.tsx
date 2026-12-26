import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Award, Download, FileDown, MessageCircleQuestion, Video } from "lucide-react";
import { FaWhatsapp } from "react-icons/fa6";
import { AndroidDownload, HeroPhones, ScreenTour } from "@/components/marketing/get-app";
import { mkButtonClass } from "@/components/marketing/mk-button";
import { brand } from "@/content/site";

export const metadata: Metadata = {
  title: "Get the Android app",
  description: "Download the Kitchen Auto Pilot app for Android: watch lessons, join live classes, ask questions and get your certificate.",
  alternates: { canonical: "/app" },
};

/** Small drawings of what the student will see on the phone at each step. Decoration only: the words say it all. */
const pic = "flex h-28 items-center justify-center rounded-xl bg-cream-50 px-4";
const STEPS: { title: string; en: React.ReactNode; hi: string; picture: React.ReactNode }[] = [
  {
    title: "Download",
    en: "Tap the Download for Android button on this page.",
    hi: "“Download for Android” बटन दबाएँ।",
    picture: (
      <span className="flex items-center gap-2 rounded-lg bg-bean-600 px-4 py-2.5 text-sm font-semibold text-white">
        <Download className="size-4" /> Download
      </span>
    ),
  },
  {
    title: "Open the file",
    en: "Open kitchen-auto-pilot.apk from your downloads.",
    hi: "डाउनलोड हुई फ़ाइल खोलें।",
    picture: (
      <span className="flex min-w-0 items-center gap-2.5 rounded-lg border border-ink-950/10 bg-white px-3 py-2.5 text-sm font-medium text-ink-900">
        <FileDown className="size-5 shrink-0 text-bean-600" /> <span className="truncate">kitchen-auto-pilot.apk</span>
      </span>
    ),
  },
  {
    title: "Allow",
    en: <>If the phone asks, open <strong>Settings</strong>, turn on <strong>Allow from this source</strong> and go back.</>,
    hi: "फ़ोन पूछे तो Settings में अनुमति चालू करें और वापस आएँ।",
    picture: (
      <span className="flex items-center gap-3 rounded-lg border border-ink-950/10 bg-white px-3 py-2.5 text-sm font-medium text-ink-900">
        Allow from this source
        <span className="flex h-5 w-9 shrink-0 justify-end rounded-full bg-[#1f8f4e] p-0.5"><span className="size-4 rounded-full bg-white" /></span>
      </span>
    ),
  },
  {
    title: "Install",
    en: <>Tap <strong>Install</strong>, then <strong>Open</strong>, and sign in.</>,
    hi: "Install दबाएँ, फिर Open, और साइन इन करें।",
    picture: (
      <span className="flex items-center gap-3">
        <Image src="/app-icons/icon-192.png" alt="" width={52} height={52} className="rounded-xl" />
        <span className="rounded-lg bg-ink-950 px-4 py-2.5 text-sm font-semibold text-white">Install</span>
      </span>
    ),
  },
];

const ALSO = [
  { icon: Video, title: "Live classes", text: "See your next class and join it from the app." },
  { icon: MessageCircleQuestion, title: "Ask a question", text: "Send your doubt and read the answer in the same place." },
  { icon: Award, title: "Your certificate", text: "Follow your progress, then open and share it." },
];

const wrap = "mx-auto max-w-7xl px-5 sm:px-8";
const h2 = "font-display text-3xl font-bold tracking-tight sm:text-[2.75rem] sm:leading-[1.1]";

/** kitchenfoodconsultant.in/app: the link the team shares on WhatsApp so students can install the Android app. */
export default function GetAppPage() {
  return (
    <article className="bg-cream-50 text-ink-900">
      <section className="overflow-hidden bg-ink-950 text-white">
        <div className={`${wrap} grid gap-12 pt-28 sm:pt-32 lg:grid-cols-12 lg:gap-6 lg:pt-28`}>
          <div className="lg:col-span-6 lg:self-center lg:pb-16">
            <h1 className="font-display text-[2.75rem] font-bold leading-[1.02] tracking-tight sm:text-6xl xl:text-7xl">
              Your kitchen class, now on Android.
            </h1>
            <p className="mt-6 max-w-lg text-lg leading-relaxed text-white/80">
              Watch lessons, join live classes and ask questions from your phone. Sign in with the username and password our
              team gave you.
            </p>
            <p lang="hi" className="mt-2 max-w-lg text-[17px] leading-relaxed text-white/65">
              लेसन देखें, लाइव क्लास जॉइन करें और सवाल पूछें, सब अपने फ़ोन पर।
            </p>
            <div className="mt-8"><AndroidDownload /></div>
          </div>
          <div className="lg:col-span-6"><HeroPhones /></div>
        </div>
      </section>

      <section aria-labelledby="install" className="bg-white">
        <div className={`${wrap} py-16 sm:py-20 lg:py-24`}>
          <h2 id="install" className={`${h2} text-ink-950`}>Install it in four steps</h2>
          <ol className="mt-10 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((s, i) => (
              <li key={s.title}>
                <div aria-hidden className={pic}>{s.picture}</div>
                <p className="font-display mt-5 text-xl font-bold text-ink-950">
                  <span className="mr-2.5 text-bean-600">{i + 1}</span>{s.title}
                </p>
                <p className="mt-2 text-[16px] leading-relaxed text-ink-700">{s.en}</p>
                <p lang="hi" className="mt-1.5 text-[16px] leading-relaxed text-ink-500">{s.hi}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section aria-labelledby="inside" className={`${wrap} py-16 sm:py-20 lg:py-24`}>
        <h2 id="inside" className={`${h2} text-ink-950`}>Take a look inside</h2>
        <p className="mt-3 text-[17px] text-ink-600">Tap a line to see that screen.</p>
        <div className="mt-10"><ScreenTour /></div>
        <ul className="mt-14 grid gap-8 sm:grid-cols-3">
          {ALSO.map((a) => (
            <li key={a.title} className="flex gap-4">
              <a.icon aria-hidden className="mt-0.5 size-6 shrink-0 text-bean-600" strokeWidth={1.75} />
              <div>
                <h3 className="font-display text-lg font-bold text-ink-950">{a.title}</h3>
                <p className="mt-1 text-[16px] leading-relaxed text-ink-600">{a.text}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="get" className="bg-bean-600 text-white">
        <div className={`${wrap} flex flex-col gap-10 py-14 sm:py-16 lg:flex-row lg:items-center lg:justify-between`}>
          <div>
            <h2 id="get" className={h2}>Get it on your phone</h2>
            <div className="mt-7"><AndroidDownload variant="light" /></div>
          </div>
          <div className="hidden items-center gap-5 lg:flex">
            <p className="max-w-[15rem] text-right text-[17px] leading-relaxed text-white/90">
              <strong className="block font-semibold text-white">On a computer?</strong>
              Scan this with your phone camera and download the app there.
            </p>
            <span className="shrink-0 rounded-2xl bg-white p-4">
              <Image src="/app-page/qr.svg" alt="QR code that opens this page" width={132} height={132} unoptimized />
            </span>
          </div>
        </div>
      </section>

      <section aria-labelledby="help" className="mx-auto max-w-7xl px-5 py-14 sm:px-8 sm:py-16">
        <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 id="help" className="font-display text-2xl font-bold tracking-tight text-ink-950">Stuck while installing?</h2>
            <p className="mt-1.5 text-[16px] text-ink-600">
              Message our team, or{" "}
              <Link href="/login" className="font-medium text-bean-700 underline underline-offset-4">use the student portal in your browser</Link>.
            </p>
          </div>
          <a href={`https://wa.me/${brand.whatsapp}`} target="_blank" rel="noopener noreferrer" className={mkButtonClass("outline", "lg")}>
            <FaWhatsapp aria-hidden />
            WhatsApp us
          </a>
        </div>
        <p className="mt-10 flex flex-wrap gap-x-6 gap-y-2 border-t border-ink-950/10 pt-6 text-[15px] text-ink-500">
          <a href={`mailto:${brand.email}`} className="hover:text-bean-700">{brand.email}</a>
          <Link href="/privacy" className="hover:text-bean-700">Privacy Policy</Link>
          <Link href="/delete-account" className="hover:text-bean-700">Delete account</Link>
        </p>
      </section>
    </article>
  );
}
