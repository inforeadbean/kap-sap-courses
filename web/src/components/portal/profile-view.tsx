"use client";

import { motion } from "motion/react";
import { useCallback, useState, useTransition, type ReactNode } from "react";
import Link from "next/link";
import { Award, BookOpen, Camera, ChevronRight, FileText, HelpCircle, Languages, LogOut, Mail, MapPin, MessageCircle, Palette, PlayCircle, ShieldCheck, Trash2, Trophy, Type, UserRound, Users, Pencil } from "lucide-react";
import { toast } from "sonner";
import { LangToggle, TextSizePicker, useT, useFmt } from "@/components/i18n";
import { Modal } from "@/components/admin/crud";
import { SocialLinks } from "@/components/marketing/social-links";
import { deleteAccount, logout } from "@/lib/actions/auth";
import { saveReminderPrefs } from "@/lib/actions/student";
import type { TextSize } from "@/lib/i18n/dict";
import type { ReminderPrefs, User } from "@/lib/types";
import { FEATURES } from "@/lib/features";
import { cn } from "@/lib/utils";
import { Avatar } from "./avatar";
import { Bar, PageHeader, ToggleRow } from "./ui";
import { StudentAccentPicker } from "@/components/theme/student-accent-picker";

type Cert = { attendancePct: number; lessonsDone: number; lessonsTotal: number; homeworkSent: number; homeworkTotal: number };

/**
 * My profile, rebuilt Dec 8 to match the app (user: "professional, easy to use"). Left: who you are (cover strip,
 * photo with a camera button, name, batch and place, Active + Edit, three numbers) and four big shortcuts.
 * Right: the certificate as one progress card, then grouped lists like a phone's Settings: My details,
 * Reading comfort (text size, language, colour), reminders when live classes are on, Help and more, and Log out.
 */
