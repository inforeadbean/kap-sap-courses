"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Download, Share, SquarePlus, Smartphone } from "lucide-react";
import { FaAndroid, FaApple } from "react-icons/fa6";
import { mkButtonClass } from "@/components/marketing/mk-button";

/** Served by Laravel on the same domain (nginx sends /api to it). */
const APK_URL = "/api/v1/app/android";
const INFO_URL = "/api/v1/app/info";

type Info = { available: boolean; sizeBytes: number | null; updatedAt: string | null };

function useAndroidInfo() {
  const [info, setInfo] = useState<Info | "loading" | "unknown">("loading");
  useEffect(() => {
    let live = true;
    fetch(INFO_URL, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((j: { data: { android: Info } }) => live && setInfo(j.data.android))
      .catch(() => live && setInfo("unknown"));
    return () => {
      live = false;
    };
  }, []);
  return info;
}

function Step({ n, en, hi, icon }: { n: number; en: React.ReactNode; hi: string; icon?: React.ReactNode }) {
  return (
    <li className="flex gap-4">
      <span className="font-display flex size-8 shrink-0 items-center justify-center rounded-full bg-ink-950 text-sm font-semibold text-cream-50">
        {n}
      </span>
      <div className="pt-0.5">
        <p className="text-[16px] font-medium text-ink-900">
          {en}
          {icon && <span className="ml-1.5 inline-block align-[-2px]">{icon}</span>}
        </p>
        <p lang="hi" className="mt-0.5 text-[15px] text-ink-500">
          {hi}
        </p>
      </div>
    </li>
  );
}

export function AndroidCard() {
  const info = useAndroidInfo();
  const notYet = info !== "loading" && info !== "unknown" && !info.available;
  const size = info !== "loading" && info !== "unknown" && info.sizeBytes ? `${Math.round(info.sizeBytes / 1_000_000)} MB` : null;

  return (
    <section aria-labelledby="android" className="flex flex-col rounded-2xl border border-ink-950/10 bg-white p-6 sm:p-8">
      <div className="flex items-center gap-3">
        <span className="flex size-12 items-center justify-center rounded-xl bg-[#3ddc84]/15 text-[#1f8f4e]">
          <FaAndroid className="size-6" aria-hidden />
        </span>
        <div>
          <h2 id="android" className="font-display text-2xl font-bold tracking-tight text-ink-950">Android phone</h2>
          <p className="text-sm text-ink-500">Samsung, Vivo, Oppo, Redmi, Realme, OnePlus and others</p>
        </div>
      </div>

      {notYet ? (
        <p className="mt-6 rounded-xl bg-cream-100 p-4 text-[15px] text-ink-700">
          The Android app is almost ready. Until then, use the student portal in your phone browser:{" "}
          <Link href="/login" className="font-semibold text-bean-700 underline underline-offset-4">sign in here</Link>.
        </p>
      ) : (
        <>
          <a href={APK_URL} download className={mkButtonClass("primary", "lg", "mt-6 w-full sm:w-auto")}>
            <Download aria-hidden />
            Download the app{size ? ` · ${size}` : ""}
          </a>
          <p className="mt-2 text-sm text-ink-500">Free · Coming to Google Play soon</p>
        </>
      )}

      <h3 className="mt-8 text-xs font-semibold uppercase tracking-[0.16em] text-ink-500">How to install</h3>
      <ol className="mt-4 space-y-4">
        <Step n={1} en="Tap Download the app." hi="“Download the app” बटन दबाएँ।" />
        <Step n={2} en="Open the downloaded file (kitchen-auto-pilot.apk)." hi="डाउनलोड हुई फ़ाइल खोलें।" />
        <Step
          n={3}
          en={<>If the phone asks, tap <strong>Settings</strong> and turn on <strong>Allow from this source</strong>, then go back.</>}
          hi="अगर फ़ोन पूछे, तो Settings में “इस स्रोत से अनुमति दें” चालू करें और वापस आएँ।"
        />
        <Step n={4} en={<>Tap <strong>Install</strong>, then <strong>Open</strong>.</>} hi="Install दबाएँ, फिर Open।" />
      </ol>
    </section>
  );
}

export function IphoneCard() {
  return (
    <section aria-labelledby="iphone" className="flex flex-col rounded-2xl border border-ink-950/10 bg-white p-6 sm:p-8">
      <div className="flex items-center gap-3">
        <span className="flex size-12 items-center justify-center rounded-xl bg-ink-950/5 text-ink-950">
          <FaApple className="size-6" aria-hidden />
        </span>
        <div>
          <h2 id="iphone" className="font-display text-2xl font-bold tracking-tight text-ink-950">iPhone</h2>
          <p className="text-sm text-ink-500">Add the student portal to your home screen. It opens like an app.</p>
        </div>
      </div>

      <Link href="/login" className={mkButtonClass("outline", "lg", "mt-6 w-full sm:w-auto")}>
        <Smartphone aria-hidden />
        Open the student portal
      </Link>
      <p className="mt-2 text-sm text-ink-500">Open this page in <strong>Safari</strong> for the steps below.</p>

      <h3 className="mt-8 text-xs font-semibold uppercase tracking-[0.16em] text-ink-500">How to add it</h3>
      <ol className="mt-4 space-y-4">
        <Step n={1} en="Open kitchenfoodconsultant.in/login in Safari." hi="Safari में kitchenfoodconsultant.in/login खोलें।" />
        <Step
          n={2}
          en={<>Tap the <strong>Share</strong> button at the bottom.</>}
          icon={<Share className="size-4 text-ink-500" aria-label="Share icon" />}
          hi="नीचे Share बटन दबाएँ।"
        />
        <Step
          n={3}
          en={<>Scroll down and tap <strong>Add to Home Screen</strong>.</>}
          icon={<SquarePlus className="size-4 text-ink-500" aria-label="Add to Home Screen icon" />}
          hi="नीचे जाकर “Add to Home Screen” दबाएँ।"
        />
        <Step n={4} en={<>Tap <strong>Add</strong>. The Kitchen Auto Pilot icon is now on your home screen.</>} hi="Add दबाएँ। अब ऐप का आइकन होम स्क्रीन पर है।" />
      </ol>
    </section>
  );
}
