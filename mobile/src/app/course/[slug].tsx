import { Icon, type IconName } from '@/components/icon';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { Async, Bar, Card, Empty, Pill, Screen } from '@/components/ui';
import { brand, font } from '@/lib/brand';
import { minutes } from '@/lib/format';
import { notify } from '@/lib/notify';
import type { CourseDetails } from '@/lib/home';
import type { Lesson, ProgramModule } from '@/lib/types';
import { lessonPhoto } from '@/lib/thumbs';
import { useApi } from '@/lib/use-api';

/** One course: its parts and lessons with what is done, locked or waiting. */
export default function CourseScreen() {
  const { slug, title } = useLocalSearchParams<{ slug: string; title?: string }>();
  const modules = useApi<ProgramModule[]>(`/programs/${slug}/modules`);
  const list = modules.data ?? [];
  const all = list.flatMap((m) => m.lessons);
  const done = all.filter((l) => l.completed).length;
  // Cover photo and coach for the header card (same data as the course details page)
  const info = useApi<CourseDetails>(slug ? `/home/courses/${encodeURIComponent(slug)}` : null);
  const width = useWindowDimensions().width;
  const photoW = Math.round(Math.min(150, Math.max(100, (Math.min(width, 640) - 32) * 0.34)));
  const next = all.find((l) => !l.completed && !l.locked);
  // Lesson thumbnails: fixed width so titles never squeeze on small phones
  const thumbW = width < 380 ? 96 : 112;
  const order = new Map(all.map((l, i) => [l.id, i]));

  function open(l: Lesson) {
    if (l.locked) return notify('Not open yet', 'This lesson opens in a later week. Keep going with the ones before it.');
    if (l.type === 'pdf') return notify('Reading material', 'The notes for this lesson will be sent to your WhatsApp.');
    router.push(`/lesson/${l.id}?title=${encodeURIComponent(l.title)}`);
  }

  return (
    <Screen title={title ?? info.data?.title ?? 'Course'} back onRefresh={modules.reload}>
      <Async loading={modules.loading} error={modules.error} onRetry={modules.reload}>
        {all.length ? (
          <Card style={styles.hero}>
            <View style={[styles.heroPhoto, { width: photoW }]}>
              {info.data?.coverUrl ? <Image source={{ uri: info.data.coverUrl }} contentFit="cover" style={StyleSheet.absoluteFill} accessibilityLabel={info.data.title} /> : null}
            </View>
            <View style={styles.heroBody}>
              <Text style={styles.heroKicker}>{info.data?.kind === 'short' ? 'SELF-PACED' : 'YOUR PROGRAM'}</Text>
              <Text style={styles.heroCount}>
                {done} <Text style={styles.heroOf}>of {all.length} lessons</Text>
              </Text>
              <Bar pct={(done / all.length) * 100} />
              {info.data?.coach ? (
                <Text style={styles.meta} numberOfLines={1}>
                  With {info.data.coach.name}
                </Text>
              ) : null}
              {next ? (
                <Pressable accessibilityRole="button" onPress={() => open(next)} style={styles.heroBtn}>
                  <Icon name="play" size={14} color="#fff" />
                  <Text style={styles.heroBtnText}>{next.watchedSec > 0 ? 'Continue' : 'Start next'}</Text>
                </Pressable>
              ) : null}
            </View>
          </Card>
        ) : null}
        {list.length === 0 ? <Empty icon="school-outline" title="No lessons yet" /> : null}
        {list.map((m) => (
          <Card key={m.id} style={{ padding: 6, gap: 0 }}>
            <View style={styles.head}>
              <Text style={styles.module}>{m.title}</Text>
              {m.weekFrom !== m.weekTo || m.weekFrom > 1 ? <Text style={styles.meta}>{m.weekFrom === m.weekTo ? `Week ${m.weekFrom}` : `Weeks ${m.weekFrom} to ${m.weekTo}`}</Text> : null}
            </View>
            {m.lessons.map((l, i) => (
              <View key={l.id}>
                {i > 0 ? <View style={styles.divider} /> : null}
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ disabled: l.locked }}
                  accessibilityLabel={`${l.title}. ${l.completed ? 'Done' : l.locked ? 'Opens later' : 'Ready'}`}
                  onPress={() => open(l)}
                  style={({ pressed }) => [styles.lesson, pressed && { backgroundColor: brand.bg }]}
                >
                  <View style={[styles.thumb, { width: thumbW, height: Math.round((thumbW * 9) / 16) }]}>
                    <Image source={lessonPhoto(order.get(l.id) ?? 0)} contentFit="cover" style={[StyleSheet.absoluteFill, l.locked && { opacity: 0.45 }]} />
                    <View style={[StyleSheet.absoluteFill, { backgroundColor: l.locked ? 'rgba(11,11,15,0.55)' : 'rgba(0,0,0,0.18)' }]} />
                    <View style={[styles.thumbIcon, l.completed && { backgroundColor: brand.ok }, l.locked && { backgroundColor: 'rgba(255,255,255,0.2)' }]}>
                      <Icon name={l.completed ? 'checkmark' : l.locked ? 'lock-closed' : l.type === 'pdf' ? 'document-text' : 'play'} size={15} color="#fff" />
                    </View>
                    {l.type !== 'pdf' && l.durationSec > 0 ? (
                      <View style={styles.thumbTime}>
                        <Text style={styles.thumbTimeText}>{minutes(l.durationSec)}</Text>
                      </View>
                    ) : null}
                    {!l.locked && !l.completed && l.durationSec > 0 && l.watchedSec > 0 ? (
                      <View style={styles.thumbTrack}>
                        <View style={[styles.thumbFill, { width: `${Math.min(100, (l.watchedSec / l.durationSec) * 100)}%` }]} />
                      </View>
                    ) : null}
                  </View>
                  <View style={{ flex: 1, gap: 4 }}>
                    <Text style={[styles.lessonTitle, l.locked && { color: brand.muted }]} numberOfLines={3}>
                      {l.title}
                    </Text>
                    <View style={styles.meta2}>
                      {l.completed ? <Pill label="Done" tone="good" /> : l.locked ? <Pill label="Opens later" /> : l.watchedSec > 0 ? <Pill label="Started" tone="warn" /> : <Pill label="Ready" />}
                      {l.type === 'pdf' ? <Text style={styles.meta}>Reading</Text> : null}
                    </View>
                  </View>
                </Pressable>
              </View>
            ))}
          </Card>
        ))}
      </Async>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { flexDirection: 'row', padding: 0, gap: 0, overflow: 'hidden', minHeight: 150 },
  heroPhoto: { alignSelf: 'stretch', backgroundColor: brand.ink },
  heroBody: { flex: 1, minWidth: 0, padding: 14, gap: 6, justifyContent: 'center' },
  heroKicker: { fontFamily: font.heavy, fontSize: 11, letterSpacing: 1.2, color: brand.muted },
  heroCount: { fontFamily: font.heavy, fontSize: 26, color: brand.ink },
  heroOf: { fontFamily: font.bold, fontSize: 15, color: brand.muted },
  heroBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, alignSelf: 'flex-start', minHeight: 40, borderRadius: 999, paddingHorizontal: 14, backgroundColor: brand.accent, marginTop: 2 },
  heroBtnText: { fontFamily: font.heavy, fontSize: 14, color: '#fff' },
  head: { paddingHorizontal: 12, paddingTop: 12, paddingBottom: 6, gap: 2 },
  module: { fontFamily: font.heavy, fontSize: 19, lineHeight: 25 , color: brand.ink },
  meta: { fontFamily: font.regular, fontSize: 14.5, color: brand.muted },
  meta2: { flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  lesson: { flexDirection: 'row', gap: 12, alignItems: 'center', padding: 10, borderRadius: 14, minHeight: 72 },
  thumb: { borderRadius: 10, overflow: 'hidden', backgroundColor: brand.ink, alignItems: 'center', justifyContent: 'center' },
  thumbIcon: { width: 30, height: 30, borderRadius: 15, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center' },
  thumbTime: { position: 'absolute', right: 5, bottom: 5, backgroundColor: 'rgba(0,0,0,0.75)', borderRadius: 5, paddingHorizontal: 5, paddingVertical: 1 },
  thumbTimeText: { fontFamily: font.bold, fontSize: 10.5, color: '#fff' },
  thumbTrack: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 3, backgroundColor: 'rgba(255,255,255,0.35)' },
  thumbFill: { height: 3, backgroundColor: brand.accent },
  divider: { height: 1, backgroundColor: brand.line, marginHorizontal: 12 },
  dot: { width: 38, height: 38, borderRadius: 19, backgroundColor: brand.tint, alignItems: 'center', justifyContent: 'center' },
  lessonTitle: { fontFamily: font.bold, fontSize: 15.5, lineHeight: 20, color: brand.ink },
});
