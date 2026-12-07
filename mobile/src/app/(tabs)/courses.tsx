import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/icon';
import { TabPage } from '@/components/kap';
import { Async, Bar, PageTitle, SearchBox, Segmented, ShowMore } from '@/components/ui';
import { assetUrl } from '@/lib/assets';
import { brand, font } from '@/lib/brand';
import { clock, DEFAULT_COVER, matches, useMyCourses } from '@/lib/courses';
import { rupees } from '@/lib/format';
import type { FeaturedCourse } from '@/lib/home';
import { useT } from '@/lib/i18n';
import { useApi } from '@/lib/use-api';

type Pane = 'all' | 'mine' | 'shop';
type State = 'progress' | 'new' | 'finished' | 'shop';
type Progress = { done: number; total: number; started: boolean; coach: string | null };

/**
 * The Courses tab, same as the website's "B · Simple list" (picked Dec 4): tabs All / My courses / Not bought,
 * a search box once there are more than 4 courses, "Your program" then "Self-paced courses" (carrying on, not
 * started, finished, then the ones for sale; 8 at a time). Each row: photo, name, one line, facts, then the
 * progress with one button, or the price with View details when it is not bought.
 */
export default function Courses() {
  const { t } = useT();
  const T = t.courses;
  const home = useApi<{ featured: FeaturedCourse[] }>('/home');
  const mine = useMyCourses();
  const [pane, setPane] = useState<Pane>('all');
  const [q, setQ] = useState('');
  const STEP = 8;
  const [limit, setLimit] = useState(STEP);
  const reset = () => setLimit(STEP);

  const catalog = home.data?.featured ?? [];
  const progress: Record<string, Progress> = {};
  for (const c of mine.courses) {
    const lessons = c.modules.flatMap((m) => m.lessons);
    progress[c.slug] = { done: lessons.filter((l) => l.completed).length, total: lessons.length, started: lessons.some((l) => l.watchedSec > 0), coach: c.coach?.name ?? null };
  }

  const inPane = (c: FeaturedCourse) => pane === 'all' || (pane === 'mine' ? c.owned : !c.owned);
  const shown = catalog.filter((c) => inPane(c) && matches(q, c.title, c.tagline));
  const counts = { all: catalog.length, mine: catalog.filter((c) => c.owned).length, shop: catalog.filter((c) => !c.owned).length };
  const programs = shown.filter((c) => c.kind === 'program');
  const rank = (c: FeaturedCourse) => {
    const p = progress[c.slug];
    if (!c.owned) return 3;
    if (p && p.total > 0 && p.done >= p.total) return 2;
    return p && (p.done > 0 || p.started) ? 0 : 1;
  };
  const shorts = shown.filter((c) => c.kind !== 'program').sort((a, b) => rank(a) - rank(b));

  const reload = async () => {
    await Promise.all([home.reload(), mine.reload()]);
  };

  return (
    <TabPage onRefresh={reload}>
      <PageTitle title={T.title} sub={T.sub} />
      <Segmented
        value={pane}
        onChange={(p) => {
          setPane(p);
          reset();
        }}
        options={[
          { value: 'all', label: T.allTab, count: counts.all },
          { value: 'mine', label: T.mine, count: counts.mine },
          ...(counts.shop > 0 ? [{ value: 'shop' as const, label: T.notBoughtTab, count: counts.shop }] : []),
        ]}
      />
      {catalog.length > 4 ? (
        <SearchBox
          value={q}
          onChange={(v) => {
            setQ(v);
            reset();
          }}
          placeholder={T.searchPh}
        />
      ) : null}

      <Async loading={home.loading} error={home.error} onRetry={reload}>
        {programs.length > 0 ? <Group title={T.groupProgram} items={programs} progress={progress} /> : null}
        {shorts.length > 0 ? <Group title={T.groupShort} items={shorts.slice(0, limit)} count={shorts.length} progress={progress} /> : null}
        <ShowMore shown={limit} total={shorts.length} step={STEP} onChange={setLimit} moreLabel={t.common.showMore} lessLabel={t.common.showLess} />
        {shown.length === 0 ? <Text style={styles.none}>{q ? t.common.noMatch : T.noMine}</Text> : null}
      </Async>
    </TabPage>
  );
}

function Group({ title, items, count, progress }: { title: string; items: FeaturedCourse[]; count?: number; progress: Record<string, Progress> }) {
  return (
    <View style={{ gap: 10 }}>
      <Text style={styles.groupTitle} accessibilityRole="header">
        {title} <Text style={styles.groupCount}>{count ?? items.length}</Text>
      </Text>
      <View style={styles.list}>
        {items.map((c, i) => (
          <View key={c.slug} style={i > 0 ? styles.divider : undefined}>
            <CourseRow c={c} p={progress[c.slug]} />
          </View>
        ))}
      </View>
    </View>
  );
}

