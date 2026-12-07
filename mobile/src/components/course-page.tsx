import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { LayoutAnimation, Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon, type IconName } from '@/components/icon';
import { Bar, Card, PlayBadge, Tabs } from '@/components/ui';
import { assetUrl } from '@/lib/assets';
import { brand, font } from '@/lib/brand';
import { clock, DEFAULT_COVER, type Mine } from '@/lib/courses';
import type { CourseDetails } from '@/lib/home';
import { useFmt, useT } from '@/lib/i18n';
import { notify } from '@/lib/notify';
import type { Lesson, ProgramModule } from '@/lib/types';
import { useApi } from '@/lib/use-api';

type Step = 'empty' | 'start' | 'continue' | 'waiting' | 'finished';
type Tab = 'overview' | 'about' | 'cert';

export function openLesson(l: Lesson, lockedText: string) {
  if (l.locked) return notify(lockedText, '');
  router.push(`/lesson/${l.id}?title=${encodeURIComponent(l.title)}`);
}

/**
 * The course page as a "watch page", the same as the website (design B, picked Dec 5): a big card with the next
 * lesson to play, the course name with one clear button, the course content as parts that open and close, then
 * tabs (Overview / About this course / Certificate). Every state is worded: start, continue, waiting for the next
 * week (everything open is watched), finished, and no lessons yet.
 */
