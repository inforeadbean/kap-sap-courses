"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Bell } from "lucide-react";
import { useT } from "@/components/i18n";

/** Sent by the notifications page once everything on it counts as seen. */
export const NOTICES_SEEN = "rb-notices-seen";

/** The bell in the top bar with the number of new notifications: checked on load, every minute and on coming back to the tab. */
export function NoticeBell() {
  const { t } = useT();
  const [n, setN] = useState(0);
  const check = useCallback(async () => {
    if (document.visibilityState !== "visible") return;
    const res = await fetch("/student/notices/unread").catch(() => null);
    if (res?.ok) setN(((await res.json().catch(() => null)) as { count?: number } | null)?.count ?? 0);
  }, []);
  useEffect(() => {
    const clear = () => setN(0);
    const first = setTimeout(check, 0);
    const timer = setInterval(check, 60_000);
    document.addEventListener("visibilitychange", check);
    window.addEventListener(NOTICES_SEEN, clear);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener(NOTICES_SEEN, clear);
    };
  }, [check]);
  return (
    <Link
      href="/student/notices"
      aria-label={n ? `${t.home.announcements}, ${t.home.unread(n)}` : t.home.announcements}
      className="relative grid size-12 shrink-0 place-items-center rounded-lg border border-line bg-surface text-fg transition-colors hover:bg-surface-2"
    >
      <Bell className="size-5" strokeWidth={1.75} />
      {n > 0 && (
        <span className="absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-bean-600 px-1 text-xs font-bold tabular-nums text-white ring-2 ring-surface">{n > 9 ? "9+" : n}</span>
      )}
    </Link>
  );
}
