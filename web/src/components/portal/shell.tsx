"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Suspense, useCallback, useEffect, useRef, useState, useSyncExternalStore, ViewTransition, type ReactNode } from "react";
import { BookOpen, CalendarCheck, ChevronDown, ChevronRight, CalendarDays, ClipboardList, GraduationCap, Headset, Home, LogOut, MessageCircle, MessageCircleQuestion, MoreHorizontal, Phone, PlayCircle, Wallet, UserRound } from "lucide-react";
import { LangToggle, useT } from "@/components/i18n";
import type { Dict } from "@/lib/i18n/dict";
import { brand } from "@/content/site";
import { AppName, Logo } from "@/components/ui/logo";
import { NoticeBell } from "./notice-bell";
import { logout } from "@/lib/actions/auth";
import { isOn, type FeatureKey } from "@/lib/features";
import { cn } from "@/lib/utils";

/** Order = how often students need it. Labels come from the dictionary (simple words, EN/HI). Entries with a `feature` show only while it is on in lib/features.ts. */
const allNav: readonly { href: string; key: keyof Dict["nav"]; icon: typeof Home; feature?: FeatureKey; /** false = not in the menu (reached from My profile) but still titles its page */ menu?: boolean }[] = [
  { href: "/student", key: "home", icon: Home },
  { href: "/student/courses", key: "courses", icon: BookOpen },
  { href: "/student/learn", key: "learn", icon: PlayCircle },
  { href: "/student/schedule", key: "schedule", icon: CalendarDays, feature: "live" },
  { href: "/student/assignments", key: "assignments", icon: ClipboardList, feature: "homework" },
  { href: "/student/doubts", key: "doubts", icon: MessageCircleQuestion, menu: false },
  { href: "/student/attendance", key: "attendance", icon: CalendarCheck, feature: "attendance" },
  { href: "/student/payments", key: "payments", icon: Wallet, feature: "fees" },
  { href: "/student/certificate", key: "certificate", icon: GraduationCap, menu: false },
  { href: "/student/profile", key: "profile", icon: UserRound },
];
const onNav = allNav.filter((n) => isOn(n.feature));
/** The menu is the same as the app tabs: Home, Courses, My learning, My profile (plus extras that are switched on). */
export const portalNav = onNav.filter((n) => n.menu !== false);
/** Desktop sidebar only: pages that are not app tabs but students look for (Ask a question, Certificate). */
const sideExtraNav = onNav.filter((n) => n.menu === false);

/** Mobile bottom bar shows four tabs; the rest live under "More". */
const TAB_HREFS = ["/student", "/student/courses", "/student/learn", "/student/schedule", "/student/assignments", "/student/profile"];
const tabNav = portalNav.filter((n) => TAB_HREFS.includes(n.href)).slice(0, 4);
const moreNav = portalNav.filter((n) => !tabNav.includes(n));

const isActive = (path: string | null, href: string) =>
  path !== null && (href === "/student" ? path === href : path.startsWith(href));

/**
 * usePathname() is request-time data on dynamic routes, so it must sit inside <Suspense>.
 * The fallback renders the same UI with no active item, so the shell is still prerendered.
 */
export function WithPath({ children }: { children: (path: string | null) => ReactNode }) {
  return (
    <Suspense fallback={children(null)}>
      <LivePath>{children}</LivePath>
    </Suspense>
  );
}
function LivePath({ children }: { children: (path: string | null) => ReactNode }) {
  return children(usePathname());
}

const digits = (n: string) => n.replace(/\D/g, "");
/** The helpline, or "" until a real number is set (never dial a placeholder). */
const helpline = () => {
  const d = digits(brand.whatsapp);
  return d.length >= 10 && /[1-9]/.test(d) ? d : "";
};