export function ProfileView({ user, batchName, since, textSize, prefs: initialPrefs, cert }: { user: User; batchName: string | null; since: string; textSize: TextSize; prefs: ReminderPrefs; cert: Cert }) {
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
  const steps: { done: boolean; label: string }[] = [
    ...(FEATURES.attendance ? [{ done: cert.attendancePct >= 75, label: T.certAttendance(cert.attendancePct) }] : []),
    { done: cert.lessonsTotal > 0 && cert.lessonsDone >= cert.lessonsTotal, label: T.certLessons(cert.lessonsDone, cert.lessonsTotal) },
    ...(FEATURES.homework
      ? [
          { done: cert.homeworkTotal > 0 && cert.homeworkSent >= cert.homeworkTotal, label: T.certHomework(cert.homeworkSent, cert.homeworkTotal) },
          { done: false, label: T.certFinal },
        ]
      : []),
  ];
  const doneSteps = steps.filter((s) => s.done).length;
  const allDone = doneSteps === steps.length;
  const nextStep = steps.find((s) => !s.done);
  const pct = cert.lessonsTotal ? Math.round((cert.lessonsDone / cert.lessonsTotal) * 100) : 0;
  const place = [user.city, user.state].filter(Boolean).join(", ");

  const shortcuts = [
    { href: "/student/certificate", icon: Award, label: t.nav.certificate },
    { href: "/student/doubts", icon: MessageCircle, label: t.nav.doubts },
    { href: "/student/learn", icon: PlayCircle, label: t.nav.learn },
    { href: "/student/courses", icon: BookOpen, label: t.nav.courses },
  ];

  return (
    <div className="space-y-6">
      <PageHeader icon={UserRound} title={T.title} sub={T.sub} />

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
        {/* Left: who you are + shortcuts */}
        <div className="space-y-5 lg:sticky lg:top-24 lg:col-span-5 xl:col-span-4">
          <motion.section initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45 }} className="overflow-hidden rounded-2xl border border-line bg-surface text-center">
            <div className="rb-hero relative isolate h-24 overflow-hidden">
              <span aria-hidden className="absolute -right-8 -top-16 -z-10 size-40 rounded-full border border-white/25 bg-white/10" />
              <span aria-hidden className="absolute -bottom-12 left-6 -z-10 size-24 rounded-full border border-white/25 bg-white/10" />
            </div>
            <Link href="/complete-profile?edit=1" aria-label={user.avatar ? t.setup.change : t.setup.choose} className="group relative mx-auto -mt-12 block size-[6.25rem] rounded-full bg-white p-1 shadow-[0_10px_24px_-10px_rgb(90_30_20/0.35)]">
              <Avatar name={user.name} src={user.avatar} className="size-full" />
              <span className="absolute bottom-0.5 right-0.5 grid size-8 place-items-center rounded-full border-2 border-white bg-bean-600 text-white transition-transform group-hover:scale-110">
                <Camera className="size-4" />
              </span>
            </Link>
            <h2 className="font-display mt-3 px-5 text-[1.45rem] font-extrabold leading-tight tracking-[-0.02em] text-fg">{user.name}</h2>
            <p className="mt-1 px-5 text-[15px] text-fg-muted">{[batchName, place].filter(Boolean).join(" · ")}</p>
            <p className="px-5 text-sm text-fg-muted">{T.since(fmtDate(since))}</p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2 px-5">
              <span className="inline-flex h-9 items-center gap-1.5 rounded-full bg-emerald-50 px-3 text-sm font-semibold text-emerald-700">
                <span aria-hidden className="size-1.5 rounded-full bg-emerald-500" /> {T.active}
              </span>
              <Link href="/complete-profile?edit=1" className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line-strong bg-surface px-3.5 text-sm font-semibold text-fg transition-colors hover:bg-surface-2">
                <Pencil className="size-3.5" /> {T.editDetails}
              </Link>
            </div>
            <dl className="mt-5 grid grid-cols-3 border-t border-line">
              {[
                { value: `${pct}%`, label: t.home.progress },
                { value: `${cert.lessonsDone}/${cert.lessonsTotal}`, label: t.home.lessons },
                { value: `${doneSteps}/${steps.length}`, label: T.certSteps },
              ].map((s, i) => (
                <div key={s.label} className={cn("flex flex-col-reverse px-2 py-4", i > 0 && "border-l border-line")}>
                  <dt className="mt-0.5 text-xs leading-tight text-fg-muted">{s.label}</dt>
                  <dd className="font-display text-xl font-extrabold tabular-nums text-fg">{s.value}</dd>
                </div>
              ))}
            </dl>
          </motion.section>

          <nav aria-label={T.shortcuts} className="grid grid-cols-4 gap-3 lg:grid-cols-2 xl:grid-cols-4">
            {shortcuts.map(({ href, icon: Icon, label }) => (
              <Link key={href} href={href} className="group flex min-h-24 flex-col items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-2 py-3 text-center transition-colors hover:bg-surface-2">
                <span className="grid size-11 place-items-center rounded-full bg-bean-600/10 text-bean-600 transition-transform group-hover:scale-105">
                  <Icon className="size-5" />
                </span>
                <span className="text-[13px] font-semibold leading-tight text-fg">{label}</span>
              </Link>
            ))}
          </nav>
        </div>

        {/* Right: certificate + grouped lists */}
        <div className="space-y-6 lg:col-span-7 xl:col-span-8">
          <Link href="/student/certificate" className="flex items-center gap-4 rounded-2xl border border-line bg-surface p-5 transition-colors hover:bg-surface-2">
            <span className={cn("grid size-13 shrink-0 place-items-center rounded-2xl", allDone ? "bg-emerald-50 text-emerald-700" : "bg-bean-600/10 text-bean-600")}>
              {allDone ? <Trophy className="size-6" /> : <Award className="size-6" />}
            </span>
            <span className="min-w-0 flex-1 space-y-1.5">
              <span className="flex items-baseline justify-between gap-3">
                <span className="font-display text-[17px] font-extrabold text-fg">{T.certificate}</span>
                <span className={cn("text-sm font-semibold", allDone ? "text-emerald-700" : "text-fg-muted")}>{T.certCount(doneSteps, steps.length)}</span>
              </span>
              <Bar pct={(doneSteps / Math.max(1, steps.length)) * 100} tone="good" />
              <span className="block text-sm text-fg-muted">{nextStep ? nextStep.label : T.seeCert}</span>
            </span>
            <ChevronRight className="size-5 shrink-0 text-fg-muted" />
          </Link>

          <Group title={T.details} note={T.changeHint}>
            <Row icon={UserRound} label={T.name} value={user.name} />
            <Row icon={MessageCircle} label={T.phone} value={user.phone} verified={user.phoneVerified} />
            <Row icon={Mail} label={T.email} value={user.email} verified={user.emailVerified} />
            <Row icon={MapPin} label={`${T.city}, ${T.state}`} value={place} />
            {batchName && <Row icon={Users} label={T.batch} value={batchName} />}
            <LinkRow href="/complete-profile?edit=1" icon={Pencil} label={T.editDetails} accent />
          </Group>

          <Group title={T.comfort}>
            <div className="flex flex-col gap-3 px-4 py-4 sm:px-5">
              <span className="flex items-center gap-3">
                <RowIcon icon={Type} />
                <span className="text-[15px] font-semibold text-fg">{T.textSize}</span>
              </span>
              <TextSizePicker initial={textSize} />
            </div>
            <div className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
              <span className="flex items-center gap-3">
                <RowIcon icon={Languages} />
                <span className="text-[15px] font-semibold text-fg">{T.language}</span>
              </span>
              <LangToggle />
            </div>
            <div className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
              <span className="flex items-center gap-3">
                <RowIcon icon={Palette} />
                <span className="min-w-0">
                  <span className="block text-[15px] font-semibold text-fg">{t.shell.colourTitle}</span>
                  <span className="block text-sm text-fg-muted">{t.shell.colourHint}</span>
                </span>
              </span>
              <StudentAccentPicker className="w-fit" />
            </div>
          </Group>

          {FEATURES.live && (
            <Group title={T.reminders} note={T.remindersSub}>
              <div className="divide-y divide-line px-4 sm:px-5">
                <ToggleRow label={T.whatsapp} on={prefs.whatsapp} onChange={toggle("whatsapp")} />
                <ToggleRow label={T.emailMsgs} on={prefs.email} onChange={toggle("email")} />
                <ToggleRow label={T.dayBefore} on={prefs.dayBefore} onChange={toggle("dayBefore")} disabled={!prefs.whatsapp && !prefs.email} />
                <ToggleRow label={T.min15} on={prefs.min15} onChange={toggle("min15")} disabled={!prefs.whatsapp && !prefs.email} />
              </div>
            </Group>
          )}

          <Group title={T.helpMore}>
            <LinkRow href="/student/doubts" icon={HelpCircle} label={t.nav.doubts} detail={t.shell.helpBodyAsk} />
            <div className="flex items-start gap-3 px-4 py-4 sm:px-5">
              <RowIcon icon={Users} />
              <div className="min-w-0 flex-1 space-y-3">
                <span className="block pt-2 text-[15px] font-semibold text-fg">{T.followUs}</span>
                <SocialLinks />
              </div>
            </div>
            <LinkRow href="/privacy" icon={ShieldCheck} label={T.privacy} />
            <LinkRow href="/terms" icon={FileText} label={T.terms} />
          </Group>

          <form action={logout}>
            <button className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl border border-line bg-surface text-base font-semibold text-bean-700 transition-colors hover:bg-bean-50">
              <LogOut className="size-5" /> {t.shell.logout}
            </button>
          </form>
          <p className="-mt-3 text-center text-sm text-fg-muted">
            {T.signedInAs} {user.email ?? user.phone}
          </p>
          {user.role === "student" && <DeleteAccount />}
        </div>
      </div>
    </div>
  );
}

