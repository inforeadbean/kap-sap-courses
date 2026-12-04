"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Award, Check, Copy, Download, GraduationCap, Printer } from "lucide-react";
import { toast } from "sonner";
import { useT } from "@/components/i18n";
import { dictionaries } from "@/lib/i18n/dict";
import type { CertificateEntry, CertificateStep } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Bar, EmptyState, PageHeader, ShowMore, StatusPill, btnPrimary, btnSecondary, card } from "./ui";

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
  const T = t.certificates;
  const c = entry.certificate!;
  const id = `cert-${c.code}`;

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

  const issued = new Date(c.issuedAt).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" });
  return (
    <article className={cn(card, "@container overflow-hidden")}>
      <div className="grid grid-cols-1 @3xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <div className="border-b border-line bg-surface-2 p-5 sm:p-8 @3xl:border-b-0 @3xl:border-r">
          <CertificateSheet id={id} name={c.studentName || fallbackName} course={c.courseTitle} batch={entry.course.batchName} issuedAt={c.issuedAt} code={c.code} />
        </div>
        <div className="flex flex-col p-6 sm:p-7">
          <StatusPill tone="good" icon={Check} className="w-fit">{T.earnedPill}</StatusPill>
          <h3 className="font-display mt-3 text-xl font-semibold leading-tight tracking-[-0.015em] text-fg">{c.courseTitle}</h3>
          <p className="mt-1 text-base text-fg-muted">{T.kicker}</p>
          <dl className="mt-6 divide-y divide-line border-y border-line">
            <div className="flex items-center justify-between gap-4 py-3">
              <dt className="text-[15px] text-fg-muted">{T.code}</dt>
              <dd className="font-mono text-[15px] font-medium text-fg">{c.code}</dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-3">
              <dt className="text-[15px] text-fg-muted">{T.issuedOn}</dt>
              <dd className="text-[15px] font-medium text-fg">{issued}</dd>
            </div>
          </dl>
          <div className="mt-6 grid grid-cols-1 gap-3 @lg:grid-cols-2 @3xl:mt-auto @3xl:grid-cols-1 @3xl:pt-6">
            {c.url ? (
              <button onClick={() => window.open(c.url!, "_blank", "noopener")} className={btnPrimary}>
                <Download className="size-[18px]" /> {T.download}
              </button>
            ) : (
              <button onClick={print} className={btnPrimary}>
                <Printer className="size-[18px]" /> {T.print}
              </button>
            )}
            <button onClick={() => (c.url ? copy(c.url, T.copied) : copy(c.code, T.codeCopied))} className={btnSecondary}>
              <Copy className="size-[18px]" /> {c.url ? T.copy : T.copyCode}
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}

/**
 * The certificate itself, always in English like the official one served by Laravel. Keeps A4 landscape
 * proportions; text scales with its width (container units).
 */
function CertificateSheet({ id, name, course, batch, issuedAt, code }: { id: string; name: string; course: string; batch: string | null; issuedAt: string; code: string }) {
  const T = dictionaries.en.certificates;
  const issued = new Date(issuedAt).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" });
  return (
    <div id={id} className="rb-cert rb-brand-red relative aspect-[297/210] w-full overflow-hidden rounded-lg bg-[#fdfbf8] text-ink-950 shadow-[0_18px_40px_-24px_rgb(0_0_0/0.35)] [container-type:inline-size]" aria-label={`${T.kicker}: ${name}, ${course}`}>
      <Image src="/brand/redbean-mark.png" alt="" aria-hidden width={240} height={240} className="pointer-events-none absolute -bottom-[8cqw] -right-[6cqw] w-[34cqw] rotate-[-24deg] opacity-[0.06]" />
      <Image src="/brand/redbean-mark.png" alt="" aria-hidden width={160} height={160} className="pointer-events-none absolute -left-[4cqw] -top-[5cqw] w-[20cqw] rotate-[30deg] opacity-[0.06]" />
      <div className="absolute inset-[2.2cqw] border-[0.35cqw] border-bean-600">
        <div className="absolute inset-[0.8cqw] border-[0.12cqw] border-[#b8862f]" />
      </div>
      <div className="absolute inset-[5cqw_7cqw] flex flex-col items-center text-center">
        <Image src="/brand/redbean-logo.png" alt="Red Bean Hospitality" width={240} height={240} className="h-auto w-[13cqw]" />
        <div className="mt-[1.4cqw] font-bold uppercase text-[#b8862f]" style={{ fontSize: "1.35cqw", letterSpacing: "0.5cqw" }}>
          Kitchen Auto Pilot
        </div>
        <div className="mt-[0.5cqw] font-serif font-bold" style={{ fontSize: "4.2cqw" }}>
          {T.kicker}
        </div>
        <div className="mt-[1.6cqw] text-ink-500" style={{ fontSize: "1.55cqw" }}>
          {T.certify}
        </div>
        <div className="mt-[0.5cqw] border-b-[0.12cqw] border-[#d9d2c5] px-[3cqw] pb-[0.8cqw] font-serif italic leading-tight text-bean-700" style={{ fontSize: "5cqw" }}>
          {name}
        </div>
        <div className="mt-[1.4cqw] text-ink-500" style={{ fontSize: "1.55cqw" }}>
          {T.completed}
        </div>
        <div className="mt-[0.4cqw] font-bold" style={{ fontSize: "2.3cqw" }}>
          {course}
        </div>
        <div className="text-ink-500" style={{ fontSize: "1.45cqw" }}>
          {batch ? `${batch} · ` : ""}
          {T.issued(issued)}
        </div>
        <div className="mt-auto grid w-full grid-cols-[1fr_auto_1fr] items-end gap-[3cqw]">
          <Signature name="Bobby Singh" role={T.md} />
          <div className="text-center font-mono text-ink-500" style={{ fontSize: "1.2cqw", letterSpacing: "0.1cqw" }}>
            <div className="mx-auto mb-[0.6cqw] grid size-[6cqw] place-items-center rounded-full border-[0.2cqw] border-[#b8862f] text-[#b8862f]">
              <Award className="size-[3.4cqw]" strokeWidth={1.5} />
            </div>
            {code}
          </div>
          <Signature name="Kitchen Auto Pilot" role="Academic team" />
        </div>
      </div>
    </div>
  );
}

function Signature({ name, role }: { name: string; role: string }) {
  return (
    <div className="text-center text-ink-500" style={{ fontSize: "1.25cqw" }}>
      <div className="mx-auto mb-[0.6cqw] w-[20cqw] border-t-[0.12cqw] border-ink-900 pt-[0.6cqw] font-serif italic text-ink-950" style={{ fontSize: "1.9cqw" }}>
        {name}
      </div>
      {role}
    </div>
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
