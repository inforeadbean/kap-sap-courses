"use client";

import { PageHeader, SearchBox, Segmented, ShowMore, btnPrimary, card, matches } from "./ui";
import { AnimatePresence, motion } from "motion/react";
import { useLayoutEffect, useRef, useState, useTransition } from "react";
import { BookOpen, Briefcase, CheckCircle2, ChevronDown, Clock, IndianRupee, Info, Loader2, Send, Smartphone, Video, MessageCircleQuestion } from "lucide-react";
import { toast } from "sonner";
import { useT, useFmt } from "@/components/i18n";
import { askDoubt } from "@/lib/actions/student";
import type { Doubt, DoubtCategory } from "@/lib/types";
import { FEATURES } from "@/lib/features";
import { cn, initials } from "@/lib/utils";

const EASE = [0.16, 1, 0.3, 1] as const;
const CATEGORIES: { key: DoubtCategory; icon: typeof Video }[] = [
  { key: "Business", icon: Briefcase },
  ...(FEATURES.live ? [{ key: "Live class" as DoubtCategory, icon: Video }] : []),
  { key: "Course content", icon: BookOpen },
  ...(FEATURES.fees ? [{ key: "Payments" as DoubtCategory, icon: IndianRupee }] : []),
  { key: "Technical", icon: Smartphone },
];
type Filter = "all" | "open" | "answered";

/**
 * Ask a question: a short form on the left (topic, one line, a little more), and the student's questions
 * on the right as one inbox-style list. Long answers show 3 lines with "Read the full answer", so a long
 * list stays easy to scan; filters and search appear once there are enough questions.
 */