export function CoursePage({ mine, canGoBack }: { mine: Mine; canGoBack?: boolean }) {
  const { t } = useT();
  const { fmtDate } = useFmt();
  const L = t.learn;
  const { course, modules, all, done, totalSec, pct, resume } = mine;
  // Description, tagline and level come from the catalogue (same data as the website's course details).
  const info = useApi<CourseDetails>(`/home/courses/${encodeURIComponent(course.slug)}`);

  const later = all.filter((l) => l.locked && !l.completed);
  const toWatch = all.filter((l) => !l.locked && !l.completed);
  const nextLocked = later[0];
  const watchedSec = all.reduce((a, l) => a + (l.completed ? l.durationSec : Math.min(l.watchedSec, l.durationSec)), 0);
  const leftSec = Math.max(0, totalSec - watchedSec);
  const step: Step = all.length === 0 ? 'empty' : done >= all.length ? 'finished' : resume ? (done > 0 || resume.watchedSec > 0 ? 'continue' : 'start') : 'waiting';
  const program = course.kind === 'program';
  const nextModule = nextLocked ? modules.find((m) => m.id === nextLocked.moduleId) : undefined;
  const partClosed = (m: ProgramModule) => m.lessons.length > 0 && m.lessons.every((l) => l.locked && !l.completed);
  const waitingText = nextLocked?.releaseAt
    ? L.waitingOn(fmtDate(nextLocked.releaseAt))
    : program && nextModule && partClosed(nextModule)
      ? L.waitingWeek(nextModule.weekFrom)
      : program
        ? L.waitingNext
        : L.waitingSoon;

  const startOpen = resume?.moduleId ?? nextLocked?.moduleId ?? modules[0]?.id;
  const [openIds, setOpenIds] = useState<number[] | null>(null);
  const opened = openIds ?? (startOpen !== undefined ? [startOpen] : []);
  const toggle = (id: number) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setOpenIds(opened.includes(id) ? opened.filter((x) => x !== id) : [...opened, id]);
  };
  const [tab, setTab] = useState<Tab>('overview');

  const play = (l: Lesson) => openLesson(l, L.lockedToast);
  const lessonNo = (l: Lesson) => all.indexOf(l) + 1;
  const partNo = (l: Lesson) => modules.findIndex((m) => m.id === l.moduleId) + 1;
  const poster = info.data?.coverUrl ?? assetUrl(course.cover || DEFAULT_COVER);
  const watchedPct = resume && resume.durationSec ? Math.min(100, (resume.watchedSec / resume.durationSec) * 100) : 0;
  const coach = course.coach?.name ?? info.data?.coach?.name ?? 'Bobby Singh';
  const about = course.description || info.data?.description || course.tagline || info.data?.tagline || '';
  const level = info.data?.level ?? course.level;
  const goCert = () => router.push('/certificates');

  // The lesson the player card plays (start or continue), else nothing.
  const playing = step === 'continue' || step === 'start' ? resume : undefined;

  return (
    <View style={{ gap: 16 }}>
      {canGoBack ? (
        <Pressable accessibilityRole="button" onPress={() => (router.canGoBack() ? router.back() : router.replace('/learn'))} style={styles.back} hitSlop={6}>
          <Icon name="arrow-back" size={18} color={brand.muted} />
          <Text style={styles.backText}>{L.backAll}</Text>
        </Pressable>
      ) : null}

      {/* 1. The player card: the next lesson, or what to do now */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={playing ? (step === 'continue' ? L.continueLesson(lessonNo(playing)) : L.startLesson(lessonNo(playing))) : undefined}
        disabled={!playing}
        onPress={() => playing && play(playing)}
        style={styles.player}
      >
        {poster ? <Image source={{ uri: poster }} contentFit="cover" style={[StyleSheet.absoluteFill, !playing && { opacity: 0.4 }]} transition={200} /> : null}
        <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.28)' }]} />
        {playing ? (
          <PlayBadge size="lg" />
        ) : (
          <View style={styles.playerMsg}>
            <View style={[styles.playerIcon, step === 'finished' && { backgroundColor: '#059669' }]}>
              <Icon name={step === 'finished' ? 'ribbon-outline' : 'calendar-clear-outline'} size={26} color="#fff" />
            </View>
            <Text style={styles.playerTitle}>{step === 'finished' ? L.stepFinished : step === 'waiting' ? L.stepWaiting : L.partEmpty}</Text>
            <Text style={styles.playerSub}>{step === 'finished' ? L.finishedBody : step === 'waiting' ? waitingText : L.noLessonsYet}</Text>
          </View>
        )}
      </Pressable>

      {/* The lesson caption sits under the player on phones */}
      {playing ? (
        <View style={{ gap: 4, marginTop: -4 }}>
          <Text style={styles.muted}>
            {step === 'continue' ? L.resume : L.start} · {L.part(partNo(playing))} · {L.lessonOf(lessonNo(playing), all.length)}
          </Text>
          <Text style={styles.captionTitle}>{playing.title}</Text>
          {playing.type !== 'pdf' && playing.durationSec > 0 ? (
            <View style={styles.watchRow}>
              <View style={{ flex: 1 }}>
                <Bar pct={watchedPct} />
              </View>
              <Text style={styles.muted}>{L.watchedOfTime(clock(playing.watchedSec), clock(playing.durationSec))}</Text>
            </View>
          ) : null}
        </View>
      ) : null}

      {/* 2. The course and its one main button */}
      <View style={{ gap: 10 }}>
        <Text style={styles.h1} accessibilityRole="header">
          {course.title}
        </Text>
        <Text style={styles.meta}>
          {L.by} <Text style={{ color: brand.ink, fontFamily: font.medium }}>{coach}</Text>
          {'  ·  '}
          {program ? L.program : L.shortCourse}
          {'  ·  '}
          {L.lessons(all.length)} · {clock(totalSec)}
          {all.length > 0 ? <Text style={{ color: brand.ink, fontFamily: font.medium }}>{`  ·  ${L.pctDone(pct)}`}</Text> : null}
        </Text>
        {playing ? (
          <MainButton icon="play" label={step === 'continue' ? L.continueLesson(lessonNo(playing)) : L.startLesson(lessonNo(playing))} onPress={() => play(playing)} />
        ) : step === 'finished' ? (
          <MainButton icon="ribbon-outline" label={L.seeCert} onPress={goCert} />
        ) : step === 'waiting' && all[0] ? (
          <MainButton icon="play" label={L.reviewCourse} onPress={() => play(all[0]!)} quiet />
        ) : null}
      </View>

      {/* 3. Course content: the parts, the one you are on starts open */}
      <View style={styles.content}>
        <View style={styles.contentHead}>
          <Text style={styles.contentTitle}>{L.courseContent}</Text>
          <Text style={styles.muted}>{L.contentDone(done, all.length, modules.length)}</Text>
          {all.length > 0 ? (
            <View style={{ marginTop: 6 }}>
              <Bar pct={pct} tone={step === 'finished' ? 'good' : undefined} />
            </View>
          ) : null}
        </View>
        {modules.map((m, mi) => {
          const total = m.lessons.length;
          const mDone = m.lessons.filter((l) => l.completed).length;
          const empty = total === 0;
          const finished = !empty && mDone === total;
          const closed = partClosed(m);
          const here = !finished && !closed && (resume ? resume.moduleId === m.id : nextLocked?.moduleId === m.id);
          const isOpen = opened.includes(m.id);
          const when = !program ? null : mi === 4 ? L.ongoing : L.weeks(m.weekFrom, m.weekTo);
          const sub = [when, here ? null : closed && program ? L.partOpensWeek(m.weekFrom) : null, empty ? L.partEmpty : null].filter(Boolean).join(' · ');
          return (
            <View key={m.id} style={styles.part}>
              <Pressable accessibilityRole="button" accessibilityState={{ expanded: isOpen }} onPress={() => toggle(m.id)} style={[styles.partHead, isOpen && { backgroundColor: '#f6f6f7' }]}>
                <View style={[styles.partDot, finished && styles.partDotDone, here && styles.partDotHere]}>
                  {finished ? (
                    <Icon name="checkmark" size={14} color="#fff" />
                  ) : closed ? (
                    <Icon name="lock-closed-outline" size={12} color={brand.muted} />
                  ) : (
                    <Text style={[styles.partNum, here && { color: '#fff' }]}>{mi + 1}</Text>
                  )}
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.partTitle} numberOfLines={2}>
                    {m.title}
                  </Text>
                  <Text style={styles.partSub}>
                    {sub}
                    {here ? <Text style={styles.partNow}>{`${sub ? ' · ' : ''}${L.partNow}`}</Text> : null}
                  </Text>
                </View>
                {!empty ? (
                  <Text style={[styles.muted, finished && { color: brand.ok, fontFamily: font.medium }]}>
                    {mDone}/{total}
                  </Text>
                ) : null}
                <Icon name={isOpen ? 'chevron-up' : 'chevron-down'} size={16} color={brand.muted} />
              </Pressable>
              {isOpen ? (
                empty ? (
                  <Text style={styles.partEmpty}>{L.partEmpty}</Text>
                ) : (
                  m.lessons.map((l) => <LessonRow key={l.id} l={l} n={lessonNo(l)} current={resume?.id === l.id} onPlay={() => play(l)} />)
                )
              ) : null}
            </View>
          );
        })}
        {modules.length === 0 ? <Text style={styles.partEmpty}>{L.noLessonsYet}</Text> : null}
      </View>

      {/* 4. Tabs: overview, about, certificate */}
      <Tabs
        value={tab}
        onChange={setTab}
        options={[
          { value: 'overview', label: L.tabOverview },
          { value: 'about', label: L.aboutCourse },
          { value: 'cert', label: L.certTitle },
        ]}
      />
      {tab === 'overview' ? (
        <>
          <Card>
            <Text style={styles.cardTitle}>{L.progressTitle}</Text>
            <View style={styles.stats}>
              {(
                [
                  [L.statDone, done, brand.ok],
                  [L.statToWatch, toWatch.length, brand.ink],
                  [L.statLater, later.length, brand.muted],
                ] as const
              ).map(([label, n, color], i) => (
                <View key={label} style={[styles.stat, i > 0 && { borderLeftWidth: 1, borderLeftColor: brand.line }]}>
                  <Text style={[styles.statValue, { color }]}>{n}</Text>
                  <Text style={styles.statLabel}>{label}</Text>
                </View>
              ))}
            </View>
            {leftSec > 0 && step !== 'finished' ? (
              <View style={styles.iconLine}>
                <Icon name="time-outline" size={16} color={brand.muted} />
                <Text style={styles.muted}>{L.timeLeft(clock(leftSec))}</Text>
              </View>
            ) : null}
          </Card>
          <CertCard step={step} total={all.length} done={done} pct={pct} onOpen={goCert} />
        </>
      ) : null}
      {tab === 'about' ? (
        <Card>
          {about ? <Text style={styles.about}>{about}</Text> : null}
          <Text style={[styles.cardTitle, about ? styles.aboutDivider : null]}>{L.includes}</Text>
          {(
            [
              ['play-circle-outline', L.incVideo(clock(totalSec))],
              ['layers-outline', L.incParts(modules.length)],
              ['document-text-outline', L.incNotes],
              ['help-circle-outline', L.incAsk],
              ['ribbon-outline', L.incCert],
              ['bar-chart-outline', level],
            ] as [IconName, string][]
          ).map(([icon, text]) => (
            <View key={text} style={styles.iconLine}>
              <Icon name={icon} size={18} color={brand.muted} />
              <Text style={styles.body}>{text}</Text>
            </View>
          ))}
        </Card>
      ) : null}
      {tab === 'cert' ? <CertCard step={step} total={all.length} done={done} pct={pct} onOpen={goCert} /> : null}
    </View>
  );
}

