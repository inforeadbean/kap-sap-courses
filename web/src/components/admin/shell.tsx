"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useState, type ReactNode } from "react";
import { ArrowUpRight, BarChart3, Bell, BookOpen, CalendarRange, ClipboardList, CreditCard, GraduationCap, Inbox, KeyRound, Layers, LayoutDashboard, LogOut, Menu, MessageCircleQuestion, X } from "lucide-react";
import { AppName, Logo } from "@/components/ui/logo";
import { WithPath } from "@/components/portal/shell";
import { logout } from "@/lib/actions/auth";
import { AccentPicker } from "@/components/theme/accent-picker";
import { isOn, type FeatureKey } from "@/lib/features";
import { cn } from "@/lib/utils";

type NavItem = { href: string; label: string; icon: typeof LayoutDashboard; feature?: FeatureKey; group: "main" | "content" };
const allAdminNav: readonly NavItem[] = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard, group: "main" },
  { href: "/admin/analytics", label: "Analytics", icon: BarChart3, group: "main" },
  { href: "/admin/leads", label: "Leads", icon: Inbox, group: "main" },
  { href: "/admin/requests", label: "Course requests", icon: KeyRound, group: "main" },
  { href: "/admin/students", label: "Students", icon: GraduationCap, group: "main" },
  { href: "/admin/notices", label: "Notifications", icon: Bell, group: "main" },
  { href: "/admin/payments", label: "Payments", icon: CreditCard, feature: "fees", group: "main" },
  { href: "/admin/courses", label: "Course content", icon: BookOpen, group: "content" },
  { href: "/admin/batches", label: "Programs & batches", icon: Layers, group: "content" },
  { href: "/admin/doubts", label: "Questions", icon: MessageCircleQuestion, group: "content" },
  { href: "/admin/sessions", label: "Classes (Zoom)", icon: CalendarRange, feature: "live", group: "content" },
  { href: "/admin/assignments", label: "Assignments", icon: ClipboardList, feature: "homework", group: "content" },
];
/** Entries with a `feature` show only while it is on in lib/features.ts. */
export const adminNav = allAdminNav.filter((n) => isOn(n.feature));
const GROUPS: { key: NavItem["group"]; label: string }[] = [
  { key: "main", label: "Business" },
  { key: "content", label: "Teaching" },
];

const isActive = (path: string | null, href: string) => path !== null && (href === "/admin" ? path === href : path.startsWith(href));

function NavLinks({ onNavigate, badges }: { onNavigate?: () => void; badges?: Partial<Record<string, ReactNode>> }) {
  return (
    <WithPath>
      {(path) => (
        <>
          {GROUPS.map((g, gi) => (
            <div key={g.key} className={gi ? "mt-6" : ""}>
              <div className="px-3 text-xs font-medium text-[var(--nav-faint)]">{g.label}</div>
              <ul className="mt-1.5 space-y-0.5">
                {adminNav
                  .filter((n) => n.group === g.key)
                  .map(({ href, label, icon: Icon }) => {
                    const active = isActive(path, href);
                    return (
                      <li key={href}>
                        <Link
                          href={href}
                          onClick={onNavigate}
                          aria-current={active ? "page" : undefined}
                          className={cn("relative flex h-10 items-center gap-3 rounded-lg px-3 text-sm transition-colors", active ? "font-semibold text-[var(--nav-active-fg)]" : "font-medium text-[var(--nav-muted)] hover:bg-[var(--nav-hover)] hover:text-[var(--nav-fg)]")}
                        >
                          {active && <motion.span layoutId={onNavigate ? "admin-pill-m" : "admin-pill"} transition={{ type: "spring", stiffness: 400, damping: 34 }} className="rb-nav-pill absolute inset-0 rounded-lg" />}
                          <Icon className={cn("relative size-[18px] shrink-0", active && "text-[var(--nav-active-icon)]")} strokeWidth={active ? 2 : 1.75} />
                          <span className="relative truncate">{label}</span>
                          {badges?.[href]}
                        </Link>
                      </li>
                    );
                  })}
              </ul>
            </div>
          ))}
        </>
      )}
    </WithPath>
  );
}