export function DoubtsView({ initial, recentClasses }: { initial: Doubt[]; recentClasses: string[] }) {
  const { t } = useT();
  const T = t.doubts;
  const [doubts, setDoubts] = useState(initial);
  const [category, setCategory] = useState<DoubtCategory>("Business");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [sessionTitle, setSessionTitle] = useState<string>("");
  const [pending, start] = useTransition();
  const [fresh, setFresh] = useState<number | null>(null);
  // My questions: filter by status, search, 6 at a time.
  const [filter, setFilter] = useState<Filter>("all");
  const [q, setQ] = useState("");
  const STEP = 6;
  const [limit, setLimit] = useState(STEP);
  const count = (f: Filter) => (f === "all" ? doubts.length : doubts.filter((d) => d.status === f).length);
  const listed = doubts.filter((d) => (filter === "all" || d.status === filter) && matches(q, d.subject, d.body, d.answer?.body));

  const submit = () =>
    start(async () => {
      const res = await askDoubt({ category, subject, body, sessionTitle: category === "Live class" && sessionTitle ? sessionTitle : null });
      if (!res.ok) return void toast.error(res.error);
      setDoubts((d) => [res.data, ...d]);
      setFresh(res.data.id);
      setFilter("all");
      setQ("");
      setSubject("");
      setBody("");
      toast.success(T.sent);
    });

  const input = "w-full rounded-lg border border-line-strong bg-surface px-3.5 text-base text-fg outline-none transition placeholder:text-fg-muted/80 focus:border-ink-900 focus:ring-2 focus:ring-ink-900/10";
  const canSend = subject.trim().length >= 5 && body.trim().length >= 10;
  const label = "text-[15px] font-medium text-fg";

  return (
    <div className="space-y-6">
      <PageHeader icon={MessageCircleQuestion} title={T.title} sub={<>{T.sub}</>} />

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
        {/* Ask */}
        <motion.form
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: EASE }}
          onSubmit={(e) => {
            e.preventDefault();
            if (canSend) submit();
          }}
          className={cn(card, "overflow-hidden lg:sticky lg:top-24")}
        >
          <div className="border-b border-line px-5 py-4 sm:px-6">
            <h2 className="text-[1.05rem] font-semibold text-fg">{T.ask}</h2>
            <p className="mt-0.5 flex items-center gap-1.5 text-sm text-fg-muted">
              <Clock className="size-3.5" /> {T.usually}
            </p>
          </div>

          <div className="space-y-5 p-5 sm:p-6">
            <fieldset>
              <legend className={label}>1. {T.topic}</legend>
              <div role="radiogroup" className="mt-2.5 grid gap-2">
                {CATEGORIES.map(({ key, icon: Icon }) => {
                  const on = category === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      onClick={() => setCategory(key)}
                      className={cn(
                        "flex min-h-12 items-center gap-3 rounded-lg border px-3.5 text-left text-[15px] transition-colors",
                        on ? "border-ink-900 bg-surface font-medium text-fg ring-1 ring-ink-900" : "border-line text-fg-muted hover:border-line-strong hover:text-fg",
                      )}
                    >
                      <span className={cn("grid size-[18px] shrink-0 place-items-center rounded-full border", on ? "border-ink-900" : "border-line-strong")}>
                        {on && <span className="size-2.5 rounded-full bg-ink-900" />}
                      </span>
                      <Icon className="size-[18px] shrink-0 text-fg-muted" strokeWidth={1.75} />
                      {T.cats[key]}
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <AnimatePresence initial={false}>
              {category === "Live class" && recentClasses.length > 0 && (
                <motion.label initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="block overflow-hidden">
                  <span className={label}>{T.whichClass}</span>
                  <select value={sessionTitle} onChange={(e) => setSessionTitle(e.target.value)} className={cn(input, "mt-2 h-12")}>
                    <option value="">—</option>
                    {recentClasses.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </motion.label>
              )}
            </AnimatePresence>

            <label className="block">
              <span className={label}>2. {T.subject}</span>
              <input value={subject} maxLength={150} onChange={(e) => setSubject(e.target.value)} className={cn(input, "mt-2 h-12")} />
            </label>
            <label className="block">
              <span className={label}>3. {T.details}</span>
              <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={5} placeholder={T.detailsPh} className={cn(input, "mt-2 resize-y py-3 leading-relaxed")} />
            </label>

            <div>
              <button
                type="submit"
                disabled={pending || !canSend}
                className={cn(btnPrimary, "w-full disabled:cursor-not-allowed disabled:bg-ink-100 disabled:text-fg-muted disabled:hover:bg-ink-100")}
              >
                {pending ? <Loader2 className="size-[18px] animate-spin" /> : <Send className="size-[18px]" />} {T.send}
              </button>
              {!canSend && !pending && (
                <p className="mt-2.5 flex items-start gap-2 text-sm leading-snug text-fg-muted">
                  <Info className="mt-0.5 size-4 shrink-0" /> {T.sendHint}
                </p>
              )}
            </div>
          </div>
        </motion.form>

        {/* My questions */}
        <motion.section initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.06, ease: EASE }} className={cn(card, "overflow-hidden")}>
          <div className="space-y-3 border-b border-line px-5 py-4 sm:px-6">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="text-[1.05rem] font-semibold text-fg">{T.mine}</h2>
              <span className="text-sm text-fg-muted tabular-nums">{T.count(doubts.length)}</span>
            </div>
            {doubts.length > 3 && (
              <div className="flex flex-wrap items-center gap-3">
                <Segmented
                  id="doubt-filter"
                  value={filter}
                  onChange={(f) => {
                    setFilter(f);
                    setLimit(STEP);
                  }}
                  className="sm:w-fit"
                  items={[
                    { key: "all", label: T.filters.all, count: count("all") },
                    { key: "open", label: T.filters.open, count: count("open") },
                    { key: "answered", label: T.filters.answered, count: count("answered") },
                  ]}
                />
                {doubts.length > 5 && (
                  <SearchBox
                    value={q}
                    onChange={(v) => {
                      setQ(v);
                      setLimit(STEP);
                    }}
                    placeholder={T.searchPh}
                    className="min-w-[14rem] flex-1"
                  />
                )}
              </div>
            )}
          </div>

          <ul className="divide-y divide-line">
            <AnimatePresence initial={false} mode="popLayout">
              {listed.slice(0, limit).map((d) => (
                <motion.li key={d.id} layout initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                  <QuestionRow d={d} fresh={d.id === fresh} />
                </motion.li>
              ))}
            </AnimatePresence>
            {doubts.length === 0 && <li className="px-6 py-12 text-center text-base text-fg-muted">{T.none}</li>}
            {doubts.length > 0 && listed.length === 0 && <li className="px-6 py-12 text-center text-base text-fg-muted">{t.common.noMatch}</li>}
          </ul>
          {listed.length > STEP && (
            <div className="border-t border-line px-5 py-4">
              <ShowMore shown={limit} total={listed.length} step={STEP} onChange={setLimit} moreLabel={t.common.showMore} lessLabel={t.common.showLess} />
            </div>
          )}
        </motion.section>
      </div>
    </div>
  );
}