/** One course as a row: photo · name and facts, then the progress (or price) and one button. */
function CourseRow({ c, p }: { c: FeaturedCourse; p?: Progress }) {
  const { t } = useT();
  const T = t.courses;
  const pct = p && p.total ? Math.round((p.done / p.total) * 100) : 0;
  const state: State = !c.owned ? 'shop' : p && p.total > 0 && p.done >= p.total ? 'finished' : p && (p.done > 0 || p.started) ? 'progress' : 'new';
  const kind = c.kind === 'program' ? `${T.program}${c.durationWeeks ? ` · ${T.weeks(c.durationWeeks)}` : ''}` : T.selfPaced;
  const facts = [kind, p?.coach, T.videos(c.lessons, clock(c.durationSec))].filter(Boolean).join('  ·  ');
  const open = () => router.push(state === 'shop' ? `/course-info/${c.slug}` : `/course/${c.slug}`);
  const photo = c.coverUrl ?? assetUrl(DEFAULT_COVER);

  return (
    <View style={styles.row}>
      <Pressable accessibilityRole="button" accessibilityLabel={c.title} onPress={open} style={styles.top}>
        <View style={styles.photo}>{photo ? <Image source={{ uri: photo }} contentFit="cover" style={StyleSheet.absoluteFill} transition={200} /> : null}</View>
        <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
          <Text style={styles.title} numberOfLines={2}>
            {c.title}
          </Text>
          <Text style={styles.facts}>{facts}</Text>
          {state === 'shop' && c.nextBatch ? <Text style={styles.batch}>{T.nextBatch(c.nextBatch.name.split(' · ')[0]!, c.nextBatch.seatsLeft)}</Text> : null}
        </View>
      </Pressable>

      {state === 'shop' ? (
        <View style={styles.bottomRow}>
          <Text style={styles.price}>
            {c.price ? rupees(c.price) : T.onRequest}
            {c.price ? <Text style={styles.gst}> + GST</Text> : null}
          </Text>
          <Pressable accessibilityRole="button" onPress={open} style={({ pressed }) => [styles.btnQuiet, pressed && { opacity: 0.8 }]}>
            <Text style={styles.btnQuietText}>{T.viewDetails}</Text>
            <Icon name="arrow-forward" size={16} color={brand.ink} />
          </Pressable>
        </View>
      ) : (
        <View style={{ gap: 10 }}>
          <View style={{ gap: 6 }}>
            <View style={styles.pctRow}>
              <Text style={[styles.pctText, state === 'finished' && { color: brand.ok }, state === 'new' && { color: brand.muted }]}>
                {state === 'finished' ? t.learn.filterFinished : state === 'new' ? t.learn.filterNotStarted : T.pctDone(pct)}
              </Text>
              {p && p.total > 0 ? (
                <Text style={styles.count}>
                  {p.done}/{p.total}
                </Text>
              ) : null}
            </View>
            <Bar pct={pct} tone={state === 'finished' ? 'good' : undefined} />
          </View>
          <Pressable accessibilityRole="button" onPress={open} style={({ pressed }) => [state === 'finished' ? styles.btnQuiet : styles.btnMain, pressed && { opacity: 0.85 }]}>
            {state === 'finished' ? null : <Icon name="play" size={15} color="#fff" />}
            <Text style={state === 'finished' ? styles.btnQuietText : styles.btnMainText}>{state === 'finished' ? T.again : state === 'new' ? T.startShort : t.learn.resume}</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  none: { fontFamily: font.regular, fontSize: 16, color: brand.muted, textAlign: 'center', padding: 28, borderWidth: 1, borderStyle: 'dashed', borderColor: brand.lineStrong, borderRadius: 12 },
  groupTitle: { fontFamily: font.bold, fontSize: 17, color: brand.ink, marginTop: 6 },
  groupCount: { fontFamily: font.regular, fontSize: 14, color: brand.muted },
  list: { backgroundColor: brand.surface, borderRadius: 12, borderWidth: 1, borderColor: brand.line, overflow: 'hidden' },
  divider: { borderTopWidth: 1, borderTopColor: brand.line },
  row: { padding: 14, gap: 14 },
  top: { flexDirection: 'row', gap: 14 },
  photo: { width: 112, aspectRatio: 16 / 9, borderRadius: 8, overflow: 'hidden', backgroundColor: brand.track },
  title: { fontFamily: font.bold, fontSize: 16.5, lineHeight: 22, color: brand.ink },
  facts: { fontFamily: font.regular, fontSize: 14, lineHeight: 20, color: brand.muted },
  batch: { fontFamily: font.medium, fontSize: 14, color: brand.ink },
  bottomRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  price: { fontFamily: font.heavy, fontSize: 19, color: brand.ink },
  gst: { fontFamily: font.regular, fontSize: 14, color: brand.muted },
  pctRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  pctText: { fontFamily: font.medium, fontSize: 14.5, color: brand.ink },
  count: { fontFamily: font.regular, fontSize: 14, color: brand.muted },
  btnMain: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 48, borderRadius: 8, backgroundColor: brand.accent },
  btnMainText: { fontFamily: font.bold, fontSize: 16, color: '#fff' },
  btnQuiet: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 48, paddingHorizontal: 16, borderRadius: 8, borderWidth: 1, borderColor: brand.lineStrong, backgroundColor: brand.surface },
  btnQuietText: { fontFamily: font.bold, fontSize: 15.5, color: brand.ink },
});
