"use client";

import { motion } from "motion/react";
import { useState, useTransition } from "react";
import Link from "next/link";
import { ArrowRight, Award, Bell, Check, Eye, Info, Languages, LogOut, Mail, Palette, Phone, UserRound, Users } from "lucide-react";
import { toast } from "sonner";
import { LangToggle, TextSizePicker, useT, useFmt } from "@/components/i18n";
import { logout } from "@/lib/actions/auth";
import { saveReminderPrefs } from "@/lib/actions/student";
import type { TextSize } from "@/lib/i18n/dict";
import type { ReminderPrefs, User } from "@/lib/types";
import { FEATURES } from "@/lib/features";
import { cn, initials } from "@/lib/utils";
import { PageHeader, Section, ToggleRow, btnSecondary, heroSoft } from "./ui";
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
  const pct = cert.lessonsTotal ? Math.round((cert.lessonsDone / cert.lessonsTotal) * 100) : 0;
  const stats = [
    { value: `${pct}%`, label: t.home.progress },
    { value: `${cert.lessonsDone}/${cert.lessonsTotal}`, label: t.home.lessons },
    { value: `${doneSteps}/${steps.length}`, label: T.certSteps },
  ];
  const details: { icon: typeof Phone; label: string; value: string }[] = [
    { icon: UserRound, label: T.name, value: user.name },
    { icon: Phone, label: T.phone, value: user.phone ?? "—" },
    { icon: Mail, label: T.email, value: user.email ?? "—" },
    { icon: Users, label: T.batch, value: batchName },
  ];

  return (
    <div className="space-y-8">
      <PageHeader icon={UserRound} title={T.title} sub={T.sub} />

      {/* Who you are, and your progress at a glance */}
      <motion.section initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className={cn(heroSoft, "@container p-6 sm:p-8")}>
        <div className="flex flex-col gap-7 @4xl:flex-row @4xl:items-center @4xl:justify-between">
          <div className="flex min-w-0 items-center gap-5">
            <span className="font-display grid size-20 shrink-0 place-items-center rounded-full bg-bean-600 text-3xl font-extrabold text-white shadow-[var(--btn-glow)] sm:size-24">{initials(user.name)}</span>
            <div className="min-w-0">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                <span aria-hidden className="size-1.5 rounded-full bg-emerald-500" /> {T.active}
              </span>
              <h2 className="font-display mt-1.5 truncate text-2xl font-extrabold tracking-[-0.02em] text-fg sm:text-[2rem]">{user.name}</h2>
              <p className="mt-0.5 text-base text-fg-muted">
                {batchName} · {T.since(fmtDate(since))}
              </p>
            </div>
          </div>
          <dl className="grid grid-cols-3 gap-2.5 @4xl:w-[27rem] @4xl:shrink-0">
            {stats.map((st) => (
              <div key={st.label} className="rounded-2xl bg-white/80 px-3 py-3.5 text-center ring-1 ring-bean-100">
                <dd className="font-display text-2xl font-extrabold tracking-tight text-fg tabular-nums">{st.value}</dd>
                <dt className="mt-0.5 text-xs leading-tight text-fg-muted">{st.label}</dt>
              </div>
            ))}
          </dl>
        </div>
      </motion.section>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          <Section title={T.details} icon={UserRound}>
            <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {details.map(({ icon: Icon, label, value }) => (
                <div key={label} className="flex min-w-0 items-center gap-3 rounded-2xl bg-surface-2 p-3.5">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white text-bean-700 shadow-sm">
                    <Icon className="size-[18px]" />
                  </span>
                  <span className="min-w-0">
                    <dt className="text-xs text-fg-muted">{label}</dt>
                    <dd className="truncate text-base font-semibold text-fg" title={value}>{value}</dd>
                  </span>
                </div>
              ))}
            </dl>
            <p className="mt-3 flex items-start gap-2 text-sm leading-snug text-fg-muted">
              <Info className="mt-0.5 size-4 shrink-0" /> {T.changeHint}
            </p>
          </Section>

          <Section title={T.comfort} icon={Eye}>
            <div className="text-base font-semibold text-fg">{T.textSize}</div>
            <div className="mt-3">
              <TextSizePicker initial={textSize} />
            </div>
            <p className="mt-3 rounded-2xl bg-surface-2 px-4 py-3 text-base text-fg">{T.preview}</p>
            <div className="mt-5 divide-y divide-line border-t border-line">
              <div className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
                <span className="flex items-center gap-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-sky-100 text-sky-700"><Languages className="size-[18px]" /></span>
                  <span className="text-base font-semibold text-fg">{T.language}</span>
                </span>
                <LangToggle />
              </div>
              <div className="flex flex-col gap-3 pt-4 sm:flex-row sm:items-center sm:justify-between">
                <span className="flex items-center gap-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-amber-100 text-amber-700"><Palette className="size-[18px]" /></span>
                  <span className="min-w-0">
                    <span className="block text-base font-semibold text-fg">{t.shell.colourTitle}</span>
                    <span className="block text-sm text-fg-muted">{t.shell.colourHint}</span>
                  </span>
                </span>
                <StudentAccentPicker className="w-fit" />
              </div>
            </div>
          </Section>
        </div>

        <div className="space-y-6 lg:col-span-5">
          <Section title={T.certificate} icon={Award} action={<span className="rounded-full bg-surface-2 px-2.5 py-1 text-sm font-semibold text-fg-muted">{T.certCount(doneSteps, steps.length)}</span>}>
            <div className="flex items-center gap-4 rounded-2xl bg-[linear-gradient(120deg,#fff7e6,#ffffff)] p-4 ring-1 ring-amber-100">
              <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-amber-100 text-amber-700">
                <Award className="size-7" />
              </span>
              <p className="text-base leading-snug text-fg">{T.certSub}</p>
            </div>
            <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-valuenow={doneSteps} aria-valuemin={0} aria-valuemax={steps.length}>
              <motion.div initial={{ width: 0 }} animate={{ width: `${(doneSteps / Math.max(1, steps.length)) * 100}%` }} transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }} className="h-full rounded-full bg-emerald-600" />
            </div>
            <ol className="mt-4 space-y-2">
              {steps.map((st, i) => (
                <li key={i} className={cn("flex items-start gap-3 rounded-2xl p-3.5", st.done ? "bg-emerald-50" : "bg-surface-2")}>
                  <span className={cn("mt-0.5 grid size-7 shrink-0 place-items-center rounded-full", st.done ? "bg-emerald-600 text-white" : "border-2 border-line-strong bg-white text-fg-muted")}>
                    {st.done ? <Check className="size-4" strokeWidth={3} /> : <span className="text-xs font-bold">{i + 1}</span>}
                  </span>
                  <span className="min-w-0">
                    <span className={cn("block text-base", st.done ? "font-medium text-emerald-900" : "text-fg")}>{st.label}</span>
                    {st.hint && <span className="text-sm text-fg-muted">{st.hint}</span>}
                  </span>
                </li>
              ))}
            </ol>
            <Link href="/student/certificate" className={cn(btnSecondary, "mt-5 w-full")}>
              <Award className="size-5 text-bean-600" /> {T.seeCert} <ArrowRight className="size-4" />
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

          <Section title={T.account} icon={UserRound}>
            <div className="flex items-center gap-3 rounded-2xl bg-surface-2 p-3.5">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-bean-600 text-sm font-bold text-white">{initials(user.name)}</span>
              <span className="min-w-0">
                <span className="block text-xs text-fg-muted">{T.signedInAs}</span>
                <span className="block truncate text-base font-semibold text-fg" title={user.email ?? user.phone ?? ""}>{user.email ?? user.phone}</span>
              </span>
            </div>
            <form action={logout} className="mt-4">
              <button className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full border border-bean-200 bg-white text-base font-semibold text-bean-700 transition-colors hover:bg-bean-50">
                <LogOut className="size-5" /> {t.shell.logout}
              </button>
            </form>
          </Section>
        </div>
      </div>
    </div>
  );
}
