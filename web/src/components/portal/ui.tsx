"use client";

import { motion } from "motion/react";
import { ChevronDown, Play, Search, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Student-portal design kit. Every page uses these so the portal stays consistent as it grows:
 * one header style, one card style, one set of status colours (always icon + words), one empty state.
 * Sizes are rem-based, so the "Text size" setting scales everything together.
 */

/** Card surface used everywhere in the portal (Minimal look): white, one hairline border, no shadow, 12px corners. */
export const card = "rounded-xl border border-line bg-surface";

/** The "look here first" card. In the minimal look it is a plain card too: hierarchy comes from type, not colour. */
export const heroSoft = card;

/** Quiet inner panel inside a card (stats, rows, notes). */
export const panel = "rounded-lg bg-surface-2";

/** Small grey label above a value or a group ("UP NEXT", "Lessons done"). */
export const labelCls = "text-[13px] font-medium text-fg-muted";

/** Primary and secondary buttons: calm rectangles with 8px corners. Heights stay 48px for easy tapping. */
export const btnPrimary = "inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-bean-600 px-5 text-base font-semibold text-white transition-colors hover:bg-bean-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bean-600 focus-visible:ring-offset-2";
export const btnSecondary = "inline-flex min-h-12 items-center justify-center gap-2 rounded-lg border border-line-strong bg-surface px-5 text-base font-semibold text-fg transition-colors hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink-900 focus-visible:ring-offset-2";

/** Two or three tabs on a grey track, the chosen one white. Used for Explore / My courses and similar switches. */
export function Segmented<K extends string>({ items, value, onChange, id, className }: { items: { key: K; label: ReactNode; count?: number }[]; value: K; onChange: (k: K) => void; id: string; className?: string }) {
  return (
    <div role="tablist" className={cn("grid w-full auto-cols-fr grid-flow-col gap-1 rounded-lg bg-surface-2 p-1 sm:w-auto", className)}>
      {items.map((it) => {
        const on = it.key === value;
        return (
          <button key={it.key} type="button" role="tab" aria-selected={on} onClick={() => onChange(it.key)} className={cn("relative flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-md px-4 text-[15px] font-medium transition-colors", on ? "text-fg" : "text-fg-muted hover:text-fg")}>
            {on && <motion.span layoutId={`seg-${id}`} transition={{ type: "spring", stiffness: 420, damping: 34 }} className="absolute inset-0 rounded-md bg-surface shadow-sm ring-1 ring-line" />}
            <span className="relative">{it.label}</span>
            {it.count !== undefined && <span className="relative text-sm tabular-nums text-fg-muted">{it.count}</span>}
          </button>
        );
      })}
    </div>
  );
}

/** Search field for long lists. Shown only when a list is long enough to need it. */
export function SearchBox({ value, onChange, placeholder, className }: { value: string; onChange: (v: string) => void; placeholder: string; className?: string }) {
  return (
    <label className={cn("relative block", className)}>
      <span className="sr-only">{placeholder}</span>
      <Search aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-fg-muted" strokeWidth={1.75} />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="h-12 w-full rounded-lg border border-line-strong bg-surface pl-11 pr-3.5 text-base text-fg outline-none transition placeholder:text-fg-muted/80 focus:border-ink-900 focus:ring-2 focus:ring-ink-900/10"
      />
    </label>
  );
}

/** "Show 6 more" / "Show less" under a long list. Renders nothing when everything already fits. */
export function ShowMore({ shown, total, step, onChange, moreLabel, lessLabel }: { shown: number; total: number; step: number; onChange: (n: number) => void; moreLabel: (n: number) => string; lessLabel: string }) {
  if (total <= step) return null;
  const left = total - shown;
  return (
    <div className="flex justify-center pt-1">
      <button type="button" onClick={() => onChange(left > 0 ? shown + step : step)} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-line bg-surface px-4 text-[15px] font-medium text-fg transition-colors hover:bg-surface-2">
        {left > 0 ? moreLabel(Math.min(step, left)) : lessLabel}
        <ChevronDown className={cn("size-4 text-fg-muted transition-transform", left <= 0 && "rotate-180")} />
      </button>
    </div>
  );
}

/** Case-insensitive "does any of these texts contain the query" for list search. */
export const matches = (q: string, ...texts: (string | null | undefined)[]) => {
  const n = q.trim().toLowerCase();
  return !n || texts.some((t) => t?.toLowerCase().includes(n));
};

/** Thin progress bar: red fill on a grey track. */
/**
 * The one play button for every video spot in the portal (lesson player, course page, dashboard, recordings):
 * a clean white disc with a dark play mark and a soft halo. Put it inside an element with `group` for the hover lift.
 */
export function PlayBadge({ size = "md", className }: { size?: "sm" | "md" | "lg"; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "relative grid place-items-center rounded-full bg-white text-ink-950 shadow-[0_8px_30px_rgb(0_0_0/0.35)] ring-[6px] ring-white/20 transition-transform duration-300 ease-out group-hover:scale-[1.06] motion-reduce:transition-none",
        size === "sm" ? "size-11 ring-4" : size === "lg" ? "size-[4.5rem] sm:size-20" : "size-14 sm:size-16",
        className,
      )}
    >
      <Play className={cn("translate-x-[8%] fill-current", size === "sm" ? "size-[18px]" : size === "lg" ? "size-7 sm:size-8" : "size-6 sm:size-7")} strokeWidth={0} />
    </span>
  );
}

