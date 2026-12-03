import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@/components/icon';
import { Button, Screen, SectionTitle } from '@/components/ui';
import { brand, font } from '@/lib/brand';
import { FEATURES } from '@/lib/features';
import { rupees } from '@/lib/format';
import { buyCourse, type CourseDetails } from '@/lib/home';
import { useApi, useWrite } from '@/lib/use-api';

/** A course's sales page, from Home "View details": price, what you learn, what is included, the parts, the coach, Buy now. */
export default function CourseInfo() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const insets = useSafeAreaInsets();
  const write = useWrite();
  const q = useApi<CourseDetails>(slug ? `/home/courses/${encodeURIComponent(slug)}` : null);
  const c = q.data;
  const width = useWindowDimensions().width;
  // Photo on the left of the price card; it narrows on small phones so the price never squeezes
  const photoW = Math.round(Math.min(170, Math.max(108, (Math.min(width, 640) - 32) * 0.38)));

  return (
    <View style={{ flex: 1, backgroundColor: brand.bg }}>
      <Screen title={c?.title ?? 'Course'} subtitle={c?.tagline ?? undefined} back onRefresh={q.reload}>
        {!c ? (
          q.error ? <Text style={styles.body}>{q.error}</Text> : <ActivityIndicator color={brand.accent} style={{ marginVertical: 30 }} />
        ) : (
          <>
            <View style={[styles.card, { padding: 0, gap: 0, overflow: 'hidden' }]}>
              <View style={styles.hero}>
                <View style={[styles.cover, { width: photoW }]}>
                  {c.coverUrl ? <Image source={{ uri: c.coverUrl }} contentFit="cover" style={StyleSheet.absoluteFill} accessibilityLabel={c.title} /> : null}
                  <View style={styles.kindTag}>
                    <Text style={styles.kindTagText} numberOfLines={1}>
                      {c.kind === 'program' ? (FEATURES.live ? 'Live program' : 'Program') : 'Self-paced'}
                    </Text>
                  </View>
                </View>
                <View style={styles.heroBody}>
                  <View style={styles.priceRow}>
                    <Text style={styles.price} adjustsFontSizeToFit numberOfLines={1}>
                      {c.price ? rupees(c.price) : 'On request'}
                    </Text>
                    {c.mrp ? <Text style={styles.mrp}>{rupees(c.mrp)}</Text> : null}
                  </View>
                  {c.price ? <Text style={styles.muted}>+ {rupees(c.gst)} GST (18%)</Text> : null}
                  <View style={[styles.facts, { gap: 6 }]}>
                    <Fact small icon={c.kind === 'program' ? 'videocam-outline' : 'play-circle-outline'} text={c.kind === 'program' ? `${c.durationWeeks ?? 16} weeks, live` : 'Self-paced videos'} />
                    <Fact small icon="book-outline" text={`${c.modulesCount} parts · ${c.lessons} lessons`} />
                    {c.level ? <Fact small icon="stats-chart-outline" text={c.level} /> : null}
                  </View>
                </View>
              </View>
              {c.price || c.nextBatch ? (
                <View style={styles.heroFoot}>
                  {c.price ? <Fact icon="calculator-outline" text={`Total ${rupees(c.total ?? 0)} with GST`} /> : null}
                  {c.nextBatch ? <Fact icon="calendar-outline" text={`${c.nextBatch.name.split(' · ')[0]} starts ${new Date(c.nextBatch.startDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })} · ${c.nextBatch.seatsLeft} seats left`} /> : null}
                </View>
              ) : null}
            </View>

            {c.description ? <Text style={styles.body}>{c.description}</Text> : null}

            {c.learn.length ? (
              <>
                <SectionTitle>What you will learn</SectionTitle>
                <View style={styles.card}>
                  {c.learn.map((t) => (
                    <Tick key={t} text={t} />
                  ))}
                </View>
              </>
            ) : null}

            {c.includes.length ? (
              <>
                <SectionTitle>This course includes</SectionTitle>
                <View style={styles.card}>
                  {c.includes.map((t) => (
                    <Tick key={t} text={t} icon="checkmark-circle" />
                  ))}
                </View>
              </>
            ) : null}

            {c.modules.length ? (
              <>
                <SectionTitle>Course content</SectionTitle>
                <View style={[styles.card, { gap: 0, paddingVertical: 4 }]}>
                  {c.modules.map((m, i) => (
                    <View key={m.title} style={[styles.module, i > 0 && styles.moduleLine]}>
                      <View style={styles.moduleNo}>
                        <Text style={styles.moduleNoText}>{i + 1}</Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.moduleTitle}>{m.title}</Text>
                        <Text style={styles.muted}>{[m.weeks, `${m.lessons} lessons`].filter(Boolean).join(' · ')}</Text>
                      </View>
                    </View>
                  ))}
                </View>
              </>
            ) : null}

            {c.audience.length ? (
              <>
                <SectionTitle>Who this course is for</SectionTitle>
                <View style={styles.card}>
                  {c.audience.map((t) => (
                    <Tick key={t} text={t} icon="person-outline" />
                  ))}
                </View>
              </>
            ) : null}

            <SectionTitle>Your coach</SectionTitle>
            <View style={[styles.card, styles.coach]}>
              {c.coach.photoUrl ? <Image source={{ uri: c.coach.photoUrl }} contentFit="cover" contentPosition="top" style={styles.coachPhoto} accessibilityLabel={c.coach.name} /> : null}
              <View style={{ flex: 1 }}>
                <Text style={styles.moduleTitle}>{c.coach.name}</Text>
                <Text style={styles.muted}>{c.coach.title}</Text>
                <Text style={[styles.muted, { marginTop: 4 }]}>20+ years · 350+ success stories · Shark Tank India</Text>
              </View>
            </View>
            <View style={{ height: 96 }} />
          </>
        )}
      </Screen>

      {c ? (
        <View style={[styles.bar, { paddingBottom: 12 + insets.bottom }]}>
          <View style={{ flex: 1 }}>
            <Text style={styles.barPrice}>{c.total ? rupees(c.total) : 'Price on request'}</Text>
            {c.total ? <Text style={styles.muted}>incl. GST</Text> : null}
          </View>
          {c.owned ? (
            <Button label="Open course" onPress={() => router.push({ pathname: '/course/[slug]', params: { slug: c.slug } })} style={{ flex: 1.3 }} />
          ) : (
            <Button label="Buy now" onPress={() => void buyCourse(c, (p, m) => write(p, m))} style={{ flex: 1.3 }} />
          )}
        </View>
      ) : null}
    </View>
  );
}

