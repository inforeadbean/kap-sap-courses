import { Image } from 'expo-image';
import { BtnFill, GradFill } from '@/components/glass';
import { router } from 'expo-router';
import { useState } from 'react';
import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { Icon } from '@/components/icon';
import { TabPage } from '@/components/kap';
import { Async, Bar, PageTitle, SearchBox, Segmented, ShowMore } from '@/components/ui';
import { assetUrl } from '@/lib/assets';
import { brand, font, cardSurface, glass, glassBtn, isGlass } from '@/lib/brand';
import { clock, DEFAULT_COVER, matches, useMyCourses } from '@/lib/courses';
import { accessOf, type FeaturedCourse } from '@/lib/home';
import { useT } from '@/lib/i18n';
import { useApi, useReloadOnFocus } from '@/lib/use-api';

type Pane = 'all' | 'mine' | 'shop';
/** Locked, waiting or not approved: the words and the icon on a course that is not open. */
function useLock(c: FeaturedCourse) {
  const T = useT().t.courses;
  const s = accessOf(c);
  return s === 'waiting' ? { icon: 'time-outline' as const, label: T.waitingChip } : { icon: 'lock-closed' as const, label: s === 'refused' ? T.refusedChip : T.lockedChip };
}

type State = 'progress' | 'new' | 'finished' | 'shop';
type Progress = { done: number; total: number; started: boolean; coach: string | null };

/**
 * The Courses tab, same as the website's "B · Simple list" (picked Dec 4): tabs All / My courses / More courses,
 * a search box once there are more than 4 courses, "Your program" then "Self-paced courses" (carrying on, not
 * started, finished, then the locked ones; 8 at a time). Each row: photo, name, one line, facts, then the
 * progress with one button, or a Locked / Request sent chip with View details when it is not open.
 */
