"use client";

import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useState, useTransition } from "react";
import { ArrowLeft, ArrowRight, Award, BookOpen, Check, Layers, Loader2, MessageCircleQuestion, PlayCircle, Users } from "lucide-react";
import { toast } from "sonner";
import { useT } from "@/components/i18n";
import { buyCourse } from "@/lib/actions/student";
import { DEFAULT_COVER } from "@/lib/course-covers";
import type { CatalogCourse, CatalogDetails } from "@/lib/types";
import { cn, formatINR, secondsLabel } from "@/lib/utils";
import { PageHeader, Segmented, SearchBox, ShowMore, btnPrimary, btnSecondary, card, matches, panel } from "./ui";

const EASE = [0.16, 1, 0.3, 1] as const;
const clock = (sec: number) => (sec >= 3600 ? secondsLabel(sec) : `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, "0")}`);
const learnHref = (c: Pick<CatalogCourse, "slug">) => `/student/learn?course=${c.slug}`;

/** The Courses tab, same as the app: Explore (every course) and My courses (the ones I have), as big photo cards. */
export function CoursesView({ courses }: { courses: CatalogCourse[] }) {
  const { t } = useT();
  const T = t.courses;
  const [pane, setPane] = useState<"explore" | "mine">("explore");
  const [q, setQ] = useState("");
  const STEP = 6;
  const [limit, setLimit] = useState(STEP);
  const inPane = pane === "mine" ? courses.filter((c) => c.owned) : courses;
  const shown = inPane.filter((c) => matches(q, c.title, c.tagline));
  const counts = { explore: courses.length, mine: courses.filter((c) => c.owned).length };
  const pick = (p: "explore" | "mine") => {
    setPane(p);
    setLimit(STEP);
  };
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
            onChange={pick}
            items={[
              { key: "explore", label: T.explore, count: counts.explore },
              { key: "mine", label: T.mine, count: counts.mine },
            ]}
          />
        }
      />
      {/* Search appears once there are enough courses to need it */}
      {inPane.length > 4 && (
        <SearchBox
          value={q}
          onChange={(v) => {
            setQ(v);
            setLimit(STEP);
          }}
          placeholder={T.searchPh}
          className="max-w-md"
        />
      )}
      <ul className="grid grid-cols-1 gap-5 md:grid-cols-2 2xl:grid-cols-3">
        {shown.slice(0, limit).map((c, i) => (
          <motion.li key={c.slug} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 5) * 0.05, duration: 0.45, ease: EASE }}>
            <CourseCard c={c} />
          </motion.li>
        ))}
        {shown.length === 0 && <li className="col-span-full rounded-xl border border-dashed border-line-strong p-10 text-center text-base text-fg-muted">{q ? t.common.noMatch : T.noMine}</li>}
      </ul>
      <ShowMore shown={limit} total={shown.length} step={STEP} onChange={setLimit} moreLabel={t.common.showMore} lessLabel={t.common.showLess} />
    </div>
  );
}

/** One course: a big photo, what it is, how long, and one clear button (Open when it is yours). */
function CourseCard({ c }: { c: CatalogCourse }) {
  const { t, lang } = useT();
  const T = t.courses;
  const detail = `/student/courses/${c.slug}`;
  return (
    <article className={cn(card, "group flex h-full flex-col overflow-hidden")}>
      <Link href={c.owned ? learnHref(c) : detail} className="relative block aspect-[16/9] overflow-hidden bg-surface-2" aria-label={c.title}>
        <Image src={c.coverUrl || DEFAULT_COVER} alt="" fill sizes="(min-width: 1280px) 640px, (min-width: 768px) 50vw, 100vw" className="object-cover transition-transform duration-700 ease-[cubic-bezier(.16,1,.3,1)] group-hover:scale-[1.02]" />
        <span className="absolute left-3 top-3 rounded-md bg-white/95 px-2 py-0.5 text-xs font-medium text-ink-900">{c.kind === "program" ? T.program : T.selfPaced}</span>
      </Link>

      <div className="flex flex-1 flex-col p-5 sm:p-6">
        <Link href={detail} className="font-display text-xl font-semibold leading-snug tracking-[-0.015em] text-fg hover:underline">
          {c.title}
        </Link>
        {c.tagline && <p className={cn("mt-1.5 line-clamp-2 text-base leading-relaxed text-fg-muted", lang === "hi" && "leading-[1.7]")}>{c.tagline}</p>}

        <div className="mt-4 flex items-center gap-3">
          <span className="grid size-8 place-items-center rounded-full bg-surface-2 text-xs font-semibold text-fg-muted ring-1 ring-line">BS</span>
          <span className="text-sm leading-tight">
            <span className="block font-medium text-fg">Bobby Singh</span>
            <span className="block text-fg-muted">MD, Red Bean Hospitality</span>
          </span>
        </div>

        <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2 border-t border-line pt-4 text-sm text-fg-muted">
          <li className="flex items-center gap-1.5"><PlayCircle className="size-4" strokeWidth={1.75} /> {T.videos(c.lessons, clock(c.durationSec))}</li>
          {c.modulesCount > 0 && <li className="flex items-center gap-1.5"><Layers className="size-4" strokeWidth={1.75} /> {T.parts(c.modulesCount)}</li>}
          <li className="flex items-center gap-1.5"><Users className="size-4" strokeWidth={1.75} /> {T.learning(c.learners)}</li>
        </ul>

        {!c.owned && c.nextBatch && (
          <p className={cn(panel, "mt-4 inline-flex w-fit items-center gap-2 px-3 py-1.5 text-sm font-medium text-fg")}>
            <Users className="size-4 text-fg-muted" strokeWidth={1.75} /> {T.nextBatch(c.nextBatch.name, c.nextBatch.seatsLeft)}
          </p>
        )}

        <div className="mt-auto flex flex-wrap items-center justify-between gap-4 pt-5">
          {c.owned ? (
            <span className="inline-flex items-center gap-1.5 text-[15px] font-medium text-emerald-700">
              <Check className="size-4" strokeWidth={2.5} /> {T.enrolled}
            </span>
          ) : (
            <span>
              <span className="font-display block text-xl font-semibold text-fg">{c.price ? formatINR(c.price) : T.onRequest}</span>
              {c.price ? <span className="text-sm text-fg-muted">+ GST</span> : null}
            </span>
          )}
          <Link href={c.owned ? learnHref(c) : detail} className={c.owned ? btnPrimary : btnSecondary}>
            {c.owned ? T.openCourse : T.viewDetails} <ArrowRight className="size-4" />
          </Link>
        </div>
      </div>
    </article>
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