function MainButton({ icon, label, onPress, quiet }: { icon: IconName; label: string; onPress: () => void; quiet?: boolean }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [quiet ? styles.btnQuiet : styles.btnMain, pressed && { opacity: 0.85 }]}>
      <Icon name={icon} size={17} color={quiet ? brand.ink : '#fff'} />
      <Text style={quiet ? styles.btnQuietText : styles.btnMainText}>{label}</Text>
    </Pressable>
  );
}

function CertCard({ step, total, done, pct, onOpen }: { step: Step; total: number; done: number; pct: number; onOpen: () => void }) {
  const { t } = useT();
  const L = t.learn;
  return (
    <Card>
      <View style={styles.certHead}>
        <View style={styles.iconLine}>
          <Icon name="ribbon-outline" size={18} color={brand.muted} />
          <Text style={styles.cardTitle}>{L.certTitle}</Text>
        </View>
        {step !== 'finished' && total > 0 ? <Text style={styles.muted}>{L.certLeft(total - done)}</Text> : null}
      </View>
      <Text style={styles.body}>{step === 'finished' ? L.certReady : L.certNeed(total)}</Text>
      {total > 0 ? <Bar pct={pct} tone="good" /> : null}
      <Pressable accessibilityRole="link" onPress={onOpen} style={styles.link} hitSlop={6}>
        <Text style={styles.linkText}>{L.seeCert}</Text>
        <Icon name="arrow-forward" size={15} color={brand.ink} />
      </Pressable>
    </Card>
  );
}