function SidebarBody({ user, onNavigate, badges }: { user: ReactNode; onNavigate?: () => void; badges?: Partial<Record<string, ReactNode>> }) {
  return (
    <>
      <Link href="/admin" onClick={onNavigate} className="flex h-12 items-center gap-2.5 px-2">
        <span className="rb-nav-dark-only"><Logo dark sub={false} /></span>
        <span className="rb-nav-light-only"><Logo sub={false} /></span>
        <AppName name="Kitchen Auto Pilot" by="Admin console" />
      </Link>
      <nav className="-mx-1 mt-6 min-h-0 flex-1 overflow-y-auto px-1" aria-label="Admin menu" data-lenis-prevent>
        <NavLinks onNavigate={onNavigate} badges={badges} />
      </nav>
      <Link href="/student" className="group mt-4 flex h-10 items-center gap-3 rounded-lg border border-[var(--nav-border)] px-3 text-sm font-medium text-[var(--nav-muted)] transition-colors hover:bg-[var(--nav-hover)] hover:text-[var(--nav-fg)]">
        <GraduationCap className="size-[18px]" strokeWidth={1.75} />
        Open student portal
        <ArrowUpRight className="ml-auto size-4 opacity-60 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
      </Link>
      <div className="mt-3 border-t border-[var(--nav-border)] px-1 pt-3">
        <div className="px-1.5">{user}</div>
        <form action={logout} className="mt-2">
          <input type="hidden" name="to" value="/admin/login" />
          <button className="flex h-10 w-full items-center gap-3 rounded-lg px-2 text-sm font-medium text-[var(--nav-muted)] transition-colors hover:bg-[var(--nav-hover)] hover:text-[var(--nav-fg)]">
            <LogOut className="size-[18px]" strokeWidth={1.75} /> Log out
          </button>
        </form>
      </div>
    </>
  );
}

/** Full-height column (so the menu colour and border always reach the bottom) with a sticky menu inside. */
export function AdminSidebar({ user, badges }: { user: ReactNode; badges?: Partial<Record<string, ReactNode>> }) {
  return (
    <div className="rb-nav rb-nav-surface hidden border-r border-[var(--nav-border)] bg-[var(--nav-bg)] lg:block">
      <aside className="sticky top-0 flex h-dvh flex-col px-3 py-4">
        <SidebarBody user={user} badges={badges} />
      </aside>
    </div>
  );
}

/** Top bar: where you are (breadcrumb), the colour picker; the menu button on phones. */
export function AdminTopbar({ user, mobileUser, badges }: { user: ReactNode; mobileUser: ReactNode; badges?: Partial<Record<string, ReactNode>> }) {
  const [open, setOpen] = useState(false);
  void user; // the sidebar shows who is signed in on desktop
  return (
    <>
      <header className="sticky top-0 z-30 border-b border-line bg-surface/95 backdrop-blur-md">
        <div className="flex h-14 items-center gap-3 px-4 sm:px-6 lg:px-8">
          <button onClick={() => setOpen(true)} className="grid size-9 place-items-center rounded-lg border border-line bg-surface lg:hidden" aria-label="Open menu">
            <Menu className="size-[18px]" />
          </button>
          <WithPath>
            {(path) => {
              const n = [...adminNav].reverse().find((x) => isActive(path, x.href));
              const Icon = n?.icon ?? LayoutDashboard;
              return (
                <div className="flex min-w-0 items-center gap-2 text-sm">
                  <Icon className="hidden size-4 shrink-0 text-fg-muted sm:block" strokeWidth={1.75} />
                  <span className="hidden text-fg-muted sm:inline">Admin</span>
                  <span className="hidden text-fg-muted/60 sm:inline" aria-hidden>/</span>
                  <span className="truncate font-semibold text-fg">{n?.label ?? "Overview"}</span>
                </div>
              );
            }}
          </WithPath>
          <div className="ml-auto flex items-center gap-2">
            <AccentPicker />
          </div>
        </div>
      </header>

      <AnimatePresence>
        {open && (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)} className="fixed inset-0 z-50 bg-ink-950/40 lg:hidden" />
            <motion.aside
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", stiffness: 320, damping: 34 }}
              className="rb-nav rb-nav-surface fixed inset-y-0 left-0 z-50 flex w-[280px] flex-col border-r border-[var(--nav-border)] bg-[var(--nav-bg)] px-3 py-4 lg:hidden"
            >
              <button onClick={() => setOpen(false)} className="absolute right-3 top-5 grid size-9 place-items-center rounded-lg text-[var(--nav-muted)] hover:bg-[var(--nav-hover)]" aria-label="Close menu">
                <X className="size-4" />
              </button>
              <SidebarBody user={mobileUser} badges={badges} onNavigate={() => setOpen(false)} />
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
