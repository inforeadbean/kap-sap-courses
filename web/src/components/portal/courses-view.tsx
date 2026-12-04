"use client";

import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useState, useTransition } from "react";
import { ArrowLeft, ArrowRight, Award, BookOpen, Check, Layers, Loader2, MessageCircleQuestion, Play, PlayCircle, Users } from "lucide-react";
import { toast } from "sonner";
import { useT } from "@/components/i18n";
import { buyCourse } from "@/lib/actions/student";
import { DEFAULT_COVER } from "@/lib/course-covers";
import type { CatalogCourse, CatalogDetails } from "@/lib/types";
import { cn, formatINR, secondsLabel } from "@/lib/utils";
import { Bar, PageHeader, Segmented, SearchBox, ShowMore, btnPrimary, btnSecondary, card, matches, panel } from "./ui";

const EASE = [0.16, 1, 0.3, 1] as const;
const clock = (sec: number) => (sec >= 3600 ? secondsLabel(sec) : `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, "0")}`);
const learnHref = (c: Pick<CatalogCourse, "slug">) => `/student/learn?course=${c.slug}`;

export type CourseProgress = { done: number; total: number; started: boolean; coach: string | null };
type Pane = "all" | "mine" | "shop";
type State = "progress" | "new" | "finished" | "shop";

/**
 * The Courses tab ("B · Simple list", picked Dec 4): one row per course, easy to read. The program first,
 * then the self-paced courses. Each row: photo, name, one line about it, facts, and on the right the
 * progress with one button (or the price and View details when it is not bought).
 */
export function CoursesView({ courses, progress = {} }: { courses: CatalogCourse[]; progress?: Record<string, CourseProgress> }) {
  const { t } = useT();
  const T = t.courses;
  const [pane, setPane] = useState<Pane>("all");
  const [q, setQ] = useState("");
  const STEP = 8;
  const [limit, setLimit] = useState(STEP);
  const inPane = (c: CatalogCourse) => pane === "all" || (pane === "mine" ? c.owned : !c.owned);
  const shown = courses.filter((c) => inPane(c) && matches(q, c.title, c.tagline));
  const counts = { all: courses.length, mine: courses.filter((c) => c.owned).length, shop: courses.filter((c) => !c.owned).length };
  const reset = () => setLimit(STEP);
  // The program group is short (one), so the limit applies to the self-paced list.
  const programs = shown.filter((c) => c.kind === "program");
  // Self-paced order: carrying on, not started, finished, then the ones to buy.
  const rank = (c: CatalogCourse) => {
    const p = progress[c.slug];
    if (!c.owned) return 3;
    if (p && p.total > 0 && p.done >= p.total) return 2;
    return p && (p.done > 0 || p.started) ? 0 : 1;
  };
  const shorts = shown.filter((c) => c.kind !== "program").sort((a, b) => rank(a) - rank(b));

  return (
    <div className="space-y-6">
      <PageHeader
        icon={BookOpen}
        title={T.title}
        sub={T.sub}
        actions={
          <Segmented
            id="courses-pane"
            value={pane}
            onChange={(p) => {
              setPane(p);
              reset();
            }}
            items={[
              { key: "all", label: T.allTab, count: counts.all },
              { key: "mine", label: T.mine, count: counts.mine },
              ...(counts.shop > 0 ? [{ key: "shop" as const, label: T.notBoughtTab, count: counts.shop }] : []),
            ]}
          />
        }
      />
      {courses.length > 4 && (
        <SearchBox
          value={q}
          onChange={(v) => {
            setQ(v);
            reset();
          }}
          placeholder={T.searchPh}
          className="max-w-md"
        />
      )}

      {programs.length > 0 && <Group title={T.groupProgram} items={programs} progress={progress} />}
      {shorts.length > 0 && <Group title={T.groupShort} items={shorts.slice(0, limit)} count={shorts.length} progress={progress} />}
      <ShowMore shown={limit} total={shorts.length} step={STEP} onChange={setLimit} moreLabel={t.common.showMore} lessLabel={t.common.showLess} />
      {shown.length === 0 && <p className="rounded-xl border border-dashed border-line-strong p-10 text-center text-base text-fg-muted">{q ? t.common.noMatch : T.noMine}</p>}
    </div>
  );
}