function Fact({ icon, text, small }: { icon: IconName; text: string; small?: boolean }) {
  return (
    <View style={styles.fact}>
      <Icon name={icon} size={small ? 15 : 18} color={brand.ink} />
      <Text style={[styles.factText, small && styles.factSmall]}>{text}</Text>
    </View>
  );
}

function Tick({ text, icon = 'checkmark' }: { text: string; icon?: IconName }) {
  return (
    <View style={styles.fact}>
      <Icon name={icon} size={18} color={brand.accent} />
      <Text style={styles.factText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { flexDirection: 'row', minHeight: 168 },
  cover: { alignSelf: 'stretch', backgroundColor: brand.ink },
  kindTag: { position: 'absolute', left: 8, top: 8, right: 8, alignItems: 'flex-start' },
  kindTagText: { fontFamily: font.bold, fontSize: 11, color: '#fff', backgroundColor: 'rgba(0,0,0,0.62)', borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3, overflow: 'hidden' },
  heroBody: { flex: 1, minWidth: 0, padding: 14, gap: 4, justifyContent: 'center' },
  heroFoot: { gap: 8, padding: 14, borderTopWidth: 1, borderTopColor: brand.line },
  factSmall: { fontSize: 13.5, lineHeight: 18 },
  card: { backgroundColor: brand.surface, borderRadius: 18, borderWidth: 1, borderColor: brand.line, padding: 14, gap: 10 },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' },
  price: { fontFamily: font.heavy, fontSize: 26, color: brand.ink, flexShrink: 1 },
  mrp: { fontFamily: font.medium, fontSize: 16, color: brand.muted, textDecorationLine: 'line-through' },
  muted: { fontFamily: font.medium, fontSize: 13.5, lineHeight: 19, color: brand.muted },
  facts: { gap: 8, marginTop: 4 },
  fact: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  factText: { flex: 1, fontFamily: font.medium, fontSize: 15, lineHeight: 21, color: brand.ink },
  body: { fontFamily: font.regular, fontSize: 15.5, lineHeight: 23, color: brand.ink },
  module: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  moduleLine: { borderTopWidth: 1, borderTopColor: brand.line },
  moduleNo: { width: 32, height: 32, borderRadius: 10, backgroundColor: brand.ink, alignItems: 'center', justifyContent: 'center' },
  moduleNoText: { fontFamily: font.heavy, fontSize: 14, color: '#fff' },
  moduleTitle: { fontFamily: font.bold, fontSize: 15.5, color: brand.ink },
  coach: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  coachPhoto: { width: 64, height: 64, borderRadius: 32, backgroundColor: brand.bg },
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: 12, paddingHorizontal: 16, backgroundColor: brand.surface, borderTopWidth: 1, borderTopColor: brand.line },
  barPrice: { fontFamily: font.heavy, fontSize: 20, color: brand.ink },
});