/** One question: status, topic and date, the question, and the answer (3 lines, then "Read the full answer"). */
function QuestionRow({ d, fresh }: { d: Doubt; fresh: boolean }) {
  const { fmtDate } = useFmt();
  const { t } = useT();
  const T = t.doubts;
  const [open, setOpen] = useState(false);
  const answered = d.status === "answered" && d.answer;
  // Show "Read the full answer" only when the text is really cut at this screen width.
  const qRef = useRef<HTMLParagraphElement>(null);
  const aRef = useRef<HTMLParagraphElement>(null);
  const [cut, setCut] = useState(false);
  useLayoutEffect(() => {
    if (open) return;
    const check = () => setCut([qRef.current, aRef.current].some((el) => !!el && el.scrollHeight > el.clientHeight + 1));
    check();
    const ro = new ResizeObserver(check);
    if (qRef.current) ro.observe(qRef.current);
    if (aRef.current) ro.observe(aRef.current);
    return () => ro.disconnect();
  }, [open]);
  const long = open || cut;

  return (
    <article className={cn("px-5 py-5 sm:px-6", fresh && "bg-surface-2/60")}>
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
        <span
          className={cn(
            "inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[13px] font-medium ring-1 ring-inset",
            answered ? "bg-emerald-50 text-emerald-800 ring-emerald-700/15" : "bg-amber-50 text-amber-900 ring-amber-700/15",
          )}
        >
          {answered ? <CheckCircle2 className="size-3.5" /> : <Clock className="size-3.5" />}
          {answered ? T.answered : T.waiting}
        </span>
        <span className="text-sm text-fg-muted">
          {T.cats[d.category] ?? d.category} · {fmtDate(d.createdAt)}
        </span>
      </div>

      <h3 className="mt-2 text-base font-semibold leading-snug text-fg">{d.subject}</h3>
      <p ref={qRef} className={cn("mt-1 text-[15px] leading-relaxed text-fg-muted", !open && "line-clamp-2")}>{d.body}</p>

      {answered && (
        <div className="mt-3.5 flex gap-3 rounded-lg bg-surface-2 p-3.5 sm:p-4">
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-ink-900 text-xs font-semibold text-white">{initials(d.answer!.by)}</span>
          <div className="min-w-0">
            <div className="text-sm text-fg-muted">
              <span className="font-medium text-fg">{d.answer!.by}</span> · {fmtDate(d.answer!.at)}
            </div>
            <p ref={aRef} className={cn("mt-1 text-[15px] leading-relaxed text-fg", !open && "line-clamp-3")}>{d.answer!.body}</p>
          </div>
        </div>
      )}

      {long && (
        <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="mt-2.5 inline-flex min-h-10 items-center gap-1 text-[15px] font-medium text-fg underline-offset-4 hover:underline">
          {open ? T.readLess : answered ? T.readFull : T.readMore}
          <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} />
        </button>
      )}
    </article>
  );
}