/**
 * "Delete my account" (Play Store / App Store rule). A quiet link under Log out opens a dialog that says what
 * goes and what stays; the red button only works once "I understand" is ticked.
 */
function DeleteAccount() {
  const { t } = useT();
  const T = t.profile;
  const [open, setOpen] = useState(false);
  const [sure, setSure] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const close = useCallback(() => {
    if (pending) return;
    setOpen(false);
    setSure(false);
    setError(null);
  }, [pending]);
  const remove = () =>
    start(async () => {
      setError(null);
      const res = await deleteAccount();
      if (res && !res.ok) setError(T[res.error]);
    });

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mx-auto flex min-h-12 items-center gap-2 rounded-xl px-4 text-[15px] font-semibold text-fg-muted transition-colors hover:bg-bean-50 hover:text-bean-700"
      >
        <Trash2 className="size-[18px]" /> {T.deleteAccount}
      </button>
      <Modal
        open={open}
        onClose={close}
        title={T.deleteTitle}
        footer={
          <>
            <button type="button" onClick={close} disabled={pending} className="min-h-12 rounded-lg border border-line px-5 text-base font-semibold text-fg hover:bg-surface-2">
              {t.common.cancel}
            </button>
            <button
              type="button"
              onClick={remove}
              disabled={!sure || pending}
              className="min-h-12 rounded-lg bg-bean-700 px-5 text-base font-semibold text-white transition-opacity hover:bg-bean-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {pending ? T.deleting : T.deleteBtn}
            </button>
          </>
        }
      >
        <p className="text-base leading-relaxed text-fg-muted">{T.deleteBody}</p>
        <label className="mt-5 flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-line px-4 py-3">
          <input type="checkbox" checked={sure} onChange={(e) => setSure(e.target.checked)} className="size-5 shrink-0 accent-bean-600" />
          <span className="text-[15px] font-medium text-fg">{T.deleteConfirm}</span>
        </label>
        {error && (
          <p role="alert" className="mt-3 text-[15px] font-medium text-bean-700">
            {error}
          </p>
        )}
      </Modal>
    </>
  );
}

