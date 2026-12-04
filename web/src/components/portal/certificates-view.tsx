"use client";

import Link from "next/link";
import { useRef, useState, useSyncExternalStore } from "react";
import { ArrowRight, Award, Check, Copy, Download, ExternalLink, GraduationCap, ImageIcon, Loader2, Printer, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { useFmt, useT } from "@/components/i18n";
import type { CertificateEntry, CertificateStep } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Bar, EmptyState, PageHeader, ShowMore, StatusPill, btnPrimary, btnSecondary, card } from "./ui";
import { CertificateSheet, downloadCertificate } from "./certificate-sheet";

export function CertificatesView({ entries, studentName }: { entries: CertificateEntry[]; studentName: string }) {
  const { t } = useT();
  const T = t.certificates;
  const earned = entries.filter((e) => e.status === "earned" && e.certificate);
  const pending = entries.filter((e) => e.status !== "earned");
  const [earnedShown, setEarnedShown] = useState(2);
  const [pendingShown, setPendingShown] = useState(6);

  return (
    <div className="space-y-6">
      <PageHeader icon={GraduationCap} title={T.title} sub={T.sub} />

      {entries.length === 0 && <EmptyState icon={Award} title={T.empty} />}

      {earned.length > 0 && (
        <section className="space-y-4">
          <h2 className="font-display text-[1.05rem] font-semibold text-fg">{T.earned}</h2>
          <div className="grid grid-cols-1 gap-5">
            {earned.slice(0, earnedShown).map((e) => (
              <EarnedCard key={e.course.slug} entry={e} fallbackName={studentName} />
            ))}
          </div>
          <ShowMore shown={earnedShown} total={earned.length} step={2} onChange={setEarnedShown} moreLabel={t.common.showMore} lessLabel={t.common.showLess} />
        </section>
      )}

      {pending.length > 0 && (
        <section className="space-y-4">
          <h2 className="font-display text-[1.05rem] font-semibold text-fg">{T.pending}</h2>
          {/* One row per course, so many unfinished courses stay easy to scan */}
          <ul className={cn(card, "divide-y divide-line overflow-hidden")}>
            {pending.slice(0, pendingShown).map((e) => (
              <PendingRow key={e.course.slug} entry={e} />
            ))}
          </ul>
          <ShowMore shown={pendingShown} total={pending.length} step={6} onChange={setPendingShown} moreLabel={t.common.showMore} lessLabel={t.common.showLess} />
        </section>
      )}
    </div>
  );
}

function EarnedCard({ entry, fallbackName }: { entry: CertificateEntry; fallbackName: string }) {
  const { t } = useT();
  const { fmtDate } = useFmt();
  const T = t.certificates;
  const c = entry.certificate!;
  const id = `cert-${c.code}`;
  const sheet = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState<"pdf" | "png" | null>(null);
  // Live: Laravel's public verify page. Mock: this site's /certificates/{code} (the same path on the live site).
  const origin = useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => "https://kitchenfoodconsultant.in",
  );
  const verifyUrl = c.url ?? `${origin}/certificates/${c.code}`;
  const name = c.studentName || fallbackName;
  const fileName = `Certificate-${c.courseTitle.replace(/[^a-z0-9]+/gi, "-")}-${c.code}`;

  const download = async (kind: "pdf" | "png") => {
    if (!sheet.current || busy) return;
    setBusy(kind);
    const tid = toast.loading(T.preparing);
    try {
      await downloadCertificate(sheet.current, fileName, kind);
      toast.success(T.saved, { id: tid });
    } catch {
      toast.error(T.failed, { id: tid });
    } finally {
      setBusy(null);
    }
  };

  /** Prints only this certificate (A4 landscape): see .rb-printing in globals.css. */
  const print = () => {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.add("rb-print-me");
    document.body.classList.add("rb-printing");
    const done = () => {
      el.classList.remove("rb-print-me");
      document.body.classList.remove("rb-printing");
      window.removeEventListener("afterprint", done);
    };
    window.addEventListener("afterprint", done);
    window.print();
  };

  const copy = async (text: string, ok: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(ok);
    } catch {
      window.prompt(T.copy, text);
    }
  };

  return (
    <article className={cn(card, "@container overflow-hidden")}>
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4 sm:px-6">
        <div className="min-w-0">
          <h3 className="font-display text-[1.05rem] font-semibold leading-snug text-fg">{c.courseTitle}</h3>
          <p className="text-sm text-fg-muted">{T.earnedOn(fmtDate(c.issuedAt))}</p>
        </div>
        <StatusPill tone="good" icon={Check}>
          {T.earnedPill}
        </StatusPill>
      </header>

      <div className="grid grid-cols-1 @4xl:grid-cols-[minmax(0,1fr)_19rem]">
        {/* The certificate, on a quiet grey stage */}
        <div className="bg-surface-2 p-4 sm:p-8 @4xl:border-r @4xl:border-line">
          <div className="mx-auto max-w-[58rem] shadow-[0_1px_2px_rgb(0_0_0/0.06),0_18px_40px_-20px_rgb(0_0_0/0.35)]">
            <CertificateSheet ref={sheet} id={id} name={name} course={c.courseTitle} batch={entry.course.batchName} issuedAt={c.issuedAt} code={c.code} verifyUrl={verifyUrl} />
          </div>
        </div>

        {/* What you can do with it */}
        <div className="flex flex-col gap-5 p-5 sm:p-6">
          <div className="grid grid-cols-1 gap-2.5 @lg:grid-cols-3 @4xl:grid-cols-1">
            <button onClick={() => download("pdf")} disabled={!!busy} className={cn(btnPrimary, "disabled:opacity-60")}>
              {busy === "pdf" ? <Loader2 className="size-[18px] animate-spin" /> : <Download className="size-[18px]" />} {T.downloadPdf}
            </button>
            <button onClick={() => download("png")} disabled={!!busy} className={cn(btnSecondary, "disabled:opacity-60")}>
              {busy === "png" ? <Loader2 className="size-[18px] animate-spin" /> : <ImageIcon className="size-[18px]" />} {T.downloadImg}
            </button>
            <button onClick={print} className={btnSecondary}>
              <Printer className="size-[18px]" /> {T.print}
            </button>
          </div>

          <dl className="divide-y divide-line rounded-lg border border-line text-[15px]">
            <div className="flex items-center justify-between gap-3 px-3.5 py-3">
              <dt className="text-fg-muted">{T.code}</dt>
              <dd className="whitespace-nowrap font-mono font-medium text-fg">{c.code}</dd>
            </div>
            <div className="flex items-center justify-between gap-3 px-3.5 py-3">
              <dt className="text-fg-muted">{T.issuedOn}</dt>
              <dd className="font-medium text-fg">{fmtDate(c.issuedAt)}</dd>
            </div>
          </dl>

          <div className="rounded-lg bg-surface-2 p-4">
            <p className="flex items-start gap-2 text-sm leading-snug text-fg-muted">
              <ShieldCheck className="mt-0.5 size-4 shrink-0 text-emerald-600" /> {T.verifyHint}
            </p>
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1">
              {c.url && (
                <a href={c.url} target="_blank" rel="noreferrer" className="inline-flex min-h-10 items-center gap-1.5 text-[15px] font-medium text-fg underline-offset-4 hover:underline">
                  <ExternalLink className="size-4" /> {T.verifyOnline}
                </a>
              )}
              <button onClick={() => (c.url ? copy(c.url, T.copied) : copy(c.code, T.codeCopied))} className="inline-flex min-h-10 items-center gap-1.5 text-[15px] font-medium text-fg underline-offset-4 hover:underline">
                <Copy className="size-4" /> {c.url ? T.copy : T.copyCode}
              </button>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}