function Group({ title, items, count, progress }: { title: string; items: CatalogCourse[]; count?: number; progress: Record<string, CourseProgress> }) {
  return (
    <section>
      <h2 className="font-display flex items-baseline gap-2 text-[1.05rem] font-semibold text-fg">
        {title} <span className="text-sm font-normal text-fg-muted tabular-nums">{count ?? items.length}</span>
      </h2>
      <ul className={cn(card, "mt-3 divide-y divide-line overflow-hidden")}>
        {items.map((c, i) => (
          <motion.li key={c.slug} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 6) * 0.04, duration: 0.4, ease: EASE }}>
            <CourseRow c={c} p={progress[c.slug]} />
          </motion.li>
        ))}
      </ul>
    </section>
  );
}

/** One course as a row: photo · name and facts · progress (or price) and one button. */
function CourseRow({ c, p }: { c: CatalogCourse; p?: CourseProgress }) {
  const { t, lang } = useT();
  const T = t.courses;
  const detail = `/student/courses/${c.slug}`;
  const pct = p && p.total ? Math.round((p.done / p.total) * 100) : 0;
  const state: State = !c.owned ? "shop" : p && p.total > 0 && p.done >= p.total ? "finished" : p && (p.done > 0 || p.started) ? "progress" : "new";
  const kind = c.kind === "program" ? `${T.program}${c.durationWeeks ? ` · ${T.weeks(c.durationWeeks)}` : ""}` : T.selfPaced;
  const href = state === "shop" ? detail : learnHref(c);
  const facts = [kind, p?.coach, `${T.videos(c.lessons, clock(c.durationSec))}`].filter(Boolean) as string[];

  return (
    <div className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-x-4 gap-y-4 p-4 sm:grid-cols-[10rem_minmax(0,1fr)] sm:p-5 lg:grid-cols-[12rem_minmax(0,1fr)_15rem] lg:items-center lg:gap-x-6">
      <Link href={href} className="relative block aspect-[16/9] overflow-hidden rounded-lg bg-surface-2" aria-label={c.title} tabIndex={-1}>
        <Image src={c.coverUrl || DEFAULT_COVER} alt="" fill sizes="(min-width: 1024px) 192px, 160px" className="object-cover transition-transform duration-500 hover:scale-[1.03]" />
      </Link>

      <div className="min-w-0">
        <Link href={href} className="font-display text-[1.05rem] font-semibold leading-snug text-fg hover:underline sm:text-lg">
          {c.title}
        </Link>
        {c.tagline && <p className={cn("mt-1 hidden text-[15px] leading-snug text-fg-muted sm:line-clamp-1", lang === "hi" && "leading-[1.6]")}>{c.tagline}</p>}
        <ul className="mt-1.5 flex flex-wrap gap-x-3.5 gap-y-0.5 text-sm text-fg-muted">
          {facts.map((f) => (
            <li key={f}>{f}</li>
          ))}
        </ul>
        {state === "shop" && c.nextBatch && <p className="mt-1.5 text-sm font-medium text-fg">{T.nextBatch(c.nextBatch.name.split(" · ")[0]!, c.nextBatch.seatsLeft)}</p>}
      </div>

      {/* Right side: what to do next. Under the row on phones and tablets. */}
      <div className="col-span-2 flex flex-col gap-2.5 lg:col-span-1">
        {state === "shop" ? (
          <>
            <span className="font-display text-lg font-semibold text-fg">
              {c.price ? formatINR(c.price) : T.onRequest}
              {c.price ? <span className="ml-1 text-sm font-normal text-fg-muted">+ GST</span> : null}
            </span>
            <Link href={detail} className={btnSecondary}>
              {T.viewDetails} <ArrowRight className="size-4" />
            </Link>
          </>
        ) : (
          <>
            <div>
              <div className="mb-1.5 flex items-center justify-between text-sm">
                <span className={cn("font-medium", state === "finished" ? "text-emerald-700" : state === "new" ? "text-fg-muted" : "text-fg")}>
                  {state === "finished" ? t.learn.filterFinished : state === "new" ? t.learn.filterNotStarted : T.pctDone(pct)}
                </span>
                {p && p.total > 0 && <span className="text-fg-muted tabular-nums">{p.done}/{p.total}</span>}
              </div>
              <Bar pct={pct} tone={state === "finished" ? "good" : "brand"} />
            </div>
            <Link href={href} className={state === "finished" ? btnSecondary : btnPrimary}>
              {state === "finished" ? (
                T.again
              ) : (
                <>
                  <Play className="size-4 fill-current" /> {state === "new" ? T.startShort : t.learn.resume}
                </>
              )}
            </Link>
          </>
        )}
      </div>
    </div>
  );
}