/** A grouped list with a small title above it (like a phone's Settings app), rows split by thin lines. */
function Group({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h3 className="ml-1 text-xs font-bold uppercase tracking-[0.08em] text-fg-muted">{title}</h3>
      <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">{children}</div>
      {note && <p className="ml-1 text-sm leading-snug text-fg-muted">{note}</p>}
    </section>
  );
}

function RowIcon({ icon: Icon }: { icon: typeof Mail }) {
  return (
    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-bean-600/10 text-bean-600">
      <Icon className="size-[18px]" />
    </span>
  );
}

function Row({ icon, label, value, verified }: { icon: typeof Mail; label: string; value?: string | null; verified?: boolean }) {
  return (
    <div className="flex min-h-16 items-center gap-3 px-4 py-2.5 sm:px-5">
      <RowIcon icon={icon} />
      <span className="min-w-0 flex-1">
        <span className="block text-[13px] text-fg-muted">{label}</span>
        <span className={cn("block truncate text-[15px] font-semibold", value ? "text-fg" : "text-fg-muted")} title={value ?? undefined}>
          {value || "—"}
        </span>
      </span>
      {verified && <ShieldCheck aria-label="Verified" className="size-5 shrink-0 text-emerald-600" />}
    </div>
  );
}

function LinkRow({ href, icon, label, detail, accent }: { href: string; icon: typeof Mail; label: string; detail?: string; accent?: boolean }) {
  return (
    <Link href={href} className="flex min-h-16 items-center gap-3 px-4 py-2.5 transition-colors hover:bg-surface-2 sm:px-5">
      <RowIcon icon={icon} />
      <span className="min-w-0 flex-1">
        <span className={cn("block text-[15px] font-semibold", accent ? "text-bean-600" : "text-fg")}>{label}</span>
        {detail && <span className="block text-sm text-fg-muted">{detail}</span>}
      </span>
      <ChevronRight className="size-5 shrink-0 text-fg-muted" />
    </Link>
  );
}