/** An unfinished course: its steps in one line each, a progress bar and a way back to the course. */
function PendingRow({ entry }: { entry: CertificateEntry }) {
  const { t } = useT();
  const T = t.certificates;
  const total = entry.steps.length;
  // Lessons are the step that moves most; the bar follows them when there is a count, else the steps.
  const lessons = entry.steps.find((s) => s.key === "lessons" && s.total > 0);
  const pct = lessons ? (lessons.current / lessons.total) * 100 : (entry.stepsDone / Math.max(1, total)) * 100;
  return (
    <li className="flex flex-col gap-4 p-5 md:flex-row md:items-center md:gap-6">
      <div className="min-w-0 flex-1">
        <div className="text-base font-semibold leading-snug text-fg">{entry.course.title}</div>
        <ul className="mt-1.5 space-y-1">
          {entry.steps.map((s) => (
            <StepLine key={s.key} step={s} />
          ))}
        </ul>
      </div>
      <div className="flex items-center gap-4 md:w-[22rem] md:shrink-0">
        <div className="min-w-0 flex-1">
          <Bar pct={pct} tone="good" />
          <div className="mt-1.5 text-sm text-fg-muted tabular-nums">{lessons ? `${Math.round(pct)}%` : T.stepsDone(entry.stepsDone, total)}</div>
        </div>
        <Link href={`/student/learn?course=${entry.course.slug}`} className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg border border-line px-3.5 text-sm font-semibold text-fg transition-colors hover:bg-surface-2">
          {t.learn.resume} <ArrowRight className="size-4" />
        </Link>
      </div>
    </li>
  );
}

function StepLine({ step: s }: { step: CertificateStep }) {
  const { t } = useT();
  const T = t.certificates;
  const count = s.key === "final" ? null : s.unit === "%" ? T.now(s.current) : s.total > 0 ? T.of(s.current, s.total) : null;
  const hint = !s.done && s.key === "final" ? T.finalHint : null;
  return (
    <li className="flex items-start gap-2 text-sm">
      <span className={cn("mt-0.5 grid size-4 shrink-0 place-items-center rounded-full", s.done ? "bg-emerald-600 text-white" : "border border-line-strong")}>
        {s.done && <Check className="size-2.5" strokeWidth={3.5} />}
      </span>
      <span className={cn(s.done ? "text-fg-muted line-through decoration-line-strong" : "text-fg")}>
        {T.steps[s.key] ?? s.label}
        {(count || hint) && <span className="text-fg-muted">{" · "}{[count, hint].filter(Boolean).join(" · ")}</span>}
      </span>
    </li>
  );
}