export function Sidebar({ user, extra }: { user: ReactNode; extra?: ReactNode }) {
  const { t } = useT();
  const group = (label: string, items: typeof portalNav, path: string | null, first = false) => (
    <div className={first ? "" : "mt-7"}>
      <div className="px-3 text-xs font-medium text-[var(--nav-faint)]">{label}</div>
      <ul className="mt-2 space-y-0.5">
        {items.map(({ href, key, icon: Icon }) => {
          const active = isActive(path, href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn("relative flex min-h-12 items-center gap-3 rounded-lg px-3 text-[15px] transition-colors", active ? "font-semibold text-[var(--nav-active-fg)]" : "font-medium text-[var(--nav-muted)] hover:bg-[var(--nav-hover)] hover:text-[var(--nav-fg)]")}
              >
                {active && <motion.span layoutId="sidebar-pill" transition={{ type: "spring", stiffness: 400, damping: 34 }} className="rb-nav-pill absolute inset-0 rounded-lg" />}
                <Icon className={cn("relative size-[19px] shrink-0", active && "text-[var(--nav-active-icon)]")} strokeWidth={active ? 2 : 1.75} />
                <span className="relative truncate">{t.nav[key]}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
  return (
    <div className="rb-nav rb-nav-surface hidden border-r border-[var(--nav-border)] bg-[var(--nav-bg)] lg:block">
    <aside className="sticky top-0 flex h-dvh flex-col overflow-hidden px-3 py-4">
      <div className="relative z-10 flex h-full flex-col">
        <Link href="/student" className="flex h-12 items-center gap-2.5 px-2">
          <span className="rb-nav-dark-only"><Logo dark sub={false} /></span>
          <span className="rb-nav-light-only"><Logo sub={false} /></span>
          <AppName name={t.nav.appName} by={t.nav.appBy} />
        </Link>

        <nav className="-mx-1 mt-6 min-h-0 flex-1 overflow-y-auto px-1 pb-2" aria-label="Menu" data-lenis-prevent>
          <WithPath>
            {(path) => (
              <>
                {group(t.nav.menu, portalNav, path, true)}
                {sideExtraNav.length > 0 && group(t.nav.moreMenu, sideExtraNav, path)}
              </>
            )}
          </WithPath>
        </nav>

        {extra}

        <SidebarHelp />

        <div className="mt-3 border-t border-[var(--nav-border)] px-1 pt-3">
          <div className="px-1.5">{user}</div>
          <form action={logout} className="mt-2">
            <button className="flex min-h-11 w-full items-center gap-3 rounded-lg px-2 text-sm font-medium text-[var(--nav-muted)] transition-colors hover:bg-[var(--nav-hover)] hover:text-[var(--nav-fg)]">
              <LogOut className="size-[18px]" strokeWidth={1.75} /> {t.shell.logout}
            </button>
          </form>
        </div>
      </div>
    </aside>
    </div>
  );
}

/** Quiet "Need help?" box at the bottom of the menu: Call and WhatsApp, always in reach. */
function SidebarHelp() {
  const { t } = useT();
  const phone = helpline();
  const btn = "flex min-h-10 min-w-0 items-center gap-2.5 rounded-lg border border-[var(--nav-border)] bg-[var(--nav-bg)] px-3 text-sm font-medium text-[var(--nav-fg)] transition-colors hover:bg-[var(--nav-hover)]";
  return (
    <div className="mt-4 rounded-xl border border-[var(--nav-border)] bg-[var(--nav-card)] p-3" title={phone ? t.shell.helpBody : t.shell.helpBodyAsk}>
      <div className="flex items-center gap-2 px-0.5 text-sm font-semibold text-[var(--nav-fg)]">
        <Headset className="size-4 shrink-0 text-[var(--nav-muted)]" strokeWidth={1.75} /> {t.shell.help}
      </div>
      <div className="mt-2.5 grid gap-1.5">
        {phone ? (
          <>
            <a href={`tel:+${phone}`} className={btn}>
              <Phone className="size-4 shrink-0 text-[var(--nav-muted)]" strokeWidth={1.75} /> <span className="truncate">{t.shell.call}</span>
            </a>
            <a href={`https://wa.me/${phone}`} target="_blank" rel="noreferrer" className={btn}>
              <MessageCircle className="size-4 shrink-0 text-emerald-600" strokeWidth={1.75} /> <span className="truncate">{t.shell.whatsapp}</span>
            </a>
          </>
        ) : (
          <Link href="/student/doubts" className={btn}>
            <MessageCircleQuestion className="size-4 shrink-0 text-[var(--nav-muted)]" strokeWidth={1.75} /> <span className="truncate">{t.nav.doubts}</span>
          </Link>
        )}
      </div>
    </div>
  );
}

/**
 * Floating "Help" button (bottom-right, above the phone tab bar). One tap opens
 * big Call / WhatsApp buttons so a student can always reach a human.
 */
export function HelpButton({ inline = false }: { inline?: boolean }) {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const phone = helpline();
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    // A click or tap anywhere outside the Help button and its box closes it. (A full-screen backdrop can't do
    // this in the top bar: its backdrop blur traps fixed children inside the bar.)
    const onDown = (e: PointerEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [open]);

  return (
    <>
      <AnimatePresence>
        {open && !inline && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} aria-hidden className="pointer-events-none fixed inset-0 z-[55] bg-ink-950/25" />
        )}
      </AnimatePresence>
      <div ref={boxRef} className={inline ? "relative hidden lg:block" : "fixed bottom-[5.5rem] right-4 z-[56] flex flex-col items-end gap-3 lg:hidden"}>
        <AnimatePresence>
          {open && (
            <motion.div
              role="dialog"
              aria-label={t.shell.help}
              initial={{ opacity: 0, y: inline ? -6 : 12, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: inline ? -6 : 12, scale: 0.97 }}
              transition={{ type: "spring", stiffness: 420, damping: 32 }}
              className={cn(
                "w-[min(21rem,calc(100vw-2rem))] overflow-hidden rounded-xl border border-line bg-surface p-5 text-fg shadow-[0_16px_40px_-16px_rgb(17_17_19/0.25)]",
                inline ? "absolute right-0 top-[calc(100%+10px)] z-[56] origin-top-right" : "relative origin-bottom-right",
              )}
              data-help-card
            >
              <div className="flex items-start gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-lg border border-line text-fg-muted">
                  <Headset className="size-5" strokeWidth={1.75} />
                </span>
                <div className="min-w-0">
                  <div className="text-base font-semibold leading-tight">{t.shell.help}</div>
                  <p className="mt-1 text-sm leading-snug text-fg-muted">{phone ? t.shell.helpBody : t.shell.helpBodyAsk}</p>
                </div>
              </div>
              {phone ? <div className="mt-4 grid gap-2">
                <a href={`tel:+${phone}`} className="flex min-h-12 items-center justify-center gap-2 rounded-lg bg-bean-600 text-base font-semibold text-white transition-colors hover:bg-bean-700">
                  <Phone className="size-5" /> {t.shell.call}
                </a>
                <a href={`https://wa.me/${phone}`} target="_blank" rel="noreferrer" className="flex min-h-12 items-center justify-center gap-2 rounded-lg border border-line-strong text-base font-semibold text-fg transition-colors hover:bg-surface-2">
                  <MessageCircle className="size-5 text-emerald-600" /> {t.shell.whatsapp}
                </a>
              </div> : null}
              <Link
                href="/student/doubts"
                onClick={() => setOpen(false)}
                className="mt-3 flex min-h-14 items-center gap-3 rounded-lg border border-line px-3.5 transition-colors hover:bg-surface-2"
              >
                <MessageCircleQuestion className="size-5 shrink-0 text-fg-muted" strokeWidth={1.75} />
                <span className="min-w-0 flex-1 leading-tight">
                  <span className="block text-[15px] font-semibold">{t.nav.doubts}</span>
                  <span className="block truncate text-xs text-fg-muted">{t.home.quick.doubts}</span>
                </span>
                <ChevronRight className="size-4 shrink-0 text-fg-muted" />
              </Link>
            </motion.div>
          )}
        </AnimatePresence>
        <motion.button
          whileTap={{ scale: 0.96 }}
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-haspopup="dialog"
          className={cn(
            "flex items-center gap-2 rounded-full border font-semibold transition-[background-color,border-color,box-shadow]",
            inline
              ? cn("h-11 rounded-lg pl-3.5 pr-3 text-[15px] font-medium", open ? "border-line-strong bg-surface-2 text-fg" : "border-line bg-surface text-fg hover:bg-surface-2")
              : cn("min-h-12 px-4 text-base shadow-[0_4px_14px_-6px_rgb(17_17_19/0.25)]", open ? "border-ink-900 bg-ink-900 text-white" : "border-line bg-surface text-fg hover:bg-surface-2"),
          )}
        >
          <Headset className={cn("size-[18px]", !(open && !inline) && "text-fg-muted")} strokeWidth={1.75} />
          {inline ? t.shell.helpBtn : open ? t.common.close : t.shell.helpBtn}
          {inline && <ChevronDown className={cn("size-4 text-fg-muted transition-transform duration-200", open && "rotate-180")} />}
        </motion.button>
      </div>
    </>
  );
}

export function MobileTabBar() {
  const { t } = useT();
  const [more, setMore] = useState(false);
  // px-1 + centred, slightly smaller labels keep "My classes" / Hindi labels inside the pill on 360px phones
  const item = "relative flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 rounded-lg px-1 py-2 text-[11px] font-medium leading-tight min-[400px]:text-xs";
  return (
    <>
      <AnimatePresence>
        {more && (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setMore(false)} className="fixed inset-0 z-[57] bg-ink-950/30 lg:hidden" />
            <motion.div
              initial={{ y: "110%" }}
              animate={{ y: 0 }}
              exit={{ y: "110%" }}
              transition={{ type: "spring", stiffness: 380, damping: 36 }}
              className="fixed inset-x-0 bottom-0 z-[58] rounded-t-2xl border-t border-line bg-surface px-3 pt-3 shadow-[0_-8px_30px_-12px_rgb(17_17_20/0.2)] lg:hidden" style={{ paddingBottom: "calc(4.5rem + env(safe-area-inset-bottom))" }}
            >
              <WithPath>
                {(path) =>
                  moreNav.map(({ href, key, icon: Icon }) => (
                    <Link key={href} href={href} onClick={() => setMore(false)} className={cn("flex min-h-14 items-center gap-3 rounded-lg px-4 text-base", isActive(path, href) ? "bg-surface-2 font-semibold text-fg" : "font-medium text-fg hover:bg-surface-2")}>
                      <Icon className={cn("size-5", isActive(path, href) ? "text-bean-600" : "text-fg-muted")} strokeWidth={1.75} /> {t.nav[key]}
                    </Link>
                  ))
                }
              </WithPath>
              <div className="p-2">
                <LangToggle className="w-full justify-center" />
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
      <nav className="rb-tabbar fixed inset-x-0 bottom-0 z-[59] rb-nav-surface border-t border-[var(--nav-border)] bg-[var(--nav-bg)] px-1.5 pt-1.5 lg:hidden" style={{ paddingBottom: "max(0.375rem, env(safe-area-inset-bottom))" }}>
        <ul className={cn("grid", moreNav.length > 0 ? "grid-cols-5" : "grid-cols-4")}>
          <WithPath>
            {(path) => {
              const moreActive = moreNav.some((n) => isActive(path, n.href));
              return (
                <>
                  {tabNav.map(({ href, key, icon: Icon }) => {
                    const active = isActive(path, href) && !more;
                    return (
                      <li key={href}>
                        <Link href={href} onClick={() => setMore(false)} className={item}>
                          {active && <motion.span layoutId="tab-pill" transition={{ type: "spring", stiffness: 500, damping: 40 }} className="rb-nav-pill absolute inset-0 rounded-lg" />}
                          <Icon className={cn("relative size-[22px] transition-colors", active ? "text-[var(--nav-active-icon)]" : "text-[var(--nav-muted)]")} strokeWidth={active ? 2 : 1.75} />
                          <span className={cn("relative max-w-full text-center transition-colors", active ? "font-semibold text-[var(--nav-active-fg)]" : "text-[var(--nav-muted)]")}>{t.nav[key]}</span>
                        </Link>
                      </li>
                    );
                  })}
                  {moreNav.length > 0 && (
                  <li>
                    <button onClick={() => setMore((m) => !m)} aria-expanded={more} className={cn(item, "w-full")}>
                      {(more || moreActive) && <motion.span layoutId="tab-pill" transition={{ type: "spring", stiffness: 500, damping: 40 }} className="rb-nav-pill absolute inset-0 rounded-lg" />}
                      <MoreHorizontal className={cn("relative size-[22px]", more || moreActive ? "text-[var(--nav-active-icon)]" : "text-[var(--nav-muted)]")} />
                      <span className={cn("relative max-w-full text-center", more || moreActive ? "font-semibold text-[var(--nav-active-fg)]" : "text-[var(--nav-muted)]")}>{t.nav.more}</span>
                    </button>
                  </li>
                  )}
                </>
              );
            }}
          </WithPath>
        </ul>
      </nav>
    </>
  );
}

/** `tools` (e.g. the colour picker) shows from tablet width up; phones get it on the profile page. */
export function Topbar({ user, userWide, extra, tools }: { user?: ReactNode; userWide?: ReactNode; extra?: ReactNode; tools?: ReactNode }) {
  const { t } = useT();
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-surface/95 backdrop-blur-md">
      <div className="flex h-16 w-full items-center gap-3 px-4 sm:px-6 lg:px-8">
        <Link href="/student" className="lg:hidden">
          <Logo sub={false} imgClassName="h-9" />
        </Link>
        <WithPath>
          {(path) => {
            const n = [...onNav].reverse().find((x) => isActive(path, x.href));
            const Icon = path?.startsWith("/student/class") ? CalendarDays : (n?.icon ?? Home);
            const label = path?.startsWith("/student/class") ? t.shell.liveClass : path?.startsWith("/student/notices") ? t.home.announcements : n ? t.nav[n.key] : "";
            return (
              <div className="flex min-w-0 items-center gap-2.5">
                <Icon className="hidden size-[18px] shrink-0 text-fg-muted lg:block" strokeWidth={1.75} />
                <span className="hidden text-[15px] text-fg-muted lg:inline">{t.nav.appName}</span>
                <span className="hidden text-fg-muted/60 lg:inline" aria-hidden>/</span>
                <span className="font-display truncate text-[15px] font-semibold text-fg">{label}</span>
              </div>
            );
          }}
        </WithPath>
        <div className="ml-auto flex shrink-0 items-center gap-2.5">
          {tools && <div className="hidden sm:block">{tools}</div>}
          <LangToggle className="hidden sm:inline-flex" />
          <HelpButton inline />
          <NoticeBell />
          <div className="lg:hidden">{extra}</div>
          {/* phones and tablets: the avatar only (the sidebar user card is hidden there) */}
          {user && <div className="lg:hidden">{user}</div>}
          {userWide && <div className="ml-1 hidden border-l border-line pl-3.5 lg:block">{userWide}</div>}
        </div>
      </div>
    </header>
  );
}

/** Wrap each portal page so route changes cross-fade with a soft slide (React ViewTransition). */
export function PageTransition({ children }: { children: ReactNode }) {
  return (
    <ViewTransition enter="page-slide" exit="page-slide" default="none">
      <div>{children}</div>
    </ViewTransition>
  );
}

/** Current time, ticking. `null` until mounted so server and client markup match. */
export function useNow(intervalMs = 1000): number | null {
  const subscribe = useCallback(
    (onTick: () => void) => {
      const t = setInterval(onTick, intervalMs);
      return () => clearInterval(t);
    },
    [intervalMs],
  );
  // Snapshot is bucketed to the interval so it stays stable between ticks.
  return useSyncExternalStore(
    subscribe,
    () => Math.floor(Date.now() / intervalMs) * intervalMs,
    () => null,
  );
}

export function Greeting({ name }: { name: string }) {
  const now = useNow(60_000);
  const h = now ? Number(new Intl.DateTimeFormat("en-IN", { hour: "numeric", hour12: false, timeZone: "Asia/Kolkata" }).format(now)) : null;
  const { t } = useT();
  const word = h === null ? t.greet.hello : h < 12 ? t.greet.morning : h < 17 ? t.greet.afternoon : t.greet.evening;
  return (
    <>
      {word}, {name.split(" ")[0]}
    </>
  );
}
