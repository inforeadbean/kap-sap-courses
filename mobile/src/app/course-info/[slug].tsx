import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@/components/icon';
import { Button, Field, Screen, SectionTitle } from '@/components/ui';
import { Frost, GradFill } from '@/components/glass';
import { LinearGradient } from 'expo-linear-gradient';
import { brand, font, cardSurface, glass, isGlass } from '@/lib/brand';
import { FEATURES } from '@/lib/features';
import { accessOf, requestCourse, type CourseDetails } from '@/lib/home';
import { useFmt, useT } from '@/lib/i18n';
import { useApi, useReloadOnFocus, useWrite } from '@/lib/use-api';

/** A course's details: open or locked, what you learn, what is included, the parts and the coach. A locked course is asked for here. */
export default function CourseInfo() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const insets = useSafeAreaInsets();
  const { t } = useT();
  const T = t.courses;
  const { fmtDay } = useFmt();
  const write = useWrite();
  const q = useApi<CourseDetails>(slug ? `/home/courses/${encodeURIComponent(slug)}` : null);
  useReloadOnFocus(q.reload);
  const c = q.data;
  const state = c ? accessOf(c) : 'open';
  const canAsk = state === 'locked' || state === 'refused';
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const ask = async () => {
    if (!c || busy) return;
    setBusy(true);
    if (await requestCourse(c, write, T, note)) {
      setNote('');
      await q.reload();
    }
    setBusy(false);
  };
  const width = useWindowDimensions().width;
  // Photo on the left of the card; it narrows on small phones so the words never squeeze
  const photoW = Math.round(Math.min(170, Math.max(108, (Math.min(width, 640) - 32) * 0.38)));

  return (
    <View style={{ flex: 1, backgroundColor: brand.bg }}>
      <Screen title={c?.title ?? T.title} subtitle={c?.tagline ?? undefined} back onRefresh={q.reload}>
        {!c ? (
          q.error ? <Text style={styles.body}>{q.error}</Text> : <ActivityIndicator color={brand.accent} style={{ marginVertical: 30 }} />
        ) : (
          <>
            {isGlass ? (
              <View style={[styles.card, { padding: 0, gap: 0, overflow: 'hidden' }]}>
                {/* Big photo with glass chips, then three stat tiles and the next batch (reference: service detail page) */}
                <View style={styles.gPhoto}>
                  {c.coverUrl ? <Image source={{ uri: c.coverUrl }} contentFit="cover" style={StyleSheet.absoluteFill} accessibilityLabel={c.title} /> : null}
                  <LinearGradient colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.4)']} locations={[0.45, 1]} style={StyleSheet.absoluteFill} />
                  <View style={[styles.gChip, { position: 'absolute', top: 10, left: 10 }]}>
                    <Text style={styles.gChipText}>{c.kind === 'program' ? T.program : T.selfPaced}</Text>
                  </View>
                  <View style={[styles.gChip, { position: 'absolute', bottom: 10, left: 10 }]}>
                    {c.coach.photoUrl ? <Image source={{ uri: c.coach.photoUrl }} contentFit="cover" contentPosition="top" style={styles.gCoachDot} /> : null}
                    <Text style={styles.gChipText}>{c.coach.name}</Text>
                  </View>
                </View>
                <View style={styles.gStats}>
                  <StatTile icon={c.kind === 'program' ? 'calendar-outline' : 'play-circle-outline'} value={c.kind === 'program' ? String(c.durationWeeks ?? 52) : String(c.lessons)} label={c.kind === 'program' ? T.weeks(c.durationWeeks ?? 52).replace(/^\d+\s*/, '') : t.app.lessons(c.lessons).replace(/^\d+\s*/, '')} />
                  <StatTile icon="book-outline" value={String(c.kind === 'program' ? c.lessons : c.modulesCount)} label={c.kind === 'program' ? t.app.lessons(c.lessons).replace(/^\d+\s*/, '') : T.parts(c.modulesCount).replace(/^\d+\s*/, '')} />
                  <StatTile icon="people-outline" value={String(c.learners)} label={t.app.learners(c.learners).replace(/^\d+\s*/, '')} />
                </View>
                {c.nextBatch ? (
                  <View style={styles.gFoot}>
                    <Fact icon="calendar-outline" text={t.app.batchStarts(c.nextBatch.name.split(' · ')[0], fmtDay(c.nextBatch.startDate), c.nextBatch.seatsLeft)} />
                  </View>
                ) : null}
              </View>
            ) : (
            <View style={[styles.card, { padding: 0, gap: 0, overflow: 'hidden' }]}>
              <View style={styles.hero}>
                <View style={[styles.cover, { width: photoW }]}>
                  {c.coverUrl ? <Image source={{ uri: c.coverUrl }} contentFit="cover" style={StyleSheet.absoluteFill} accessibilityLabel={c.title} /> : null}
                  <View style={styles.kindTag}>
                    <Text style={styles.kindTagText} numberOfLines={1}>
                      {c.kind === 'program' ? T.program : T.selfPaced}
                    </Text>
                  </View>
                </View>
                <View style={styles.heroBody}>
                  <View style={[styles.facts, { gap: 6 }]}>
                    <Fact small icon={c.kind === 'program' ? 'videocam-outline' : 'play-circle-outline'} text={c.kind === 'program' ? `${T.weeks(c.durationWeeks ?? 52)}${FEATURES.live ? ` · ${t.app.liveClasses}` : ''}` : T.selfPaced} />
                    <Fact small icon="book-outline" text={`${T.parts(c.modulesCount)} · ${t.app.lessons(c.lessons)}`} />
                    {c.level ? <Fact small icon="stats-chart-outline" text={c.level} /> : null}
                  </View>
                </View>
              </View>
              {c.nextBatch ? (
                <View style={styles.heroFoot}>
                  <Fact icon="calendar-outline" text={t.app.batchStarts(c.nextBatch.name.split(' · ')[0], fmtDay(c.nextBatch.startDate), c.nextBatch.seatsLeft)} />
                </View>
              ) : null}
            </View>
            )}

            {state !== 'open' ? (
              <View style={styles.card}>
                <View style={styles.lockHead}>
                  <View style={[styles.lockIcon, state === 'waiting' && { backgroundColor: brand.warnBg }]}>
                    <Icon name={state === 'waiting' ? 'time-outline' : state === 'refused' ? 'information-circle-outline' : 'lock-closed-outline'} size={22} color={state === 'waiting' ? brand.warn : brand.accent} />
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={styles.lockTitle}>{state === 'waiting' ? T.waitingTitle : state === 'refused' ? T.refusedTitle : T.lockedTitle}</Text>
                    <Text style={styles.muted}>{state === 'waiting' ? T.waitingBody : state === 'refused' ? T.refusedBody : T.lockedBody}</Text>
                  </View>
                </View>
                {state === 'refused' && c.request?.reply ? (
                  <View style={styles.reply}>
                    <Text style={styles.muted}>{T.teamReply}</Text>
                    <Text style={styles.body}>{c.request.reply}</Text>
                  </View>
                ) : null}
                {canAsk ? <Field label={T.askNote} placeholder={T.askNotePh} value={note} onChangeText={setNote} maxLength={500} multiline style={{ minHeight: 76 }} /> : null}
              </View>
            ) : null}

            {c.description ? <Text style={styles.body}>{c.description}</Text> : null}

            {c.learn.length ? (
              <>
                <SectionTitle>{T.learnTitle}</SectionTitle>
                <View style={styles.card}>
                  {c.learn.map((x) => (
                    <Tick key={x} text={x} />
                  ))}
                </View>
              </>
            ) : null}

            {c.includes.length ? (
              <>
                <SectionTitle>{T.includesTitle}</SectionTitle>
                <View style={styles.card}>
                  {c.includes.map((x) => (
                    <Tick key={x} text={x} icon="checkmark-circle" />
                  ))}
                </View>
              </>
            ) : null}

            {c.modules.length ? (
              <>
                <SectionTitle>{T.partsTitle}</SectionTitle>
                <View style={[styles.card, { gap: 0, paddingVertical: 4 }]}>
                  {c.modules.map((m, i) => (
                    <View key={m.title} style={[styles.module, i > 0 && styles.moduleLine]}>
                      <View style={styles.moduleNo}>
                        {isGlass ? <GradFill /> : null}
                        <Text style={styles.moduleNoText}>{i + 1}</Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.moduleTitle}>{m.title}</Text>
                        <Text style={styles.muted}>{[m.weeks, t.app.lessons(m.lessons)].filter(Boolean).join(' · ')}</Text>
                      </View>
                    </View>
                  ))}
                </View>
              </>
            ) : null}

            {c.audience.length ? (
              <>
                <SectionTitle>{T.audienceTitle}</SectionTitle>
                <View style={styles.card}>
                  {c.audience.map((x) => (
                    <Tick key={x} text={x} icon="person-outline" />
                  ))}
                </View>
              </>
            ) : null}

            <SectionTitle>{T.coachTitle}</SectionTitle>
            <View style={[styles.card, styles.coach]}>
              {c.coach.photoUrl ? <Image source={{ uri: c.coach.photoUrl }} contentFit="cover" contentPosition="top" style={styles.coachPhoto} accessibilityLabel={c.coach.name} /> : null}
              <View style={{ flex: 1 }}>
                <Text style={styles.moduleTitle}>{c.coach.name}</Text>
                <Text style={styles.muted}>{c.coach.title}</Text>
                <Text style={[styles.muted, { marginTop: 4 }]}>{t.app.coachProof}</Text>
              </View>
            </View>
            <View style={{ height: 96 }} />
          </>
        )}
      </Screen>

      {c ? (
        <View pointerEvents="box-none" style={isGlass ? [styles.gBarWrap, { bottom: Math.max(insets.bottom, 10) }] : undefined}>
          <Frost strong style={isGlass ? styles.gBar : [styles.bar, { paddingBottom: 12 + insets.bottom }]}>
            <View style={{ flex: 1 }}>
              <Text style={styles.barTitle} numberOfLines={2}>
                {state === 'open' ? T.enrolled : state === 'waiting' ? T.waitingTitle : state === 'refused' ? T.refusedChip : T.lockedChip}
              </Text>
              {state === 'waiting' && c.request ? <Text style={styles.muted}>{T.askedOn(fmtDay(c.request.requestedAt))}</Text> : null}
            </View>
            {state === 'open' ? (
              <Button label={T.openCourse} icon="play" onPress={() => router.push({ pathname: '/course/[slug]', params: { slug: c.slug } })} style={{ flex: 1.3 }} />
            ) : canAsk ? (
              <Button label={state === 'refused' ? T.askAgain : T.ask} icon="send" busy={busy} onPress={() => void ask()} style={{ flex: 1.6 }} />
            ) : null}
          </Frost>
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

function StatTile({ icon, value, label }: { icon: IconName; value: string; label: string }) {
  return (
    <View style={styles.gStat}>
      <View style={styles.gStatIcon}>
        <Icon name={icon} size={16} color={brand.accent} />
      </View>
      <Text style={styles.gStatValue}>{value}</Text>
      <Text style={styles.gStatLabel} numberOfLines={1}>
        {label}
      </Text>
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
  card: { ...cardSurface, padding: 14, gap: 10 },
  lockHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  lockIcon: { width: 42, height: 42, borderRadius: 13, backgroundColor: brand.tint, alignItems: 'center', justifyContent: 'center' },
  lockTitle: { fontFamily: font.heavy, fontSize: 17, lineHeight: 23, color: brand.ink },
  reply: { borderRadius: 12, padding: 12, gap: 2, backgroundColor: brand.track },
  muted: { fontFamily: font.medium, fontSize: 13.5, lineHeight: 19, color: brand.muted },
  facts: { gap: 8, marginTop: 4 },
  fact: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  factText: { flex: 1, fontFamily: font.medium, fontSize: 15, lineHeight: 21, color: brand.ink },
  body: { fontFamily: font.regular, fontSize: 15.5, lineHeight: 23, color: brand.ink },
  module: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  moduleLine: { borderTopWidth: 1, borderTopColor: brand.line },
  moduleNo: { width: 32, height: 32, borderRadius: 10, overflow: 'hidden', backgroundColor: brand.ink, alignItems: 'center', justifyContent: 'center' },
  moduleNoText: { fontFamily: font.heavy, fontSize: 14, color: '#fff' },
  moduleTitle: { fontFamily: font.bold, fontSize: 15.5, color: brand.ink },
  coach: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  coachPhoto: { width: 64, height: 64, borderRadius: 32, backgroundColor: brand.bg },
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: 12, paddingHorizontal: 16, backgroundColor: brand.surface, borderTopWidth: 1, borderTopColor: brand.line },
  gPhoto: { height: 210, margin: 8, marginBottom: 0, borderRadius: 18, overflow: 'hidden', backgroundColor: brand.track },
  gChip: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,255,255,0.85)', borderWidth: 1, borderColor: glass.edge, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  gChipText: { fontFamily: font.bold, fontSize: 12.5, color: brand.ink },
  gCoachDot: { width: 22, height: 22, borderRadius: 11, marginLeft: -4 },
  gStats: { flexDirection: 'row', gap: 8, padding: 10, paddingTop: 10 },
  gStat: { flex: 1, borderRadius: 16, padding: 10, backgroundColor: 'rgba(255,255,255,0.75)', borderWidth: 1, borderColor: 'rgba(227,38,47,0.16)' },
  gStatIcon: { width: 28, height: 28, borderRadius: 9, backgroundColor: brand.tint, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  gStatValue: { fontFamily: font.heavy, fontSize: 20, color: brand.ink },
  gStatLabel: { fontFamily: font.medium, fontSize: 12.5, color: brand.muted },
  gFoot: { paddingHorizontal: 14, paddingBottom: 14, gap: 8 },
  gBarWrap: { position: 'absolute', left: 12, right: 12, alignItems: 'center' },
  gBar: { width: '100%', maxWidth: 616, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, paddingLeft: 18, borderRadius: 24, borderWidth: 1, borderColor: glass.edge, boxShadow: '0px 14px 34px -10px rgba(90,30,20,0.28)' },
  barTitle: { fontFamily: font.heavy, fontSize: 16.5, lineHeight: 21, color: brand.ink },
});
