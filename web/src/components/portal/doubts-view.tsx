"use client";

import { PageHeader, SearchBox, Segmented, ShowMore, btnPrimary, card, matches } from "./ui";
import { AnimatePresence, motion } from "motion/react";
import { useState, useTransition } from "react";
import { BookOpen, Briefcase, CheckCircle2, Clock, IndianRupee, Loader2, Send, Smartphone, Video, MessageCircleQuestion } from "lucide-react";
import { toast } from "sonner";
import { useT, useFmt } from "@/components/i18n";
import { askDoubt } from "@/lib/actions/student";
import type { Doubt, DoubtCategory } from "@/lib/types";
import { FEATURES } from "@/lib/features";
import { cn } from "@/lib/utils";

const EASE = [0.16, 1, 0.3, 1] as const;
const CATEGORIES: { key: DoubtCategory; icon: typeof Video }[] = [
  { key: "Business", icon: Briefcase },
  ...(FEATURES.live ? [{ key: "Live class" as DoubtCategory, icon: Video }] : []),
  { key: "Course content", icon: BookOpen },
  ...(FEATURES.fees ? [{ key: "Payments" as DoubtCategory, icon: IndianRupee }] : []),
  { key: "Technical", icon: Smartphone },
];

/** Ask a question — one simple form, and every answer shown in full (no hidden accordions). */
export function DoubtsView({ initial, recentClasses }: { initial: Doubt[]; recentClasses: string[] }) {
  const { fmtDate } = useFmt();
  const { t } = useT();
  const T = t.doubts;
  const [doubts, setDoubts] = useState(initial);
  const [category, setCategory] = useState<DoubtCategory>("Business");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [sessionTitle, setSessionTitle] = useState<string>("");
  const [pending, start] = useTransition();
  // My questions: filter by status, search, 5 at a time.
  const [filter, setFilter] = useState<"all" | "open" | "answered">("all");
  const [q, setQ] = useState("");
  const STEP = 5;
  const [limit, setLimit] = useState(STEP);
  const count = (f: "all" | "open" | "answered") => (f === "all" ? doubts.length : doubts.filter((d) => d.status === f).length);
  const listed = doubts.filter((d) => (filter === "all" || d.status === filter) && matches(q, d.subject, d.body, d.answer?.body));

  const submit = () =>
    start(async () => {
      const res = await askDoubt({ category, subject, body, sessionTitle: category === "Live class" && sessionTitle ? sessionTitle : null });
      if (!res.ok) return void toast.error(res.error);
      setDoubts((d) => [res.data, ...d]);
      setSubject("");
      setBody("");
      toast.success(T.sent);
    });

  const input = "w-full rounded-lg border border-line-strong bg-surface px-3.5 text-base text-fg outline-none transition focus:border-ink-900 focus:ring-2 focus:ring-ink-900/10";
  const canSend = subject.trim().length >= 5 && body.trim().length >= 10;

  return (
    <div className="space-y-6">
      <PageHeader icon={MessageCircleQuestion} title={T.title} sub={<>{T.sub}</>} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,440px)_minmax(0,1fr)]">
        <motion.form
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: EASE }}
          onSubmit={(e) => {
            e.preventDefault();
            if (canSend) submit();
          }}
          className={cn(card, "h-fit space-y-5 p-5 sm:p-6 lg:sticky lg:top-24")}
        >
          <h2 className="text-[1.05rem] font-semibold text-fg">{T.ask}</h2>

          <fieldset>
            <legend className="text-[15px] font-medium text-fg">1. {T.topic}</legend>
            <div className="mt-2.5 grid grid-cols-2 gap-2">
              {CATEGORIES.map(({ key, icon: Icon }) => {
                const on = category === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setCategory(key)}
                    aria-pressed={on}
                    className={cn("flex min-h-12 items-center gap-2 rounded-lg border px-3 text-left text-sm font-medium leading-tight transition-colors", on ? "border-ink-900 bg-surface text-fg ring-1 ring-ink-900" : "border-line text-fg-muted hover:border-line-strong hover:text-fg")}
                  >
                    <Icon className={cn("size-[18px] shrink-0", on ? "text-fg" : "text-fg-muted")} strokeWidth={1.75} />
                    {T.cats[key]}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <AnimatePresence initial={false}>
            {category === "Live class" && recentClasses.length > 0 && (
              <motion.label initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="block overflow-hidden">
                <span className="text-[15px] font-medium text-fg">{T.whichClass}</span>
                <select value={sessionTitle} onChange={(e) => setSessionTitle(e.target.value)} className={cn(input, "mt-2 min-h-13 h-13")}>
                  <option value="">—</option>
                  {recentClasses.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </motion.label>
            )}
          </AnimatePresence>

          <label className="block">
            <span className="text-[15px] font-medium text-fg">2. {T.subject}</span>
            <input value={subject} onChange={(e) => setSubject(e.target.value)} className={cn(input, "mt-2 h-12")} />
          </label>
          <label className="block">
            <span className="text-[15px] font-medium text-fg">3. {T.details}</span>
            <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={5} placeholder={T.detailsPh} className={cn(input, "mt-2 resize-none py-3 leading-relaxed")} />
          </label>
          <button type="submit" className={cn(btnPrimary, "w-full disabled:opacity-50")} disabled={pending || !canSend}>
            {pending ? <Loader2 className="size-[18px] animate-spin" /> : <Send className="size-[18px]" />} {T.send}
          </button>
          <p className="text-center text-sm text-fg-muted">{T.usually}</p>
        </motion.form>

        <motion.section initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.08, ease: EASE }}>
          <h2 className="mb-3 text-[1.05rem] font-semibold text-fg">{T.mine}</h2>
          {doubts.length > 3 && (
            <div className="mb-4 flex flex-col gap-3">
              <Segmented
                id="doubt-filter"
                value={filter}
                onChange={(f) => {
                  setFilter(f);
                  setLimit(STEP);
                }}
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
                  className="w-full"
                />
              )}
            </div>
          )}
          <ul className="space-y-3">
            <AnimatePresence initial={false} mode="popLayout">
              {listed.slice(0, limit).map((d) => (
                <motion.li key={d.id} layout initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className={cn(card, "p-5")}>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={cn("inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[13px] font-medium ring-1 ring-inset", d.status === "answered" ? "bg-emerald-50 text-emerald-800 ring-emerald-700/15" : "bg-amber-50 text-amber-900 ring-amber-700/15")}>
                      {d.status === "answered" ? <CheckCircle2 className="size-3.5" /> : <Clock className="size-3.5" />}
                      {d.status === "answered" ? T.answered : T.waiting}
                    </span>
                    <span className="text-sm text-fg-muted">
                      {T.cats[d.category] ?? d.category} · {fmtDate(d.createdAt)}
                    </span>
                  </div>
                  <h3 className="mt-2.5 text-base font-semibold leading-snug text-fg">{d.subject}</h3>
                  <p className="mt-1 text-base text-fg-muted">{d.body}</p>
                  {d.answer ? (
                    <div className="mt-4 rounded-lg border-l-2 border-emerald-600 bg-surface-2 p-4 text-fg">
                      <div className="text-sm font-medium text-fg">
                        {d.answer.by} · {fmtDate(d.answer.at)}
                      </div>
                      <p className="mt-1.5 text-base leading-relaxed text-fg-muted">{d.answer.body}</p>
                    </div>
                  ) : (
                    <p className="mt-3 text-sm text-fg-muted">{T.usually}</p>
                  )}
                </motion.li>
              ))}
            </AnimatePresence>
            {doubts.length === 0 && <li className="rounded-xl border border-dashed border-line-strong py-10 text-center text-base text-fg-muted">{T.none}</li>}
            {doubts.length > 0 && listed.length === 0 && <li className="rounded-xl border border-dashed border-line-strong py-10 text-center text-base text-fg-muted">{t.common.noMatch}</li>}
          </ul>
          <div className="mt-4">
            <ShowMore shown={limit} total={listed.length} step={STEP} onChange={setLimit} moreLabel={t.common.showMore} lessLabel={t.common.showLess} />
          </div>
        </motion.section>
      </div>
    </div>
  );
}