export default function Courses() {
  const { t } = useT();
  const T = t.courses;
  const home = useApi<{ featured: FeaturedCourse[] }>('/home');
  useReloadOnFocus(home.reload);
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
          // Always there (Dec 8, user): it vanished once every course was owned, which looked like a bug
          { value: 'shop' as const, label: T.notBoughtTab, count: counts.shop },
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
        {isGlass ? (
          // Glass: every course in one two-column grid, the program first (a lone course gets the full width)
          <View style={styles.grid}>
            {[...programs, ...shorts.slice(0, limit)].map((c, _i, all) => (
              <CourseCard key={c.slug} c={c} p={progress[c.slug]} full={all.length === 1} />
            ))}
          </View>
        ) : (
          <>
            {programs.length > 0 ? <Group title={T.groupProgram} items={programs} progress={progress} /> : null}
            {shorts.length > 0 ? <Group title={T.groupShort} items={shorts.slice(0, limit)} count={shorts.length} progress={progress} /> : null}
          </>
        )}
        <ShowMore shown={limit} total={shorts.length} step={STEP} onChange={setLimit} moreLabel={t.common.showMore} lessLabel={t.common.showLess} />
        {shown.length === 0 ? (
          <View style={styles.empty}>
            <View style={styles.emptyIcon}>
              <Icon name={pane === 'shop' && !q ? 'checkmark-done' : 'book-outline'} size={26} color={brand.accent} />
            </View>
            <Text style={styles.none}>{q ? t.common.noMatch : pane === 'shop' ? T.noMore : T.noMine}</Text>
          </View>
        ) : null}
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

function courseState(c: FeaturedCourse, p?: Progress): State {
  return !c.owned ? 'shop' : p && p.total > 0 && p.done >= p.total ? 'finished' : p && (p.done > 0 || p.started) ? 'progress' : 'new';
}

/**
 * Glass look: a course as a tall card in a two-column grid (like the reference shots): photo with glass chips
 * (kind on top, coach and Locked or % done at the bottom), name, videos and time, then the bar and one button.
 */
function CourseCard({ c, p, full }: { c: FeaturedCourse; p?: Progress; full?: boolean }) {
  const { t } = useT();
  const T = t.courses;
  const lock = useLock(c);
  const width = useWindowDimensions().width;
  const w = full ? Math.min(width, 640) - 32 : Math.floor((Math.min(width, 640) - 32 - 12) / 2);
  const pct = p && p.total ? Math.round((p.done / p.total) * 100) : 0;
  const state = courseState(c, p);
  const open = () => router.push(state === 'shop' ? `/course-info/${c.slug}` : `/course/${c.slug}`);
  const photo = c.coverUrl ?? assetUrl(DEFAULT_COVER);
  const coach = p?.coach ?? 'Bobby Singh';
  const label = state === 'shop' ? T.viewDetails : state === 'finished' ? T.again : state === 'new' ? T.startShort : t.learn.resume;

  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${c.title}. ${label}`} onPress={open} style={({ pressed }) => [styles.card, { width: w }, pressed && { transform: [{ scale: 0.98 }] }]}>
      <View style={[styles.cardPhoto, full && { height: 190 }]}>
        {photo ? <Image source={{ uri: photo }} contentFit="cover" style={StyleSheet.absoluteFill} transition={200} /> : null}
        <LinearGradient colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.3)']} locations={[0.45, 1]} style={StyleSheet.absoluteFill} />
        <View style={[styles.chip, { position: 'absolute', top: 8, left: 8 }]}>
          <Text style={styles.chipText}>{c.kind === 'program' ? T.program : T.selfPaced}</Text>
        </View>
        <View style={styles.cardFoot}>
          <View style={[styles.chip, { flexShrink: 1 }]}>
            <Image source={require('../../../assets/photos/md-bobby-singh.webp')} contentFit="cover" style={styles.coachDot} />
            <Text style={styles.chipText} numberOfLines={1}>
              {coach.split(' ')[0]}
            </Text>
          </View>
          {state === 'shop' ? (
            <View style={[styles.pctChip, styles.lockChip]}>
              <Icon name={lock.icon} size={11} color="#fff" />
              <Text style={styles.pctChipText} numberOfLines={1}>
                {lock.label}
              </Text>
            </View>
          ) : (
            <View style={[styles.pctChip, state === 'finished' && { backgroundColor: brand.ok }]}>
              {state === 'finished' ? null : <GradFill />}
              <Text style={styles.pctChipText}>{pct}%</Text>
            </View>
          )}
        </View>
      </View>
      <View style={styles.cardBody}>
        <Text style={styles.cardTitle} numberOfLines={2}>
          {c.title}
        </Text>
        <View style={styles.cardFacts}>
          <Icon name="play-circle-outline" size={14} color={brand.muted} />
          <Text style={styles.cardFact} numberOfLines={1}>
            {T.videos(c.lessons, clock(c.durationSec))}
          </Text>
        </View>
        {state !== 'shop' ? <Bar pct={pct} thin tone={state === 'finished' ? 'good' : undefined} /> : c.nextBatch ? <Text style={styles.cardFact} numberOfLines={2}>{T.nextBatch(c.nextBatch.name.split(' · ')[0]!, c.nextBatch.seatsLeft)}</Text> : null}
        <View style={[styles.cardBtn, state === 'finished' || state === 'shop' ? styles.cardBtnQuiet : glassBtn]}>
          <BtnFill when={state === 'progress' || state === 'new'} />
          <Text style={[styles.cardBtnText, (state === 'finished' || state === 'shop') && { color: brand.ink }]} numberOfLines={1}>
            {label}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}

/** One course as a row: photo · name and facts, then the progress (or Locked) and one button. */
function CourseRow({ c, p }: { c: FeaturedCourse; p?: Progress }) {
  const { t } = useT();
  const T = t.courses;
  const lock = useLock(c);
  const pct = p && p.total ? Math.round((p.done / p.total) * 100) : 0;
  const state = courseState(c, p);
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
          <View style={styles.lockRow}>
            <Icon name={lock.icon} size={16} color={brand.muted} />
            <Text style={styles.pctText}>{lock.label}</Text>
          </View>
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
            <BtnFill when={state !== 'finished'} />
            {state === 'finished' ? null : <Icon name="play" size={15} color="#fff" />}
            <Text style={state === 'finished' ? styles.btnQuietText : styles.btnMainText}>{state === 'finished' ? T.again : state === 'new' ? T.startShort : t.learn.resume}</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  none: { fontFamily: font.medium, fontSize: 15.5, lineHeight: 22, color: brand.muted, textAlign: 'center' },
  empty: { ...cardSurface, alignItems: 'center', gap: 10, paddingVertical: 28, paddingHorizontal: 20 },
  emptyIcon: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', backgroundColor: isGlass ? 'rgba(227,38,47,0.08)' : brand.tint },
  groupTitle: { fontFamily: font.bold, fontSize: 17, color: brand.ink, marginTop: 6 },
  groupCount: { fontFamily: font.regular, fontSize: 14, color: brand.muted },
  list: { ...cardSurface, overflow: 'hidden' },
  divider: { borderTopWidth: 1, borderTopColor: brand.line },
  row: { padding: 14, gap: 14 },
  top: { flexDirection: 'row', gap: 14 },
  photo: { width: 112, aspectRatio: 16 / 9, borderRadius: 8, overflow: 'hidden', backgroundColor: brand.track },
  title: { fontFamily: font.bold, fontSize: 16.5, lineHeight: 22, color: brand.ink },
  facts: { fontFamily: font.regular, fontSize: 14, lineHeight: 20, color: brand.muted },
  batch: { fontFamily: font.medium, fontSize: 14, color: brand.ink },
  bottomRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  lockRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 },
  pctRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  pctText: { fontFamily: font.medium, fontSize: 14.5, color: brand.ink },
  count: { fontFamily: font.regular, fontSize: 14, color: brand.muted },
  btnMain: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 48, borderRadius: 8, backgroundColor: brand.accent, ...glassBtn },
  btnMainText: { fontFamily: font.bold, fontSize: 16, color: '#fff' },
  btnQuiet: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 48, paddingHorizontal: 16, borderRadius: 8, borderWidth: 1, borderColor: brand.lineStrong, backgroundColor: brand.surface },
  btnQuietText: { fontFamily: font.bold, fontSize: 15.5, color: brand.ink },

  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  card: { ...cardSurface, overflow: 'hidden' },
  cardPhoto: { height: 128, margin: 6, marginBottom: 0, borderRadius: 15, overflow: 'hidden', backgroundColor: brand.track },
  cardFoot: { position: 'absolute', left: 7, right: 7, bottom: 7, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(255,255,255,0.84)', borderWidth: 1, borderColor: glass.edge, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  chipText: { fontFamily: font.bold, fontSize: 11, color: brand.ink },
  coachDot: { width: 16, height: 16, borderRadius: 8, marginLeft: -3 },
  lockChip: { flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 0, backgroundColor: 'rgba(17,17,19,0.72)' },
  pctChip: { borderRadius: 999, overflow: 'hidden', paddingHorizontal: 9, paddingVertical: 4, borderWidth: 1, borderColor: 'rgba(255,255,255,0.6)' },
  pctChipText: { fontFamily: font.heavy, fontSize: 12, color: '#fff' },
  cardBody: { padding: 10, paddingTop: 10, gap: 7, flex: 1 },
  cardTitle: { fontFamily: font.heavy, fontSize: 16, lineHeight: 20, color: brand.ink, minHeight: 40 },
  cardFacts: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  cardFact: { fontFamily: font.medium, fontSize: 12.5, lineHeight: 17, color: brand.muted, flexShrink: 1 },
  cardBtn: { marginTop: 'auto', minHeight: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8, backgroundColor: brand.accent },
  cardBtnQuiet: { backgroundColor: 'rgba(255,255,255,0.8)', borderWidth: 1, borderColor: brand.lineStrong },
  cardBtnText: { fontFamily: font.bold, fontSize: 14, color: '#fff' },
});
