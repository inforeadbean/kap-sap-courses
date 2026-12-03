"use client";

import { motion } from "motion/react";
import { useState, useTransition } from "react";
import Link from "next/link";
import { ArrowRight, Award, Bell, Check, Circle, Eye, Languages, LogOut, MessageCircleQuestion, Phone, UserRound } from "lucide-react";
import { toast } from "sonner";
import { LangToggle, TextSizePicker, useT, useFmt } from "@/components/i18n";
import { logout } from "@/lib/actions/auth";
import { saveReminderPrefs } from "@/lib/actions/student";
import type { TextSize } from "@/lib/i18n/dict";
import type { ReminderPrefs, User } from "@/lib/types";
import { FEATURES } from "@/lib/features";
import { cn, initials } from "@/lib/utils";
import { PageHeader, Section, ToggleRow } from "./ui";
import { StudentAccentPicker } from "@/components/theme/student-accent-picker";

type Cert = { attendancePct: number; lessonsDone: number; lessonsTotal: number; homeworkSent: number; homeworkTotal: number };

export function ProfileView({ user, batchName, since, textSize, prefs: initialPrefs, cert }: { user: User; batchName: string; since: string; textSize: TextSize; prefs: ReminderPrefs; cert: Cert }) {
  const { fmtDate } = useFmt();
  const { t } = useT();
  const T = t.profile;
  const [prefs, setPrefs] = useState(initialPrefs);
  const [, start] = useTransition();

  const toggle = (k: keyof ReminderPrefs) => (v: boolean) => {
    const next = { ...prefs, [k]: v };
    setPrefs(next);
    start(async () => {
      const res = await saveReminderPrefs(next);
      if (res.ok) toast.success(T.saved);
      else {
        setPrefs(prefs);
        toast.error(res.error);
      }
    });
  };

  // Steps for switched-off features (lib/features.ts) are left out; the final test goes with homework.
  const steps: { done: boolean; label: string; hint?: string }[] = [
    ...(FEATURES.attendance ? [{ done: cert.attendancePct >= 75, label: T.certAttendance(cert.attendancePct) }] : []),
    { done: cert.lessonsTotal > 0 && cert.lessonsDone >= cert.lessonsTotal, label: T.certLessons(cert.lessonsDone, cert.lessonsTotal) },
    ...(FEATURES.homework
      ? [
          { done: cert.homeworkTotal > 0 && cert.homeworkSent >= cert.homeworkTotal, label: T.certHomework(cert.homeworkSent, cert.homeworkTotal) },
          { done: false, label: T.certFinal, hint: T.certFinalWhen },
        ]
      : []),
  ];
  const doneSteps = steps.filter((s) => s.done).length;

  return (
    <div className="space-y-8">
      <PageHeader icon={UserRound} title={T.title} sub={T.sub} />

      {/* Who you are, plus the two things students open most from here */}
      <motion.section
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.55 }}
        className="overflow-hidden rounded-3xl bg-[linear-gradient(120deg,var(--color-bean-50),#ffffff_58%)] p-6 text-fg ring-1 ring-bean-100 shadow-[0_14px_34px_-16px_rgb(var(--accent-rgb)/0.2)] sm:p-8"
      >
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 items-center gap-5">
            <span className="font-display grid size-20 shrink-0 place-items-center rounded-full bg-bean-600 text-3xl font-extrabold text-white shadow-[var(--btn-glow)] sm:size-24">{initials(user.name)}</span>
            <div className="min-w-0">
              <h2 className="font-display truncate text-2xl font-bold tracking-[-0.02em] sm:text-3xl">{user.name}</h2>
              <p className="mt-1 text-base text-fg-muted">
                {batchName} · {T.since(fmtDate(since))}
              </p>
              <div className="mt-3 flex flex-wrap gap-2 text-sm">
                {user.phone && <span className="inline-flex items-center gap-1.5 rounded-lg bg-white px-2.5 py-1 ring-1 ring-bean-100"><Phone className="size-3.5" /> {user.phone}</span>}
                {user.email && <span className="inline-flex min-w-0 items-center gap-1.5 truncate rounded-lg bg-white px-2.5 py-1 ring-1 ring-bean-100">{user.email}</span>}
              </div>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:w-[26rem] lg:shrink-0">
            <Link href="/student/certificate" className="flex min-h-14 items-center justify-center gap-3 rounded-full bg-bean-600 px-5 text-base font-semibold text-white shadow-[var(--btn-glow)] transition-colors hover:bg-bean-700">
              <Award className="size-5" /> {t.nav.certificate}
            </Link>
            <Link href="/student/doubts" className="flex min-h-14 items-center justify-center gap-3 rounded-full border border-line-strong bg-white px-5 text-base font-semibold text-fg transition-colors hover:bg-surface-2">
              <MessageCircleQuestion className="size-5" /> {t.nav.doubts}
            </Link>
          </div>
        </div>
      </motion.section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          <Section title={T.comfort} icon={Eye}>
            <div className="divide-y divide-line">
              <div className="pb-5">
                <div className="mb-3 text-base font-semibold text-fg">{T.textSize}</div>
                <TextSizePicker initial={textSize} />
                <p className="mt-3 rounded-xl bg-surface-2 px-4 py-3 text-base text-fg">{T.preview}</p>
              </div>
              <div className="flex flex-col gap-3 py-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2 text-base font-semibold text-fg">
                  <Languages className="size-5 text-fg-muted" /> {T.language}
                </div>
                <LangToggle />
              </div>
              <div className="flex flex-col gap-3 pt-5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="text-base font-semibold text-fg">{t.shell.colourTitle}</div>
                  <p className="text-sm text-fg-muted">{t.shell.colourHint}</p>
                </div>
                <StudentAccentPicker className="w-fit" />
              </div>
            </div>
          </Section>

          <Section title={T.details} icon={Phone}>
            <dl className="divide-y divide-line">
              {[
                [T.name, user.name],
                [T.phone, user.phone ?? "—"],
                [T.email, user.email ?? "—"],
                [T.batch, batchName],
              ].map(([k, v]) => (
                <div key={k} className="flex flex-col gap-0.5 py-3.5 sm:flex-row sm:justify-between sm:gap-4">
                  <dt className="text-base text-fg-muted">{k}</dt>
                  <dd className="break-all text-base font-semibold text-fg sm:text-right">{v}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-3 rounded-xl bg-surface-2 px-4 py-3 text-sm text-fg-muted">{T.changeHint}</p>
          </Section>
        </div>

        <div className="space-y-6 lg:col-span-5">
          <Section title={T.certificate} icon={Award} action={<span className="text-sm font-semibold text-fg-muted">{T.certCount(doneSteps, steps.length)}</span>}>
            <p className="-mt-2 mb-4 text-base text-fg-muted">{T.certSub}</p>
            <div className="mb-4 h-3 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-valuenow={doneSteps} aria-valuemin={0} aria-valuemax={steps.length}>
              <motion.div initial={{ width: 0 }} animate={{ width: `${(doneSteps / Math.max(1, steps.length)) * 100}%` }} transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }} className="h-full rounded-full bg-emerald-600" />
            </div>
            <ol className="space-y-2">
              {steps.map((s, i) => (
                <li key={i} className={cn("flex items-start gap-3 rounded-xl p-3.5", s.done ? "bg-emerald-50" : "bg-surface-2")}>
                  <span className={cn("mt-0.5 grid size-7 shrink-0 place-items-center rounded-full", s.done ? "bg-emerald-600 text-white" : "border-2 border-line-strong text-fg-muted")}>
                    {s.done ? <Check className="size-4" strokeWidth={3} /> : <Circle className="size-2 fill-current" />}
                  </span>
                  <span className="min-w-0">
                    <span className={cn("block text-base", s.done ? "font-medium text-emerald-900" : "text-fg")}>{s.label}</span>
                    {s.hint && <span className="text-sm text-fg-muted">{s.hint}</span>}
                  </span>
                </li>
              ))}
            </ol>
            <Link href="/student/certificate" className="mt-4 inline-flex min-h-11 items-center gap-1.5 text-base font-semibold text-bean-700 hover:underline">
              {t.nav.certificate} <ArrowRight className="size-4" />
            </Link>
          </Section>

          {FEATURES.live && (
            <Section title={T.reminders} icon={Bell}>
              <p className="-mt-2 mb-2 text-base text-fg-muted">{T.remindersSub}</p>
              <div className="divide-y divide-line">
                <ToggleRow label={T.whatsapp} on={prefs.whatsapp} onChange={toggle("whatsapp")} />
                <ToggleRow label={T.emailMsgs} on={prefs.email} onChange={toggle("email")} />
                <ToggleRow label={T.dayBefore} on={prefs.dayBefore} onChange={toggle("dayBefore")} disabled={!prefs.whatsapp && !prefs.email} />
                <ToggleRow label={T.min15} on={prefs.min15} onChange={toggle("min15")} disabled={!prefs.whatsapp && !prefs.email} />
              </div>
            </Section>
          )}

          <form action={logout}>
            <button className="flex min-h-14 w-full items-center justify-center gap-2 rounded-full border border-line-strong bg-surface text-base font-semibold text-fg transition-colors hover:border-bean-300 hover:bg-bean-50 hover:text-bean-700">
              <LogOut className="size-5" /> {t.shell.logout}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
