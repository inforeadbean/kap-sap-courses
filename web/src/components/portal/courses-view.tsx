"use client";

import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useState, useTransition } from "react";
import { ArrowLeft, ArrowRight, Award, BookOpen, Check, Clock, Info, Layers, Loader2, Lock, MessageCircleQuestion, Play, Send, PlayCircle, Users } from "lucide-react";
import { toast } from "sonner";
import { useFmt, useT } from "@/components/i18n";
import { useRouter } from "next/navigation";
import { requestCourse } from "@/lib/actions/student";
import { DEFAULT_COVER } from "@/lib/course-covers";
import type { CatalogCourse, CatalogDetails } from "@/lib/types";
import { cn, secondsLabel } from "@/lib/utils";
import { Bar, PageHeader, Segmented, SearchBox, ShowMore, btnPrimary, btnSecondary, card, matches, panel } from "./ui";

const EASE = [0.16, 1, 0.3, 1] as const;
const clock = (sec: number) => (sec >= 3600 ? secondsLabel(sec) : `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, "0")}`);
const learnHref = (c: Pick<CatalogCourse, "slug">) => `/student/learn?course=${c.slug}`;

export type CourseProgress = { done: number; total: number; started: boolean; coach: string | null };
type Pane = "all" | "mine" | "shop";
type State = "progress" | "new" | "finished" | "shop";

/**
 * The Courses tab, as cards like the phone app (Dec 8, glass look): the program first, then the self-paced
 * courses in a grid. Each card: photo with chips, name, one line about it, facts, the progress with one button
 * (or a lock and the state of the request when it is not open yet).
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
  // Self-paced order: carrying on, not started, finished, then the locked ones.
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
              // Always there (Dec 8, user): it said nothing when every course was owned, which looked like a bug
              { key: "shop" as const, label: T.notBoughtTab, count: counts.shop },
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
      {shown.length === 0 && <p className="rounded-xl border border-dashed border-line-strong p-10 text-center text-base text-fg-muted">{q ? t.common.noMatch : pane === "shop" ? T.noMore : T.noMine}</p>}
    </div>
  );
}

function Group({ title, items, count, progress }: { title: string; items: CatalogCourse[]; count?: number; progress: Record<string, CourseProgress> }) {
  const wide = items.length === 1;
  return (
    <section>
      <h2 className="font-display flex items-baseline gap-2 text-[1.2rem] font-bold text-fg">
        {title} <span className="text-sm font-medium text-fg-muted tabular-nums">{count ?? items.length}</span>
      </h2>
      <ul className={cn("mt-3 grid grid-cols-1 gap-4 sm:gap-5", !wide && "sm:grid-cols-2 2xl:grid-cols-3")}>
        {items.map((c, i) => (
          <motion.li key={c.slug} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 6) * 0.04, duration: 0.4, ease: EASE }} className="min-w-0">
            <CourseCard c={c} p={progress[c.slug]} wide={wide} />
          </motion.li>
        ))}
      </ul>
    </section>
  );
}

/**
 * One course as a card, like the app: the photo inset with glass chips (kind, and a lock or % done), then the
 * name, one line about it, facts with icons, the progress bar (or next batch) and one button. A lone card (the
 * program) lies on its side from laptop width up.
 */