export function Bar({ pct, className, tone = "brand" }: { pct: number; className?: string; tone?: "brand" | "good" }) {
  const v = Math.max(0, Math.min(100, pct));
  return (
    <div className={cn("h-1.5 overflow-hidden rounded-full bg-ink-100", className)} role="progressbar" aria-valuenow={Math.round(v)} aria-valuemin={0} aria-valuemax={100}>
      <div className={cn("h-full rounded-full transition-[width] duration-700", tone === "good" ? "bg-emerald-600" : "bg-bean-600")} style={{ width: `${v}%` }} />
    </div>
  );
}

/**
 * Page top: optional small line (e.g. today's date), the title, one line of help, actions on the right.
 * Plain on the page (no dark band) so the first thing a student reads is the title, not a decoration.
 * Icons are accepted for API stability but not drawn: the menu already shows them.
 */
export function PageHeader({ title, sub, actions, eyebrow }: { icon?: LucideIcon; title: ReactNode; sub?: ReactNode; actions?: ReactNode; eyebrow?: ReactNode }) {
  return (
    <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow && <p className="text-sm text-fg-muted">{eyebrow}</p>}
        <h1 className={cn("font-display text-[1.6rem] font-semibold leading-tight tracking-[-0.02em] text-fg sm:text-[1.85rem]", eyebrow && "mt-1")}>{title}</h1>
        {sub && <p className="mt-1 max-w-2xl text-base leading-relaxed text-fg-muted">{sub}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

export function Section({
  title,
  icon: Icon,
  action,
  children,
  className,
}: {
  title?: ReactNode;
  icon?: LucideIcon;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  /** @deprecated entrance animations were removed; kept so callers compile */
  delay?: number;
}) {
  return (
    <section className={cn(card, "p-5 sm:p-6", className)}>
      {(title || action) && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          {title && (
            <h2 className="font-display flex items-center gap-2 text-[1.05rem] font-semibold tracking-[-0.01em] text-fg">
              {Icon && <Icon className="size-[18px] text-fg-muted" strokeWidth={1.75} />}
              {title}
            </h2>
          )}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export type Tone = "good" | "bad" | "warn" | "info" | "neutral" | "brand";

export const toneCls: Record<Tone, string> = {
  good: "bg-emerald-50 text-emerald-800 ring-emerald-700/15",
  bad: "bg-bean-50 text-bean-800 ring-bean-700/15",
  warn: "bg-amber-50 text-amber-900 ring-amber-700/15",
  info: "bg-surface-2 text-fg ring-line",
  neutral: "bg-surface-2 text-fg-muted ring-line",
  brand: "bg-ink-900 text-white ring-ink-900",
};

/** Status chip: colour + icon + words, never colour alone. */
export function StatusPill({ tone, icon: Icon, children, className }: { tone: Tone; icon?: LucideIcon; children: ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2 py-0.5 text-[13px] font-medium ring-1 ring-inset", toneCls[tone], className)}>
      {Icon && <Icon className="size-3.5" />}
      {children}
    </span>
  );
}

export function EmptyState({ icon: Icon, title, body, action }: { icon: LucideIcon; title: ReactNode; body?: ReactNode; action?: ReactNode }) {
  return (
    <div className="grid place-items-center rounded-xl border border-dashed border-line-strong px-6 py-12 text-center">
      <span className="grid size-12 place-items-center rounded-lg border border-line bg-surface">
        <Icon className="size-5 text-fg-muted" />
      </span>
      <p className="mt-4 text-base font-semibold text-fg">{title}</p>
      {body && <p className="mt-1 max-w-sm text-base text-fg-muted">{body}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/** Big on/off switch with its label on the left — easy to tap, clear state. */
export function ToggleRow({ label, hint, on, onChange, disabled }: { label: ReactNode; hint?: ReactNode; on: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      disabled={disabled}
      onClick={() => onChange(!on)}
      className="flex min-h-14 w-full items-center gap-4 rounded-lg px-1 py-2 text-left transition-colors hover:bg-surface-2/60 disabled:opacity-50"
    >
      <span className="min-w-0 flex-1">
        <span className="block text-base font-medium text-fg">{label}</span>
        {hint && <span className="block text-sm text-fg-muted">{hint}</span>}
      </span>
      <span className={cn("relative h-7 w-12 shrink-0 rounded-full transition-colors", on ? "bg-emerald-600" : "bg-ink-200")}>
        <motion.span layout transition={{ type: "spring", stiffness: 500, damping: 32 }} className={cn("absolute top-1 size-5 rounded-full bg-white shadow-sm", on ? "right-1" : "left-1")} />
      </span>
    </button>
  );
}
