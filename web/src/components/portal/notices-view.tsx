"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Bell, ChevronRight, Lock, LockOpen, Megaphone, MessageCircle, Pin, PlayCircle, Video, type LucideIcon } from "lucide-react";
import { useFmt, useT } from "@/components/i18n";
import { markNoticesSeen } from "@/lib/actions/student";
import { noticeHref } from "@/lib/notice-links";
import type { Announcement } from "@/lib/types";
import { cn } from "@/lib/utils";
import { NOTICES_SEEN } from "./notice-bell";
import { EmptyState, PageHeader, ShowMore, card } from "./ui";

const STEP = 12;
const icons: Record<string, LucideIcon> = { course: LockOpen, "course-info": Lock, lesson: PlayCircle, classes: Video, doubts: MessageCircle, "admin-doubts": MessageCircle };

/** Everything under the bell: approvals, answers, classes and the team's own news. Opening it marks all as seen. */
export function NoticesView({ items }: { items: Announcement[] }) {
  const { t } = useT();
  const { fmtDayLong, fmtTime } = useFmt();
  const [shown, setShown] = useState(STEP);
  useEffect(() => {
    void markNoticesSeen().then(() => window.dispatchEvent(new Event(NOTICES_SEEN)));
  }, [items]);

  return (
    <div className="space-y-6">
      <PageHeader title={t.home.announcements} sub={t.profile.noticesSub} />
      {items.length === 0 ? (
        <EmptyState icon={Bell} title={t.home.noNotices} />
      ) : (
        <ul className="space-y-3">
          {items.slice(0, shown).map((a) => {
            const href = noticeHref(a.link);
            const Icon = a.pinned ? Pin : (icons[(a.link ?? "").split(":")[0]] ?? Megaphone);
            const body = (
              <>
                <span className={cn("grid size-11 shrink-0 place-items-center rounded-lg", a.pinned ? "bg-bean-600 text-white" : "bg-surface-2 text-fg")}>
                  <Icon className="size-5" strokeWidth={1.75} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block break-words text-base font-semibold leading-snug text-fg">{a.title}</span>
                  <span className="mt-1 block whitespace-pre-line break-words text-base leading-relaxed text-fg-muted">{a.body}</span>
                  <time dateTime={a.createdAt} className="mt-1.5 block text-sm text-fg-muted">
                    {fmtDayLong(a.createdAt)} · {fmtTime(a.createdAt)}
                  </time>
                </span>
                {href && <ChevronRight className="size-5 shrink-0 self-center text-fg-muted" aria-hidden />}
              </>
            );
            const box = cn(card, "flex items-start gap-3.5 p-4 sm:p-5");
            return <li key={a.id}>{href ? <Link href={href} className={cn(box, "transition-colors hover:border-line-strong")}>{body}</Link> : <div className={box}>{body}</div>}</li>;
          })}
        </ul>
      )}
      <ShowMore shown={shown} total={items.length} step={STEP} onChange={setShown} moreLabel={t.common.showMore} lessLabel={t.common.showLess} />
    </div>
  );
}