function CourseCard({ c, p, wide }: { c: CatalogCourse; p?: CourseProgress; wide?: boolean }) {
  const { t, lang } = useT();
  const T = t.courses;
  const detail = `/student/courses/${c.slug}`;
  const pct = p && p.total ? Math.round((p.done / p.total) * 100) : 0;
  const state: State = !c.owned ? "shop" : p && p.total > 0 && p.done >= p.total ? "finished" : p && (p.done > 0 || p.started) ? "progress" : "new";
  const kind = c.kind === "program" ? `${T.program}${c.durationWeeks ? ` · ${T.weeks(c.durationWeeks)}` : ""}` : T.selfPaced;
  const href = state === "shop" ? detail : learnHref(c);
  const chip = "inline-flex items-center gap-1.5 rounded-full border border-white/95 bg-white/85 px-3 py-1 text-xs font-bold text-fg backdrop-blur";

  return (
    <div className={cn(card, "group flex h-full flex-col overflow-hidden", wide && "lg:grid lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]")}>
      <Link href={href} tabIndex={-1} aria-label={c.title} className={cn("relative m-2 mb-0 block aspect-[16/9] overflow-hidden rounded-2xl bg-surface-2", wide && "lg:mb-2 lg:aspect-auto lg:min-h-[15rem]")}>
        <Image src={c.coverUrl || DEFAULT_COVER} alt="" fill sizes="(min-width: 1024px) 560px, 100vw" className="object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
        <span className="absolute inset-x-3 bottom-3 flex items-end justify-between gap-2">
          <span className={chip}>{kind}</span>
          {state === "shop" ? (
            <LockChip c={c} />
          ) : (
            <span className={cn(chip, state === "finished" && "text-emerald-700")}>{state === "finished" ? <><Check className="size-3.5" strokeWidth={3} /> {t.learn.filterFinished}</> : `${pct}%`}</span>
          )}
        </span>
      </Link>

      <div className="flex flex-1 flex-col gap-3 p-4 sm:p-5">
        <div>
          <Link href={href} className="font-display text-[1.2rem] font-extrabold leading-snug tracking-[-0.01em] text-fg hover:underline">
            {c.title}
          </Link>
          {c.tagline && <p className={cn("mt-1 line-clamp-2 text-[15px] leading-snug text-fg-muted", lang === "hi" && "leading-[1.6]")}>{c.tagline}</p>}
        </div>
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-fg-muted">
          {p?.coach && (
            <li className="flex items-center gap-1.5"><Users className="size-4 text-bean-600" /> {p.coach}</li>
          )}
          <li className="flex items-center gap-1.5"><PlayCircle className="size-4 text-bean-600" /> {T.videos(c.lessons, clock(c.durationSec))}</li>
        </ul>

        <div className="mt-auto flex flex-col gap-3 pt-1">
          {state === "shop" ? (
            <>
              {c.nextBatch && <p className={cn(panel, "px-3 py-2 text-sm font-semibold text-fg")}>{T.nextBatch(c.nextBatch.name.split(" · ")[0]!, c.nextBatch.seatsLeft)}</p>}
              {c.request?.status === "pending" ? (
                <Link href={detail} className={btnSecondary}>
                  {T.viewDetails} <ArrowRight className="size-4" />
                </Link>
              ) : (
                <Link href={detail} className={cn(btnPrimary, "w-full")}>
                  {c.request?.status === "rejected" ? T.viewDetails : T.ask} <ArrowRight className="size-4" />
                </Link>
              )}
            </>
          ) : (
            <>
              <div>
                <div className="mb-1.5 flex items-center justify-between text-sm">
                  <span className={cn("font-semibold", state === "finished" ? "text-emerald-700" : state === "new" ? "text-fg-muted" : "text-fg")}>
                    {state === "finished" ? t.learn.filterFinished : state === "new" ? t.learn.filterNotStarted : T.pctDone(pct)}
                  </span>
                  {p && p.total > 0 && <span className="text-fg-muted tabular-nums">{p.done}/{p.total}</span>}
                </div>
                <Bar pct={pct} tone={state === "finished" ? "good" : "brand"} />
              </div>
              <Link href={href} className={cn(state === "finished" ? btnSecondary : btnPrimary, "w-full")}>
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
    </div>
  );
}

/** Photo chip of a locked course: locked, asked, or not approved. */
function LockChip({ c }: { c: CatalogCourse }) {
  const T = useT().t.courses;
  const s = c.request?.status;
  const base = "inline-flex items-center gap-1.5 rounded-full border border-white/95 px-3 py-1 text-xs font-bold backdrop-blur";
  if (s === "pending") return <span className={cn(base, "bg-amber-100 text-amber-900")}><Clock className="size-3.5" /> {T.waitingChip}</span>;
  if (s === "rejected") return <span className={cn(base, "bg-white/90 text-bean-700")}><Info className="size-3.5" /> {T.refusedChip}</span>;
  return <span className={cn(base, "bg-ink-950/80 text-white")}><Lock className="size-3.5" /> {T.lockedChip}</span>;
}

/** The side card of a locked course: ask for it, wait for the answer, or see why it was not approved. */
function LockedPanel({ c, onAsk }: { c: CatalogDetails; onAsk: () => void }) {
  const T = useT().t.courses;
  const { fmtDate } = useFmt();
  const s = c.request?.status;
  const waiting = s === "pending";
  const refused = s === "rejected";
  const Icon = waiting ? Clock : refused ? Info : Lock;
  return (
    <>
      <span className={cn("grid size-12 place-items-center rounded-2xl", waiting ? "bg-amber-100 text-amber-800" : "bg-bean-600/10 text-bean-600")}>
        <Icon className="size-6" strokeWidth={2} />
      </span>
      <h2 className="font-display mt-4 text-xl font-bold leading-snug text-fg">{waiting ? T.waitingTitle : refused ? T.refusedTitle : T.lockedTitle}</h2>
      <p className="mt-1.5 text-base leading-relaxed text-fg-muted">{waiting ? T.waitingBody : refused ? T.refusedBody : T.lockedBody}</p>
      {refused && c.request?.reply && (
        <p className={cn(panel, "mt-4 px-4 py-3 text-base text-fg")}>
          <span className="block text-sm font-medium text-fg-muted">{T.teamReply}</span>
          {c.request.reply}
        </p>
      )}
      {c.nextBatch && !waiting && <p className={cn(panel, "mt-4 px-3 py-2 text-sm font-medium text-fg")}>{T.nextBatch(c.nextBatch.name.split(" · ")[0]!, c.nextBatch.seatsLeft)}</p>}
      {waiting ? (
        <p className="mt-4 text-sm font-medium text-fg-muted">{T.askedOn(fmtDate(c.request!.requestedAt))}</p>
      ) : (
        <button onClick={onAsk} className={cn(btnPrimary, "mt-5 w-full")}>
          <Send className="size-4" /> {refused ? T.askAgain : T.ask}
        </button>
      )}
    </>
  );
}

/** A course's details: what you learn, what is inside, and Open (or a request when it is locked). */
export function CourseDetailsView({ c }: { c: CatalogDetails }) {
  const { t } = useT();
  const T = t.courses;
  const router = useRouter();
  const [ask, setAsk] = useState(false);
  const [note, setNote] = useState("");
  const [pending, start] = useTransition();
  const send = () =>
    start(async () => {
      const res = await requestCourse(c.slug, note);
      if (!res.ok) return void toast.error(T.askFailed, { description: res.error });
      setAsk(false);
      setNote("");
      toast.success(T.requested, { description: T.askBody });
      router.refresh();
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

        <aside className="order-first min-w-0 lg:sticky lg:top-24 lg:order-2 lg:h-fit">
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
                <LockedPanel c={c} onAsk={() => setAsk(true)} />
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
              <h2 className="text-lg font-semibold text-fg">{T.askTitle(c.title)}</h2>
              <p className="mt-2 text-base text-fg-muted">{T.askBody}</p>
              <label className="mt-4 block text-sm font-medium text-fg">
                {T.askNote}
                <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} maxLength={500} placeholder={T.askNotePh} className="mt-1.5 w-full resize-none rounded-xl border border-line bg-surface p-3 text-base text-fg outline-none focus:border-ink-900" />
              </label>
              <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                <button onClick={() => setAsk(false)} disabled={pending} className={btnSecondary}>
                  {T.cancel}
                </button>
                <button onClick={send} disabled={pending} className={btnPrimary}>
                  {pending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />} {pending ? T.asking : T.askYes}
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