/** A course's sales page: what you learn, what is inside, the price and Buy now (or Open if it is yours). */
export function CourseDetailsView({ c }: { c: CatalogDetails }) {
  const { t } = useT();
  const T = t.courses;
  const [ask, setAsk] = useState(false);
  const [pending, start] = useTransition();
  const buy = () =>
    start(async () => {
      const res = await buyCourse(c.slug);
      setAsk(false);
      if (res.ok) toast.success(T.requested, { description: res.data.message });
      else toast.error(res.error);
    });
  const blocks: { title: string; items: string[] }[] = [
    { title: T.learnTitle, items: c.learn },
    { title: T.includesTitle, items: c.includes },
    { title: T.audienceTitle, items: c.audience },
  ].filter((b) => b.items.length > 0);

  return (
    <div className="space-y-6">
      <Link href="/student/courses" className="inline-flex min-h-11 items-center gap-2 text-base font-medium text-fg-muted hover:text-fg">
        <ArrowLeft className="size-5" /> {T.back}
      </Link>

      <section className={cn(card, "grid overflow-hidden text-fg lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]")}>
        <div className="order-2 flex flex-col justify-center p-6 sm:p-8 lg:order-1">
          <span className="w-fit rounded-md bg-surface-2 px-2 py-0.5 text-xs font-medium text-fg-muted">{c.kind === "program" ? T.program : T.selfPaced}</span>
          <h1 className="font-display mt-3 text-[1.75rem] font-semibold leading-tight tracking-[-0.02em] sm:text-[2.1rem]">{c.title}</h1>
          {c.tagline && <p className="mt-2 max-w-xl text-base leading-relaxed text-fg-muted">{c.tagline}</p>}
          <div className="mt-5 flex items-center gap-3">
            <span className="grid size-9 place-items-center rounded-full bg-ink-900 text-xs font-semibold text-white">{(c.coach?.name ?? "Bobby Singh").split(" ").map((w) => w[0]).join("").slice(0, 2)}</span>
            <span className="text-sm leading-tight">
              <span className="block font-medium">{c.coach?.name ?? "Bobby Singh"}</span>
              <span className="block text-fg-muted">{c.coach?.title ?? "MD, Red Bean Hospitality"}</span>
            </span>
          </div>
          <ul className="mt-5 flex flex-wrap gap-x-5 gap-y-2 border-t border-line pt-4 text-sm text-fg-muted">
            {c.level && <li>{c.level}</li>}
            <li className="flex items-center gap-1.5"><PlayCircle className="size-4" /> {T.videos(c.lessons, clock(c.durationSec))}</li>
            {c.modulesCount > 0 && <li className="flex items-center gap-1.5"><Layers className="size-4" /> {T.parts(c.modulesCount)}</li>}
            <li className="flex items-center gap-1.5"><Users className="size-4" /> {T.learning(c.learners)}</li>
          </ul>
        </div>
        <div className="relative order-1 aspect-[16/9] lg:order-2 lg:aspect-auto lg:min-h-[20rem]">
          <Image src={c.coverUrl || DEFAULT_COVER} alt="" fill priority sizes="(min-width: 1024px) 560px, 100vw" className="object-cover" />
          
        </div>
      </section>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-5 lg:order-1">
          {c.description && <p className={cn(card, "p-6 text-base leading-relaxed text-fg")}>{c.description}</p>}
          {blocks.map((b) => (
            <section key={b.title} className={cn(card, "p-6")}>
              <h2 className="font-display text-[1.05rem] font-semibold tracking-[-0.01em] text-fg">{b.title}</h2>
              <ul className="mt-4 grid grid-cols-1 gap-x-6 gap-y-3 md:grid-cols-2">
                {b.items.map((x) => (
                  <li key={x} className="flex items-start gap-3 text-base text-fg">
                    <Check className="mt-1 size-4 shrink-0 text-fg-muted" strokeWidth={2.5} /> {x}
                  </li>
                ))}
              </ul>
            </section>
          ))}
          <section className={cn(card, "p-6")}>
            <h2 className="font-display text-[1.05rem] font-semibold tracking-[-0.01em] text-fg">{T.partsTitle}</h2>
            <ol className="mt-4 divide-y divide-line">
              {c.modules.map((m, i) => (
                <li key={m.title} className="flex items-center gap-4 py-3.5">
                  <span className="grid size-8 shrink-0 place-items-center rounded-full border border-line-strong text-sm font-medium text-fg-muted">{i + 1}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-base font-medium text-fg">{m.title}</span>
                    <span className="text-sm text-fg-muted">{T.partMeta(m.lessons, m.weeks)}</span>
                  </span>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <aside className="min-w-0 lg:sticky lg:top-24 lg:order-2 lg:h-fit">
          <div className={cn(card, "overflow-hidden")}>
            <div className="p-6">
              {c.owned ? (
                <>
                  <p className="inline-flex items-center gap-1.5 text-[15px] font-medium text-emerald-700"><Check className="size-4" strokeWidth={2.5} /> {T.enrolled}</p>
                  <Link href={learnHref(c)} className={cn(btnPrimary, "mt-4 w-full")}>
                    <PlayCircle className="size-5" /> {T.openCourse}
                  </Link>
                </>
              ) : (
                <>
                  <div className="font-display text-3xl font-semibold tracking-[-0.02em] text-fg">{c.price ? formatINR(c.price) : T.onRequest}</div>
                  {c.price ? <p className="mt-1 text-sm text-fg-muted">{T.priceGst(formatINR(c.price))}</p> : null}
                  {c.nextBatch && <p className={cn(panel, "mt-4 px-3 py-2 text-sm font-medium text-fg")}>{T.nextBatch(c.nextBatch.name.split(" · ")[0]!, c.nextBatch.seatsLeft)}</p>}
                  <button onClick={() => setAsk(true)} className={cn(btnPrimary, "mt-5 w-full")}>
                    {T.buyNow}
                  </button>
                </>
              )}
              <ul className="mt-5 space-y-2.5 border-t border-line pt-5 text-[15px] text-fg">
                {[
                  [PlayCircle, T.videos(c.lessons, clock(c.durationSec))],
                  [Layers, t.learn.incParts(c.modulesCount)],
                  [MessageCircleQuestion, t.learn.incAsk],
                  [Award, t.learn.incCert],
                ].map(([Icon, text], i) => {
                  const I = Icon as typeof Award;
                  return (
                    <li key={i} className="flex items-start gap-3">
                      <I className="mt-0.5 size-[18px] shrink-0 text-fg-muted" strokeWidth={1.75} />
                      <span>{text as string}</span>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        </aside>
      </div>

      <AnimatePresence>
        {ask && (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => !pending && setAsk(false)} className="fixed inset-0 z-[70] bg-ink-950/50 backdrop-blur-sm" />
            <motion.div role="dialog" aria-modal initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 16 }} className="fixed inset-x-4 top-1/2 z-[71] mx-auto max-w-md -translate-y-1/2 rounded-xl border border-line bg-surface p-6 shadow-xl">
              <h2 className="text-lg font-semibold text-fg">{T.confirmTitle(c.title)}</h2>
              <p className="mt-2 text-base text-fg-muted">{T.confirmBody(c.total ? formatINR(c.total) : "")}</p>
              <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                <button onClick={() => setAsk(false)} disabled={pending} className={btnSecondary}>
                  {T.cancel}
                </button>
                <button onClick={buy} disabled={pending} className={btnPrimary}>
                  {pending && <Loader2 className="size-4 animate-spin" />} {T.confirmYes}
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
