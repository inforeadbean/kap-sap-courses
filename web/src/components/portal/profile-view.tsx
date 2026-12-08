"use client";

import { motion } from "motion/react";
import { useState, useTransition } from "react";
import Link from "next/link";
import { ArrowRight, Award, Check, Info, Languages, LogOut, Mail, MapPin, Palette, Pencil, Phone, UserRound, Users } from "lucide-react";
import { toast } from "sonner";
import { LangToggle, TextSizePicker, useT, useFmt } from "@/components/i18n";
import { logout } from "@/lib/actions/auth";
import { saveReminderPrefs } from "@/lib/actions/student";
import type { TextSize } from "@/lib/i18n/dict";
import type { ReminderPrefs, User } from "@/lib/types";
import { FEATURES } from "@/lib/features";
import { cn } from "@/lib/utils";
import { Avatar } from "./avatar";
import { Bar, PageHeader, Section, ToggleRow, btnSecondary, labelCls, panel } from "./ui";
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
    { icon: MapPin, label: `${T.city}, ${T.state}`, value: [user.city, user.state].filter(Boolean).join(", ") || "—" },
    { icon: Users, label: T.batch, value: batchName },
  ];

  return (
    <div className="space-y-6">
      <PageHeader icon={UserRound} title={T.title} sub={T.sub} />

      {/* Who you are, and your progress at a glance */}
      <motion.section initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="rb-hero @container relative isolate overflow-hidden rounded-[26px] border border-white/35 p-5 text-white shadow-[0_14px_30px_-12px_rgb(var(--accent-rgb)/0.55)] sm:p-7">
        <span aria-hidden className="absolute -bottom-20 -left-14 -z-10 size-48 rounded-full border border-white/25 bg-white/10" />
        <span aria-hidden className="absolute -right-10 -top-12 -z-10 size-40 rounded-full border border-white/20 bg-white/10" />
        <div className="flex flex-col gap-6 @4xl:flex-row @4xl:items-center @4xl:justify-between">
          <div className="flex min-w-0 items-center gap-4">
            <Avatar name={user.name} src={user.avatar} className="size-[4.5rem] border-2 border-white/80 bg-white/20 backdrop-blur" textClassName="font-display text-2xl font-extrabold text-white" />
            <div className="min-w-0">
              <h2 className="font-display truncate text-[1.5rem] font-extrabold tracking-[-0.02em] text-white sm:text-[1.8rem]">{user.name}</h2>
              <p className="mt-0.5 text-[15px] text-white/85">
                {batchName} · {T.since(fmtDate(since))}
              </p>
              <span className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-white/20 px-2.5 py-1 text-sm font-semibold text-white">
                <span aria-hidden className="size-1.5 rounded-full bg-emerald-300" /> {T.active}
              </span>
            </div>
          </div>
          <dl className="grid grid-cols-3 gap-2.5 @4xl:w-[28rem] @4xl:shrink-0">
            {stats.map((st) => (
              <div key={st.label} className="flex flex-col-reverse rounded-2xl border border-white/40 bg-white/15 px-3 py-3 text-center backdrop-blur">
                <dt className="mt-0.5 text-xs leading-tight text-white/85">{st.label}</dt>
                <dd className="font-display text-[1.35rem] font-extrabold tracking-tight text-white tabular-nums">{st.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </motion.section>

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-7">
          <Section title={T.details}>
            <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {details.map(({ icon: Icon, label, value }) => (
                <div key={label} className="flex min-w-0 items-center gap-3 rounded-2xl border border-line bg-white/50 p-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-bean-600/10 text-bean-600"><Icon className="size-[18px]" strokeWidth={2} /></span>
                  <span className="min-w-0">
                    <dt className={labelCls}>{label}</dt>
                    <dd className="truncate text-[15px] font-medium text-fg" title={value}>{value}</dd>
                  </span>
                </div>
              ))}
            </dl>
            <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="flex items-start gap-2 text-sm leading-snug text-fg-muted">
                <Info className="mt-0.5 size-4 shrink-0" /> {T.changeHint}
              </p>
              <Link href="/complete-profile?edit=1" className={cn(btnSecondary, "min-h-11 shrink-0 px-4 text-[15px]")}>
                <Pencil className="size-4" /> {T.editDetails}
              </Link>
            </div>
          </Section>

          <Section title={T.comfort}>
            <div className="text-[15px] font-medium text-fg">{T.textSize}</div>
            <div className="mt-3">
              <TextSizePicker initial={textSize} />
            </div>
            <p className={cn(panel, "mt-3 px-4 py-3 text-base text-fg")}>{T.preview}</p>
            <div className="mt-5 divide-y divide-line border-t border-line">
              <div className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
                <span className="flex items-center gap-3">
                  <Languages className="size-[18px] shrink-0 text-fg-muted" strokeWidth={1.75} />
                  <span className="text-[15px] font-medium text-fg">{T.language}</span>
                </span>
                <LangToggle />
              </div>
              <div className="flex flex-col gap-3 pt-4 sm:flex-row sm:items-center sm:justify-between">
                <span className="flex items-center gap-3">
                  <Palette className="size-[18px] shrink-0 text-fg-muted" strokeWidth={1.75} />
                  <span className="min-w-0">
                    <span className="block text-[15px] font-medium text-fg">{t.shell.colourTitle}</span>
                    <span className="block text-sm text-fg-muted">{t.shell.colourHint}</span>
                  </span>
                </span>
                <StudentAccentPicker className="w-fit" />
              </div>
            </div>
          </Section>
        </div>

        <div className="space-y-5 lg:col-span-5">
          <Section title={T.certificate} action={<span className="text-sm font-medium text-fg-muted">{T.certCount(doneSteps, steps.length)}</span>}>
            <p className="text-[15px] leading-snug text-fg-muted">{T.certSub}</p>
            <Bar pct={(doneSteps / Math.max(1, steps.length)) * 100} tone="good" className="mt-4" />
            <ol className="mt-4 divide-y divide-line rounded-lg border border-line">
              {steps.map((st, i) => (
                <li key={i} className="flex items-start gap-3 p-3.5">
                  <span className={cn("mt-0.5 grid size-6 shrink-0 place-items-center rounded-full", st.done ? "bg-emerald-600 text-white" : "border border-line-strong text-fg-muted")}>
                    {st.done ? <Check className="size-3.5" strokeWidth={3} /> : <span className="text-xs font-medium">{i + 1}</span>}
                  </span>
                  <span className="min-w-0">
                    <span className={cn("block text-[15px]", st.done ? "text-fg-muted line-through decoration-line-strong" : "text-fg")}>{st.label}</span>
                    {st.hint && <span className="text-sm text-fg-muted">{st.hint}</span>}
                  </span>
                </li>
              ))}
            </ol>
            <Link href="/student/certificate" className={cn(btnSecondary, "mt-5 w-full")}>
              <Award className="size-[18px] text-fg-muted" strokeWidth={1.75} /> {T.seeCert} <ArrowRight className="size-4" />
            </Link>
          </Section>

          {FEATURES.live && (
            <Section title={T.reminders}>
              <p className="-mt-2 mb-2 text-base text-fg-muted">{T.remindersSub}</p>
              <div className="divide-y divide-line">
                <ToggleRow label={T.whatsapp} on={prefs.whatsapp} onChange={toggle("whatsapp")} />
                <ToggleRow label={T.emailMsgs} on={prefs.email} onChange={toggle("email")} />
                <ToggleRow label={T.dayBefore} on={prefs.dayBefore} onChange={toggle("dayBefore")} disabled={!prefs.whatsapp && !prefs.email} />
                <ToggleRow label={T.min15} on={prefs.min15} onChange={toggle("min15")} disabled={!prefs.whatsapp && !prefs.email} />
              </div>
            </Section>
          )}

          <Section title={T.account}>
            <div className="min-w-0">
              <span className={cn(labelCls, "block")}>{T.signedInAs}</span>
              <span className="block truncate text-[15px] font-medium text-fg" title={user.email ?? user.phone ?? ""}>{user.email ?? user.phone}</span>
            </div>
            <form action={logout} className="mt-4">
              <button className={cn(btnSecondary, "w-full text-bean-700")}>
                <LogOut className="size-[18px]" strokeWidth={1.75} /> {t.shell.logout}
              </button>
            </form>
          </Section>
        </div>
      </div>
    </div>
  );
}
