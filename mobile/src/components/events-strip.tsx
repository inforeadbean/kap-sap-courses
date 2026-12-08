import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { type ComponentRef, type ReactNode, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { Icon } from '@/components/icon';
import { brand, font, isMinimal } from '@/lib/brand';
import type { AppEvent } from '@/lib/community';
import { useT } from '@/lib/i18n';
import type { AppDict } from '@/lib/i18n/app-dict';
import { useApi } from '@/lib/use-api';

const IST = 'Asia/Kolkata';

/** "In 20 days", "Tomorrow", "Today", in the chosen language when `w` (t.app) is given. */
export function untilLabel(iso: string, w?: Pick<AppDict, 'today' | 'tomorrow' | 'inDays'>) {
  const days = Math.round((new Date(new Date(iso).toLocaleDateString('en-CA', { timeZone: IST })).getTime() - new Date(new Date().toLocaleDateString('en-CA', { timeZone: IST })).getTime()) / 86_400_000);
  if (w) return days <= 0 ? w.today : days === 1 ? w.tomorrow : w.inDays(days);
  return days <= 0 ? 'Today' : days === 1 ? 'Tomorrow' : `In ${days} days`;
}

/** MD Sir's posters in the slider, as full 16:9 slides (bundled, so they show even offline). */
type Poster = { key: string; src: number; label: string };
const POSTERS: Poster[] = [
  { key: 'restaurant-vs-contract', src: require('../../assets/photos/slide-restaurant-vs-contract.jpg'), label: 'Bobby Singh: restaurant food industry versus contract food industry' },
  { key: 'five-clients', src: require('../../assets/photos/slide-5-clients.jpg'), label: 'Bobby Singh: we gave you 5 clients, now handle the money' },
  { key: 'zero-investment', src: require('../../assets/photos/slide-zero-investment.jpg'), label: 'Bobby Singh: zero investment, 10 lakh a month, 3 to 4 hours a day' },
  { key: 'shark-tank', src: require('../../assets/photos/slide-shark-tank.jpg'), label: 'Bobby Singh on Shark Tank India season 2' },
  { key: 'stop-dreaming', src: require('../../assets/photos/slide-stop-dreaming.jpg'), label: 'Bobby Singh: stop dreaming, start doing' },
  { key: 'coach', src: require('../../assets/photos/slide-coach.jpg'), label: "Mr. Bobby Singh, India's leading kitchen and cafe business coach" },
];

type Slide = { key: string; poster: Poster } | { key: string; event: AppEvent } | { key: string; lead: true };

const GAP = 10;
/** Slides on its own every 5 seconds (user, Dec 8). */
const AUTO_MS = 5000;
/** After the student swipes, wait this long before sliding on its own again. */
const PAUSE_MS = 8000;

/**
 * The slider at the very top of Home: five MD Sir posters and the next upcoming event (5 to 6 slides). It swipes
 * both ways and loops (a copy of the last slide sits before the first and a copy of the first after the last, and
 * the list jumps back to the real slide when one is reached), slides on its own every few seconds (not with
 * reduced motion), and shows dots under it. An event with a speaker photo or poster shows it; without one it
 * draws a red-black event card.
 */
export function EventsStrip({ lead, bare }: { /** Drawn as the first slide (Home's hero banner) */ lead?: ReactNode; /** No "Coming up" heading */ bare?: boolean } = {}) {
  const { t } = useT();
  const events = useApi<AppEvent[]>('/events');
  const { width } = useWindowDimensions();
  // Same width as the page column (16px sides in Minimal and Glass, 12px in the older looks)
  const w = Math.min(width, 640) - (isMinimal ? 32 : 24);
  const step = w + GAP;
  const slideH = Math.round((w * 9) / 16);
  // Row height = the tallest event card, so poster slides match it on narrow phones too
  const [rowH, setRowH] = useState(0);
  const next = (events.data ?? [])[0];

  const slides: Slide[] = [
    ...(lead ? [{ key: 'lead', lead: true as const }] : []),
    { key: POSTERS[0]!.key, poster: POSTERS[0]! },
    ...(next ? [{ key: `event-${next.id}`, event: next }] : []),
    ...POSTERS.slice(1).map((p) => ({ key: p.key, poster: p })),
  ];
  const total = slides.length;
  // [copy of last, ...slides, copy of first]: scroll position 1 is the first real slide
  const looped = [slides[total - 1]!, ...slides, slides[0]!];

  const ref = useRef<ComponentRef<typeof ScrollView>>(null);
  const pos = useRef(1);
  const pausedUntil = useRef(0);
  const [index, setIndex] = useState(0);

  const jump = (p: number, animated: boolean) => {
    pos.current = p;
    ref.current?.scrollTo({ x: p * step, animated });
    setIndex((p - 1 + total) % total);
  };

  // Start on the first real slide, and again whenever the width or the number of slides changes
  useEffect(() => {
    const t = setTimeout(() => jump(1, false), 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, total]);

  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | undefined;
    let cancelled = false;
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((reduce) => {
        if (cancelled || reduce) return;
        timer = setInterval(() => {
          if (Date.now() < pausedUntil.current) return;
          jump(pos.current + 1, true);
        }, AUTO_MS);
      });
    return () => {
      cancelled = true;
      if (timer) clearInterval(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, total]);

  /** Called when a swipe or an auto slide stops: from a copy, jump to the real slide without animation. */
  const settle = (x: number) => {
    const p = Math.round(x / step);
    if (p <= 0) jump(total, false);
    else if (p >= total + 1) jump(1, false);
    else {
      pos.current = p;
      setIndex(p - 1);
    }
  };

  return (
    <View style={{ gap: 8 }}>
      {bare ? null : (
        <View style={styles.head}>
          {isMinimal ? null : <View style={styles.tick} />}
          <Text style={styles.headText}>{t.app.comingUp}</Text>
          <Text style={styles.count}>
            {index + 1}/{total}
          </Text>
        </View>
      )}
      <ScrollView
        ref={ref}
        horizontal
        pagingEnabled
        snapToInterval={step}
        decelerationRate="fast"
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: GAP }}
        onContentSizeChange={(_, h) => setRowH((old) => (Math.abs(old - h) > 1 ? h : old))}
        onScrollBeginDrag={() => {
          pausedUntil.current = Date.now() + PAUSE_MS;
        }}
        onMomentumScrollEnd={(e) => settle(e.nativeEvent.contentOffset.x)}
        onScrollEndDrag={(e) => {
          // web has no momentum event: settle once the snap has finished
          if (Platform.OS === 'web') {
            const x = e.nativeEvent.contentOffset.x;
            setTimeout(() => settle(x), 350);
          }
        }}
        scrollEventThrottle={64}
        onScroll={(e) => {
          if (Platform.OS !== 'web') return;
          const x = e.nativeEvent.contentOffset.x;
          if (Math.abs(x - Math.round(x / step) * step) < 2) settle(x);
        }}
      >
        {looped.map((sl, i) =>
          'lead' in sl ? (
            <View key={`lead-${i}`} style={{ width: w, minHeight: Math.max(slideH, rowH) }}>
              {lead}
            </View>
          ) : 'poster' in sl ? (
            // Same height as the event card: the whole poster shows, a blurred copy of it fills any space above and below.
            <View key={`${sl.key}-${i}`} style={[styles.slide, { width: w, height: Math.max(slideH, rowH) }]}>
              <Image source={sl.poster.src} contentFit="cover" blurRadius={18} style={StyleSheet.absoluteFill} />
              <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(7,7,10,0.35)' }]} />
              <Image source={sl.poster.src} contentFit="contain" style={StyleSheet.absoluteFill} accessibilityLabel={sl.poster.label} />
            </View>
          ) : (
            <EventCard key={`${sl.key}-${i}`} event={sl.event} width={w} />
          ),
        )}
      </ScrollView>
      <View style={styles.dots} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {slides.map((sl, i) => (
          <View key={sl.key} style={[styles.dot, i === index && styles.dotOn]} />
        ))}
      </View>
    </View>
  );
}