/** One lesson in the course content list: state circle, title, time or "Done", and Watch / Resume. */
export function LessonRow({ l, n, current, onPlay }: { l: Lesson; n: number; current: boolean; onPlay: () => void }) {
  const { t } = useT();
  const { fmtDate } = useFmt();
  const status = l.completed
    ? { text: t.learn.done, color: brand.ok }
    : l.locked
      ? { text: l.releaseAt ? t.tabs.opensOn(fmtDate(l.releaseAt)) : t.learn.locked, color: brand.muted }
      : l.watchedSec > 0 && l.type !== 'pdf'
        ? { text: t.learn.left(clock(l.durationSec - l.watchedSec)), color: brand.ink }
        : { text: l.type === 'pdf' ? 'PDF' : clock(l.durationSec), color: brand.muted };
  const action = l.locked ? null : l.completed ? t.learn.watch : l.watchedSec > 0 ? t.learn.resume : l.type === 'pdf' ? t.learn.read : t.learn.watch;

  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled: l.locked }} onPress={onPlay} style={({ pressed }) => [styles.lesson, current && { backgroundColor: '#f6f6f7' }, pressed && { opacity: 0.75 }]}>
      <View style={[styles.lessonDot, l.completed && styles.lessonDotDone, !l.completed && !l.locked && styles.lessonDotOpen]}>
        {l.completed ? <Icon name="checkmark" size={13} color={brand.ok} /> : l.locked ? <Icon name="lock-closed-outline" size={13} color={brand.muted} /> : <Text style={styles.lessonNum}>{n}</Text>}
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Text style={[styles.lessonTitle, l.locked && { color: brand.muted }]}>
          {l.title}
          {l.isPreview ? <Text style={styles.free}>{`  ${t.learn.free}`}</Text> : null}
        </Text>
        <Text style={[styles.lessonStatus, { color: status.color }]}>{status.text}</Text>
        {!l.completed && l.watchedSec > 0 && l.durationSec > 0 ? (
          <View style={{ marginTop: 4, maxWidth: 220 }}>
            <Bar pct={(l.watchedSec / l.durationSec) * 100} thin />
          </View>
        ) : null}
      </View>
      {action ? (
        <View style={[styles.lessonBtn, current && styles.lessonBtnOn]}>
          <Icon name={l.type === 'pdf' ? 'document-text-outline' : 'play'} size={13} color={current ? '#fff' : brand.ink} />
          <Text style={[styles.lessonBtnText, current && { color: '#fff' }]}>{action}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  back: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, alignSelf: 'flex-start' },
  backText: { fontFamily: font.medium, fontSize: 15, color: brand.muted },
  player: { aspectRatio: 16 / 9, borderRadius: 12, overflow: 'hidden', backgroundColor: '#111113', alignItems: 'center', justifyContent: 'center' },
  playerMsg: { alignItems: 'center', paddingHorizontal: 22, gap: 6 },
  playerIcon: { width: 52, height: 52, borderRadius: 26, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  playerTitle: { fontFamily: font.heavy, fontSize: 19, color: '#fff', textAlign: 'center' },
  playerSub: { fontFamily: font.regular, fontSize: 14.5, lineHeight: 20, color: 'rgba(255,255,255,0.86)', textAlign: 'center' },
  muted: { fontFamily: font.regular, fontSize: 14, color: brand.muted },
  captionTitle: { fontFamily: font.bold, fontSize: 16.5, lineHeight: 22, color: brand.ink },
  watchRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4 },
  h1: { fontFamily: font.heavy, fontSize: 24, lineHeight: 30, color: brand.ink, letterSpacing: -0.4 },
  meta: { fontFamily: font.regular, fontSize: 14.5, lineHeight: 21, color: brand.muted },
  btnMain: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 50, borderRadius: 8, backgroundColor: brand.accent, paddingHorizontal: 16 },
  btnMainText: { fontFamily: font.bold, fontSize: 16, color: '#fff' },
  btnQuiet: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 50, borderRadius: 8, borderWidth: 1, borderColor: brand.lineStrong, backgroundColor: brand.surface, paddingHorizontal: 16 },
  btnQuietText: { fontFamily: font.bold, fontSize: 16, color: brand.ink },
  content: { backgroundColor: brand.surface, borderRadius: 12, borderWidth: 1, borderColor: brand.line, overflow: 'hidden' },
  contentHead: { padding: 16, gap: 2, borderBottomWidth: 1, borderBottomColor: brand.line },
  contentTitle: { fontFamily: font.bold, fontSize: 16.5, color: brand.ink },
  part: { borderBottomWidth: 1, borderBottomColor: brand.line },
  partHead: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 13, minHeight: 60, backgroundColor: '#fbfbfb' },
  partDot: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: brand.lineStrong, backgroundColor: brand.surface },
  partDotDone: { backgroundColor: '#059669', borderColor: '#059669' },
  partDotHere: { backgroundColor: brand.ink, borderColor: brand.ink },
  partNum: { fontFamily: font.bold, fontSize: 12.5, color: brand.muted },
  partTitle: { fontFamily: font.bold, fontSize: 15, lineHeight: 20, color: brand.ink },
  partSub: { fontFamily: font.regular, fontSize: 12.5, color: brand.muted, marginTop: 2 },
  partNow: { fontFamily: font.bold, color: brand.accentDark },
  partEmpty: { fontFamily: font.regular, fontSize: 14, color: brand.muted, paddingHorizontal: 18, paddingVertical: 14, borderTopWidth: 1, borderTopColor: brand.line },
  lesson: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11, paddingLeft: 18, paddingRight: 12, minHeight: 58, borderTopWidth: 1, borderTopColor: brand.line, backgroundColor: brand.surface },
  lessonDot: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  lessonDotDone: { backgroundColor: brand.okBg, borderWidth: 1, borderColor: 'rgba(5,150,105,0.25)' },
  lessonDotOpen: { borderWidth: 1, borderColor: brand.lineStrong },
  lessonNum: { fontFamily: font.medium, fontSize: 12.5, color: brand.muted },
  lessonTitle: { fontFamily: font.medium, fontSize: 14.5, lineHeight: 20, color: brand.ink },
  free: { fontFamily: font.medium, fontSize: 12, color: brand.muted },
  lessonStatus: { fontFamily: font.regular, fontSize: 13.5 },
  lessonBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 36, paddingHorizontal: 11, borderRadius: 8, borderWidth: 1, borderColor: brand.line },
  lessonBtnOn: { backgroundColor: brand.accent, borderColor: brand.accent },
  lessonBtnText: { fontFamily: font.bold, fontSize: 13, color: brand.ink },
  cardTitle: { fontFamily: font.bold, fontSize: 16, color: brand.ink },
  stats: { flexDirection: 'row', borderWidth: 1, borderColor: brand.line, borderRadius: 8, marginTop: 4 },
  stat: { flex: 1, alignItems: 'center', paddingVertical: 11, paddingHorizontal: 4 },
  statValue: { fontFamily: font.heavy, fontSize: 20 },
  statLabel: { fontFamily: font.regular, fontSize: 12, color: brand.muted, textAlign: 'center', marginTop: 1 },
  iconLine: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  body: { flex: 1, fontFamily: font.regular, fontSize: 15, lineHeight: 21, color: brand.ink },
  about: { fontFamily: font.regular, fontSize: 15.5, lineHeight: 23, color: brand.ink },
  aboutDivider: { marginTop: 10, paddingTop: 14, borderTopWidth: 1, borderTopColor: brand.line },
  certHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  link: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, alignSelf: 'flex-start' },
  linkText: { fontFamily: font.medium, fontSize: 15, color: brand.ink },
});
