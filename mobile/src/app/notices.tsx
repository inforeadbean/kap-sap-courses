import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/icon';
import { TabPage } from '@/components/kap';
import { Async, PageTitle, ShowMore } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { brand, font, cardSurface, isGlass } from '@/lib/brand';
import { useFmt, useT } from '@/lib/i18n';
import { noticeHref, noticeIcon } from '@/lib/notice-link';
import { storage } from '@/lib/storage';
import type { Announcement } from '@/lib/types';
import { markNoticesSeen } from '@/lib/unread';
import { useApi, useReloadOnFocus } from '@/lib/use-api';

const STEP = 6;
const SEEN_KEY = 'rb_notices_seen';
const DAY = 86_400_000;

/**
 * Notices from the team (the bell in the top bar), redesigned Dec 8: important ones pinned on top, the rest grouped
 * Today / This week / Earlier, each with an icon and a red "New" dot until it has been seen once on this phone.
 * Long notices show three lines; a tap opens the rest.
 */
export default function Notices() {
  const { t } = useT();
  const A = t.app;
  const { session } = useAuth();
  const news = useApi<Announcement[]>('/my/announcements');
  const [limit, setLimit] = useState(STEP);
  // When this phone last opened Notices: anything newer is "New". Saved after the list has been shown.
  const [seenAt, setSeenAt] = useState<number | null>(null);
  useEffect(() => {
    let alive = true;
    storage
      .get(SEEN_KEY)
      .then((v) => alive && setSeenAt(Number(v) || 0))
      .catch(() => alive && setSeenAt(0));
    return () => {
      alive = false;
    };
  }, []);
  useEffect(() => {
    if (!news.data) return;
    void storage.set(SEEN_KEY, String(Date.now())).catch(() => {});
    void markNoticesSeen(session?.token);
  }, [news.data, session?.token]);
  useReloadOnFocus(news.reload);

  const all = [...(news.data ?? [])].sort((a, b) => Number(b.pinned) - Number(a.pinned) || +new Date(b.createdAt) - +new Date(a.createdAt));
  const shown = all.slice(0, limit);
  // The clock is read once when the screen opens (render stays pure)
  const [{ now, startOfToday }] = useState(() => {
    const n = Date.now();
    return { now: n, startOfToday: new Date(new Date(n).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }) + 'T00:00:00+05:30').getTime() };
  });
  const group = (a: Announcement) => (a.pinned ? 'pinned' : +new Date(a.createdAt) >= startOfToday ? 'today' : now - +new Date(a.createdAt) < 7 * DAY ? 'week' : 'earlier');
  const groups = (['pinned', 'today', 'week', 'earlier'] as const)
    .map((g) => ({ g, items: shown.filter((a) => group(a) === g) }))
    .filter((x) => x.items.length);
  const label = { pinned: t.home.pinned, today: A.today, week: A.thisWeek, earlier: A.earlier };

  return (
    <TabPage back onRefresh={news.reload}>
      <PageTitle title={t.home.announcements} sub={t.profile.noticesSub} />
      <Async loading={news.loading} error={news.error} onRetry={news.reload}>
        {all.length === 0 ? (
          <View style={styles.empty}>
            <View style={styles.emptyIcon}>
              <Icon name="notifications-outline" size={26} color={brand.accent} />
            </View>
            <Text style={styles.none}>{t.home.noNotices}</Text>
          </View>
        ) : null}
        {groups.map(({ g, items }) => (
          <View key={g} style={{ gap: 10 }}>
            <Text style={styles.groupTitle}>{label[g]}</Text>
            {items.map((a) => (
              <Notice key={a.id} a={a} isNew={seenAt !== null && +new Date(a.createdAt) > seenAt} />
            ))}
          </View>
        ))}
        <ShowMore shown={limit} total={all.length} step={STEP} onChange={setLimit} moreLabel={t.common.showMore} lessLabel={t.common.showLess} />
      </Async>
    </TabPage>
  );
}

function Notice({ a, isNew }: { a: Announcement; isNew: boolean }) {
  const { t } = useT();
  const { fmtDate } = useFmt();
  const [open, setOpen] = useState(false);
  const long = a.body.length > 160;
  const href = noticeHref(a.link);
  return (
    <Pressable accessibilityRole="button" disabled={!long && !href} onPress={() => (href ? router.push(href) : setOpen((o) => !o))} style={[styles.card, a.pinned && styles.pinned]}>
      <View style={[styles.icon, a.pinned && styles.iconPinned]}>
        <Icon name={a.pinned ? 'pin' : noticeIcon(a.link)} size={19} color={a.pinned ? '#fff' : brand.accent} />
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
        <View style={styles.head}>
          <Text style={styles.title}>{a.title}</Text>
          {isNew ? (
            <View style={styles.newPill}>
              <View style={styles.newDot} />
              <Text style={styles.newText}>{t.app.newLabel}</Text>
            </View>
          ) : null}
        </View>
        <Text style={styles.body} numberOfLines={open || href ? undefined : 3}>
          {a.body}
        </Text>
        <View style={styles.foot}>
          <Text style={styles.date}>{fmtDate(a.createdAt)}</Text>
          {href ? <Text style={styles.more}>{t.common.open}</Text> : long ? <Text style={styles.more}>{open ? t.common.showLess : t.app.readMore}</Text> : null}
        </View>
      </View>
    </Pressable>
  );
}

const tint = isGlass ? 'rgba(227,38,47,0.08)' : brand.tint;

const styles = StyleSheet.create({
  groupTitle: { fontFamily: font.bold, fontSize: 13, letterSpacing: 0.6, textTransform: 'uppercase', color: brand.muted, marginLeft: 6, marginTop: 4 },
  empty: { ...cardSurface, alignItems: 'center', gap: 10, paddingVertical: 28, paddingHorizontal: 20 },
  emptyIcon: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', backgroundColor: tint },
  none: { fontFamily: font.medium, fontSize: 15.5, color: brand.muted, textAlign: 'center' },
  card: { ...cardSurface, flexDirection: 'row', gap: 12, padding: 14 },
  pinned: { borderColor: 'rgba(227,38,47,0.35)' },
  icon: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: tint },
  iconPinned: { backgroundColor: brand.accent },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  title: { flex: 1, fontFamily: font.bold, fontSize: 16.5, lineHeight: 22, color: brand.ink },
  newPill: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 22, paddingHorizontal: 8, borderRadius: 999, backgroundColor: tint, marginTop: 1 },
  newDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: brand.accent },
  newText: { fontFamily: font.bold, fontSize: 11.5, color: brand.accent },
  body: { fontFamily: font.regular, fontSize: 15, lineHeight: 22, color: brand.muted },
  foot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 2 },
  date: { fontFamily: font.medium, fontSize: 12.5, color: brand.placeholder },
  more: { fontFamily: font.bold, fontSize: 13, color: brand.accent },
});