function EventCard({ event: ev, width }: { event: AppEvent; width: number }) {
  const { t } = useT();
  const d = new Date(ev.startsAt);
  const dayNum = d.toLocaleDateString('en-IN', { day: 'numeric', timeZone: IST });
  const month = d.toLocaleDateString('en-IN', { month: 'short', timeZone: IST }).toUpperCase();
  const weekday = d.toLocaleDateString('en-IN', { weekday: 'long', timeZone: IST });
  const place = ev.isOnline ? t.app.online : [ev.venue, ev.city].filter(Boolean).join(', ');

  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${ev.title}, ${weekday} ${dayNum} ${month}, ${place}`} onPress={() => router.push(`/event/${ev.id}`)} style={({ pressed }) => [styles.card, { width }, pressed && { opacity: 0.92 }]}>
      <LinearGradient colors={brand.band} locations={[0, 0.55, 1]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <Image source={require('../../assets/brand/redbean-mark.png')} contentFit="contain" tintColor="#fff" style={styles.bean} />
      <View style={styles.body}>
        <View style={styles.tag}>
          <Text style={styles.tagText}>{untilLabel(ev.startsAt, t.app).toUpperCase()}</Text>
        </View>
        <Text style={styles.title} numberOfLines={3}>
          {ev.title}
        </Text>
        {ev.subtitle ? (
          <Text style={styles.sub} numberOfLines={2}>
            {ev.subtitle}
          </Text>
        ) : null}
        {!ev.speakerPhotoUrl ? (
          <View style={styles.speakerRow}>
            <View style={styles.speakerBadge}>
              <Text style={styles.speakerBadgeText}>{initialsOf(ev.speakerName)}</Text>
            </View>
            <Text style={styles.speakerLine} numberOfLines={1}>
              with {ev.speakerName}
              {ev.speakerTitle ? `, ${ev.speakerTitle.split(',')[0]}` : ''}
            </Text>
          </View>
        ) : null}
        <View style={styles.dateRow}>
          <View style={styles.date}>
            <Text style={styles.dateDay}>{dayNum}</Text>
            <Text style={styles.dateMon}>{month}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.when}>{weekday}</Text>
            <View style={styles.placeRow}>
              <Icon name={ev.isOnline ? 'videocam-outline' : 'calendar-outline'} size={13} color="rgba(255,255,255,0.8)" />
              <Text style={styles.place} numberOfLines={1}>
                {place}
              </Text>
            </View>
          </View>
        </View>
      </View>
      {ev.speakerPhotoUrl ? (
        // Like the posters: the speaker on the right side, faded into the card on the left edge.
        <View style={styles.speaker}>
          <Image source={{ uri: ev.speakerPhotoUrl }} contentFit="cover" contentPosition="top" style={StyleSheet.absoluteFill} accessibilityLabel={ev.speakerName} />
          <LinearGradient colors={['rgba(70,4,11,0.95)', 'rgba(70,4,11,0)']} start={{ x: 0, y: 0.5 }} end={{ x: 0.45, y: 0.5 }} style={StyleSheet.absoluteFill} pointerEvents="none" />
          <View style={styles.speakerTag}>
            <Text style={styles.speakerTagName} numberOfLines={1}>
              {ev.speakerName}
            </Text>
            {ev.speakerTitle ? (
              <Text style={styles.speakerTagTitle} numberOfLines={1}>
                {ev.speakerTitle.split(',')[0]}
              </Text>
            ) : null}
          </View>
        </View>
      ) : ev.posterUrl ? (
        <Image source={{ uri: ev.posterUrl }} contentFit="cover" style={styles.poster} accessibilityLabel="Event photo" />
      ) : null}
    </Pressable>
  );
}

function initialsOf(name: string) {
  return name
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  tick: { width: 4, height: 18, borderRadius: 2, backgroundColor: brand.ink },
  headText: { flex: 1, fontFamily: font.heavy, fontSize: 17, color: brand.ink },
  count: { fontFamily: font.bold, fontSize: 13, color: brand.muted },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 2 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: 'rgba(11,11,15,0.18)' },
  dotOn: { width: 22, backgroundColor: brand.accent },
  slide: { borderRadius: 20, overflow: 'hidden', backgroundColor: brand.ink },
  card: { minHeight: 196, borderRadius: 20, overflow: 'hidden', flexDirection: 'row' },
  bean: { position: 'absolute', width: 150, height: 150, right: -30, bottom: -40, opacity: 0.08, transform: [{ rotate: '-20deg' }] },
  body: { flex: 1, padding: 16, gap: 6, justifyContent: 'space-between' },
  tag: { alignSelf: 'flex-start', backgroundColor: '#fff', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  tagText: { fontFamily: font.heavy, fontSize: 11, letterSpacing: 1, color: brand.ink },
  title: { fontFamily: font.heavy, fontSize: 22, lineHeight: 26, color: '#fff', letterSpacing: -0.3 },
  sub: { fontFamily: font.medium, fontSize: 13, lineHeight: 18, color: 'rgba(255,255,255,0.82)' },
  dateRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4 },
  date: { width: 52, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', paddingVertical: 6 },
  dateDay: { fontFamily: font.heavy, fontSize: 22, lineHeight: 25, color: '#fff' },
  dateMon: { fontFamily: font.heavy, fontSize: 11, letterSpacing: 1, color: '#fff' },
  when: { fontFamily: font.bold, fontSize: 14.5, color: '#fff' },
  placeRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  place: { flex: 1, fontFamily: font.medium, fontSize: 13, color: 'rgba(255,255,255,0.8)' },
  poster: { width: '38%', minHeight: 196 },
  speaker: { width: '42%', minHeight: 196 },
  speakerTag: { position: 'absolute', left: 6, right: 6, bottom: 8, backgroundColor: 'rgba(7,7,10,0.72)', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 4, alignItems: 'center' },
  speakerTagName: { fontFamily: font.heavy, fontSize: 12.5, color: '#fff' },
  speakerTagTitle: { fontFamily: font.bold, fontSize: 10.5, color: 'rgba(255,255,255,0.7)' },
  speakerRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  speakerBadge: { width: 24, height: 24, borderRadius: 12, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  speakerBadgeText: { fontFamily: font.heavy, fontSize: 10, color: brand.ink },
  speakerLine: { flex: 1, fontFamily: font.bold, fontSize: 12.5, color: '#fff' },
});
