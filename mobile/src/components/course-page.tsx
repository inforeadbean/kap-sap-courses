import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useState } from 'react';
import { LayoutAnimation, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, Stop, LinearGradient as SvgGradient } from 'react-native-svg';

import { BtnFill, GradFill } from '@/components/glass';
import { Icon, type IconName } from '@/components/icon';
import { Bar, PlayBadge } from '@/components/ui';
import { assetUrl } from '@/lib/assets';
import { brand, cardSurface, font, glass, glassBtn, isGlass, softFill } from '@/lib/brand';
import { clock, DEFAULT_COVER, type Mine } from '@/lib/courses';
import type { CourseDetails } from '@/lib/home';
import { useFmt, useT } from '@/lib/i18n';
import { notify } from '@/lib/notify';
import type { Lesson, ProgramModule } from '@/lib/types';
import { useApi } from '@/lib/use-api';

type Step = 'empty' | 'start' | 'continue' | 'waiting' | 'finished';

export function openLesson(l: Lesson, lockedText: string) {
  if (l.locked) return notify(lockedText, '');
  router.push(`/lesson/${l.id}?title=${encodeURIComponent(l.title)}`);
}

/**
 * The course page (My learning with one course, and /course/[slug]). Rebuilt Dec 8 for students over 40
 * (user: "easy to use, much better UI/UX"): everything on one scrolling page, no tabs to find, big words and
 * big buttons.
 *   1. A big card with the lesson to play (photo, play button, lesson title on it, watched bar), the course name
 *      and ONE big button (Continue lesson N / Start / See my certificate / Watch again).
 *   2. "Your progress": a ring with the %, then Done / To watch / Opens later and the time left.
 *   3. "Course content": every part is its own card; the part you are on opens by itself and says "You are here".
 *      Each lesson is one big row with a round play button; the next lesson is marked "Next".
 *   4. About this course (Read more) and what it includes.
 *   5. The certificate card.
 * Every state is worded: start, continue, waiting for the next week, finished, no lessons yet.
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
  const allOpen = modules.length > 0 && modules.every((m) => opened.includes(m.id));
  const toggleAll = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setOpenIds(allOpen ? [] : modules.map((m) => m.id));
  };

  const play = (l: Lesson) => openLesson(l, L.lockedToast);
  const lessonNo = (l: Lesson) => all.indexOf(l) + 1;
  const partNo = (l: Lesson) => modules.findIndex((m) => m.id === l.moduleId) + 1;
  const poster = info.data?.coverUrl ?? assetUrl(course.cover || DEFAULT_COVER);
  const watchedPct = resume && resume.durationSec ? Math.min(100, (resume.watchedSec / resume.durationSec) * 100) : 0;
  const coach = course.coach?.name ?? info.data?.coach?.name ?? 'Bobby Singh';
  const about = course.description || info.data?.description || course.tagline || info.data?.tagline || '';
  const level = info.data?.level ?? course.level;
  const goCert = () => router.push('/certificates');

  // The lesson the big card plays (start or continue), else nothing.
  const playing = step === 'continue' || step === 'start' ? resume : undefined;

  return (
    <View style={{ gap: 16 }}>
      {canGoBack ? (
        <Pressable accessibilityRole="button" onPress={() => (router.canGoBack() ? router.back() : router.replace('/learn'))} style={styles.back} hitSlop={6}>
          <Icon name="arrow-back" size={20} color={brand.ink} />
          <Text style={styles.backText}>{L.backAll}</Text>
        </Pressable>
      ) : null}

      {/* 1. The big card: the lesson to play, the course, one button */}
      <View style={styles.hero}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={playing ? (step === 'continue' ? L.continueLesson(lessonNo(playing)) : L.startLesson(lessonNo(playing))) : undefined}
          disabled={!playing}
          onPress={() => playing && play(playing)}
          style={styles.player}
        >
          {poster ? <Image source={{ uri: poster }} contentFit="cover" style={[StyleSheet.absoluteFill, !playing && { opacity: 0.45 }]} transition={200} /> : null}
          <LinearGradient colors={['rgba(0,0,0,0.15)', 'rgba(0,0,0,0.05)', 'rgba(0,0,0,0.78)']} locations={[0, 0.4, 1]} style={StyleSheet.absoluteFill} />
          {playing ? (
            <>
              <View style={styles.playerChip}>
                <Text style={styles.playerChipText}>
                  {L.part(partNo(playing))} · {L.lessonOf(lessonNo(playing), all.length)}
                </Text>
              </View>
              <PlayBadge size="lg" />
              <View style={styles.playerFoot}>
                <Text style={styles.playerLesson} numberOfLines={2}>
                  {playing.title}
                </Text>
                {playing.type !== 'pdf' && playing.durationSec > 0 ? (
                  <View style={styles.watchRow}>
                    <View style={styles.watchTrack}>
                      <View style={[styles.watchFill, { width: `${watchedPct}%` }]}>
                        <GradFill />
                      </View>
                    </View>
                    <Text style={styles.watchText}>{L.watchedOfTime(clock(playing.watchedSec), clock(playing.durationSec))}</Text>
                  </View>
                ) : null}
              </View>
            </>
          ) : (
            <View style={styles.playerMsg}>
              <View style={[styles.playerIcon, step === 'finished' && { backgroundColor: '#059669' }]}>
                <Icon name={step === 'finished' ? 'ribbon-outline' : 'calendar-clear-outline'} size={28} color="#fff" />
              </View>
              <Text style={styles.playerTitle}>{step === 'finished' ? L.stepFinished : step === 'waiting' ? L.stepWaiting : L.partEmpty}</Text>
              <Text style={styles.playerSub}>{step === 'finished' ? L.finishedBody : step === 'waiting' ? waitingText : L.noLessonsYet}</Text>
            </View>
          )}
        </Pressable>

        <View style={styles.heroBody}>
          <Text style={styles.h1} accessibilityRole="header">
            {course.title}
          </Text>
          <View style={styles.metaRow}>
            <Meta icon="person-outline" text={`${L.by} ${coach}`} />
            <Meta icon="play-circle-outline" text={L.lessons(all.length)} />
            {totalSec > 0 ? <Meta icon="time-outline" text={clock(totalSec)} /> : null}
          </View>
          {playing ? (
            <MainButton icon="play" label={step === 'continue' ? L.continueLesson(lessonNo(playing)) : L.startLesson(lessonNo(playing))} onPress={() => play(playing)} />
          ) : step === 'finished' ? (
            <MainButton icon="ribbon-outline" label={L.seeCert} onPress={goCert} />
          ) : step === 'waiting' && all[0] ? (
            <MainButton icon="refresh" label={L.reviewCourse} onPress={() => play(all[0]!)} quiet />
          ) : null}
        </View>
      </View>

      {/* 2. Progress at a glance */}
      {all.length > 0 ? (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>{L.progressTitle}</Text>
          <View style={styles.progressRow}>
            <Ring pct={pct} done={step === 'finished'} />
            <View style={{ flex: 1, gap: 10 }}>
              <Count color={brand.ok} icon="checkmark-circle" label={L.statDone} n={done} />
              <Count color={brand.accent} icon="play-circle" label={L.statToWatch} n={toWatch.length} />
              {later.length > 0 ? <Count color={brand.muted} icon="lock-closed" label={L.statLater} n={later.length} /> : null}
            </View>
          </View>
          {leftSec > 0 && step !== 'finished' ? (
            <View style={styles.timeLeft}>
              <Icon name="hourglass-outline" size={17} color={brand.accent} />
              <Text style={styles.timeLeftText}>{L.timeLeft(clock(leftSec))}</Text>
            </View>
          ) : null}
        </View>
      ) : null}

      {/* 3. Course content: one card per part */}
      <View style={styles.sectionRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.section} accessibilityRole="header">
            {L.courseContent}
          </Text>
          <Text style={styles.sectionSub}>{L.contentDone(done, all.length, modules.length)}</Text>
        </View>
        {modules.length > 1 ? (
          <Pressable accessibilityRole="button" onPress={toggleAll} hitSlop={8} style={styles.allBtn}>
            <Text style={styles.allBtnText}>{allOpen ? L.closeAll : L.openAll}</Text>
          </Pressable>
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
        const sub = [when, closed && program ? L.partOpensWeek(m.weekFrom) : null, empty ? L.partEmpty : !closed ? L.lessons(total) : null].filter(Boolean).join(' · ');
        return (
          <View key={m.id} style={[styles.part, here && styles.partHere]}>
            <Pressable accessibilityRole="button" accessibilityState={{ expanded: isOpen }} onPress={() => toggle(m.id)} style={styles.partHead}>
              <View style={[styles.partDot, finished && styles.partDotDone, here && styles.partDotHere]}>
                {here ? <GradFill /> : null}
                {finished ? (
                  <Icon name="checkmark" size={18} color="#fff" />
                ) : closed ? (
                  <Icon name="lock-closed-outline" size={16} color={brand.muted} />
                ) : (
                  <Text style={[styles.partNum, here && { color: '#fff' }]}>{mi + 1}</Text>
                )}
              </View>
              <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
                {here ? (
                  <View style={styles.hereChip}>
                    <Text style={styles.hereChipText}>{L.partNow}</Text>
                  </View>
                ) : null}
                <Text style={styles.partTitle}>{m.title}</Text>
                {sub ? <Text style={styles.partSub}>{sub}</Text> : null}
                {!empty && !closed ? (
                  <View style={styles.partBar}>
                    <View style={{ flex: 1 }}>
                      <Bar pct={(mDone / total) * 100} thin tone={finished ? 'good' : undefined} />
                    </View>
                    <Text style={[styles.partCount, finished && { color: brand.ok }]}>
                      {mDone}/{total}
                    </Text>
                  </View>
                ) : null}
              </View>
              <View style={styles.chevron}>
                <Icon name={isOpen ? 'chevron-up' : 'chevron-down'} size={18} color={brand.ink} />
              </View>
            </Pressable>
            {isOpen ? (
              empty ? (
                <Text style={styles.partEmpty}>{L.partEmpty}</Text>
              ) : (
                <View style={styles.lessons}>
                  {m.lessons.map((l) => (
                    <LessonRow key={l.id} l={l} n={lessonNo(l)} current={resume?.id === l.id} onPlay={() => play(l)} />
                  ))}
                </View>
              )
            ) : null}
          </View>
        );
      })}
      {modules.length === 0 ? <Text style={[styles.card, styles.partEmptyCard]}>{L.noLessonsYet}</Text> : null}

      {/* 4. About this course */}
      <AboutCard
        about={about}
        includes={[
          ['play-circle-outline', L.incVideo(clock(totalSec))],
          ['layers-outline', L.incParts(modules.length)],
          ['document-text-outline', L.incNotes],
          ['help-circle-outline', L.incAsk],
          ['ribbon-outline', L.incCert],
          ...(level ? ([['bar-chart-outline', level]] as [IconName, string][]) : []),
        ]}
      />

      {/* 5. Certificate */}
      <CertCard step={step} total={all.length} done={done} pct={pct} onOpen={goCert} />
    </View>
  );
}

function Meta({ icon, text }: { icon: IconName; text: string }) {
  return (
    <View style={styles.meta}>
      <Icon name={icon} size={16} color={brand.muted} />
      <Text style={styles.metaText}>{text}</Text>
    </View>
  );
}

/** Big round progress ring with the % in the middle (red-to-coral, green when finished). */
function Ring({ pct, done }: { pct: number; done: boolean }) {
  const { t } = useT();
  const size = 104;
  const stroke = 11;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(100, pct));
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }} accessibilityLabel={t.learn.pctDone(p)}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Defs>
          <SvgGradient id="ring" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={done ? '#10b981' : glass.grad[0]} />
            <Stop offset="1" stopColor={done ? '#059669' : glass.grad[1]} />
          </SvgGradient>
        </Defs>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={brand.track} strokeWidth={stroke} fill="none" />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke="url(#ring)"
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${(c * p) / 100} ${c}`}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      <Text style={styles.ringPct}>{p}%</Text>
    </View>
  );
}

function Count({ color, icon, label, n }: { color: string; icon: IconName; label: string; n: number }) {
  return (
    <View style={styles.count}>
      <Icon name={icon} size={20} color={color} />
      <Text style={styles.countLabel}>{label}</Text>
      <Text style={[styles.countN, { color }]}>{n}</Text>
    </View>
  );
}

function MainButton({ icon, label, onPress, quiet }: { icon: IconName; label: string; onPress: () => void; quiet?: boolean }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [quiet ? styles.btnQuiet : styles.btnMain, pressed && { opacity: 0.85, transform: [{ scale: 0.99 }] }]}>
      <BtnFill when={!quiet} />
      <Icon name={icon} size={20} color={quiet ? brand.ink : '#fff'} />
      <Text style={quiet ? styles.btnQuietText : styles.btnMainText}>{label}</Text>
    </Pressable>
  );
}

function AboutCard({ about, includes }: { about: string; includes: [IconName, string][] }) {
  const { t } = useT();
  const [more, setMore] = useState(false);
  const long = about.length > 220;
  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>{t.learn.aboutCourse}</Text>
      {about ? (
        <>
          <Text style={styles.about} numberOfLines={long && !more ? 4 : undefined}>
            {about}
          </Text>
          {long ? (
            <Pressable accessibilityRole="button" onPress={() => setMore(!more)} hitSlop={8} style={styles.link}>
              <Text style={styles.linkText}>{more ? t.doubts.readLess : t.doubts.readMore}</Text>
              <Icon name={more ? 'chevron-up' : 'chevron-down'} size={16} color={brand.accent} />
            </Pressable>
          ) : null}
        </>
      ) : null}
      <Text style={[styles.cardTitleSmall, about ? styles.aboutDivider : null]}>{t.learn.includes}</Text>
      {includes.map(([icon, text]) => (
        <View key={text} style={styles.include}>
          <View style={styles.includeIcon}>
            <Icon name={icon} size={18} color={brand.accent} />
          </View>
          <Text style={styles.body}>{text}</Text>
        </View>
      ))}
    </View>
  );
}

function CertCard({ step, total, done, pct, onOpen }: { step: Step; total: number; done: number; pct: number; onOpen: () => void }) {
  const { t } = useT();
  const L = t.learn;
  const ready = step === 'finished';
  return (
    <View style={[styles.card, ready && styles.certReady]}>
      <View style={styles.certHead}>
        <View style={[styles.certIcon, ready && { backgroundColor: brand.okBg }]}>
          <Icon name="ribbon-outline" size={24} color={ready ? brand.ok : brand.accent} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={styles.cardTitle}>{L.certTitle}</Text>
          <Text style={styles.body}>{ready ? L.certReady : L.certNeed(total)}</Text>
        </View>
      </View>
      {total > 0 && !ready ? (
        <View style={{ gap: 6 }}>
          <Bar pct={pct} tone="good" />
          <Text style={styles.sectionSub}>{L.certLeft(total - done)}</Text>
        </View>
      ) : null}
      {/* When it is ready, the big button at the top already opens it */}
      {!ready ? <MainButton icon="ribbon-outline" label={L.seeCert} onPress={onOpen} quiet /> : null}
    </View>
  );
}

/**
 * One lesson: a big state circle (tick, lock or number), the title, a coloured status line, and a round play
 * button on the right. The whole row can be tapped. The next lesson is tinted and marked "Next".
 */
export function LessonRow({ l, n, current, onPlay }: { l: Lesson; n: number; current: boolean; onPlay: () => void }) {
  const { t } = useT();
  const { fmtDate } = useFmt();
  const status = l.completed
    ? { text: t.learn.done, color: brand.ok, icon: 'checkmark-circle' as IconName }
    : l.locked
      ? { text: l.releaseAt ? t.tabs.opensOn(fmtDate(l.releaseAt)) : t.learn.locked, color: brand.muted, icon: 'lock-closed-outline' as IconName }
      : l.watchedSec > 0 && l.type !== 'pdf'
        ? { text: t.learn.left(clock(l.durationSec - l.watchedSec)), color: brand.accent, icon: 'time-outline' as IconName }
        : { text: l.type === 'pdf' ? 'PDF' : clock(l.durationSec), color: brand.muted, icon: (l.type === 'pdf' ? 'document-text-outline' : 'time-outline') as IconName };
  const action = l.locked ? null : l.completed ? t.learn.watch : l.watchedSec > 0 ? t.learn.resume : l.type === 'pdf' ? t.learn.read : t.learn.watch;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${n}. ${l.title}. ${status.text}${action ? `. ${action}` : ''}`}
      accessibilityState={{ disabled: l.locked }}
      onPress={onPlay}
      style={({ pressed }) => [styles.lesson, current && styles.lessonCurrent, pressed && { opacity: 0.75 }]}
    >
      <View style={[styles.lessonDot, l.completed && styles.lessonDotDone, l.locked && styles.lessonDotLocked]}>
        {l.completed ? <Icon name="checkmark" size={17} color="#fff" /> : l.locked ? <Icon name="lock-closed-outline" size={15} color={brand.muted} /> : <Text style={[styles.lessonNum, current && { color: brand.accent }]}>{n}</Text>}
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
        {current ? (
          <View style={styles.nextChip}>
            <Text style={styles.nextChipText}>{t.learn.nextUp}</Text>
          </View>
        ) : null}
        <Text style={[styles.lessonTitle, l.locked && { color: brand.muted }]}>
          {l.title}
          {l.isPreview ? <Text style={styles.free}>{`  ${t.learn.free}`}</Text> : null}
        </Text>
        <View style={styles.statusRow}>
          <Icon name={status.icon} size={15} color={status.color} />
          <Text style={[styles.lessonStatus, { color: status.color }]}>{status.text}</Text>
        </View>
        {!l.completed && l.watchedSec > 0 && l.durationSec > 0 ? (
          <View style={{ marginTop: 3, maxWidth: 240 }}>
            <Bar pct={(l.watchedSec / l.durationSec) * 100} thin />
          </View>
        ) : null}
      </View>
      {action ? (
        <View style={[styles.lessonPlay, current && styles.lessonPlayOn]} accessibilityElementsHidden importantForAccessibility="no">
          {current ? <GradFill /> : null}
          <Icon name={l.type === 'pdf' ? 'document-text-outline' : l.completed ? 'refresh' : 'play'} size={l.type === 'pdf' || l.completed ? 18 : 19} color={current ? '#fff' : brand.accent} />
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  back: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, alignSelf: 'flex-start' },
  backText: { fontFamily: font.bold, fontSize: 16, color: brand.ink },

  hero: { ...cardSurface, overflow: 'hidden' },
  player: { aspectRatio: 16 / 9, margin: 8, marginBottom: 0, borderRadius: isGlass ? 16 : 10, overflow: 'hidden', backgroundColor: '#111113', alignItems: 'center', justifyContent: 'center' },
  playerChip: { position: 'absolute', top: 10, left: 10, backgroundColor: 'rgba(255,255,255,0.88)', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5 },
  playerChipText: { fontFamily: font.bold, fontSize: 13, color: brand.ink },
  playerFoot: { position: 'absolute', left: 14, right: 14, bottom: 12, gap: 8 },
  playerLesson: { fontFamily: font.heavy, fontSize: 18, lineHeight: 23, color: '#fff' },
  watchRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  watchTrack: { flex: 1, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.3)', overflow: 'hidden' },
  watchFill: { height: 6, borderRadius: 3, overflow: 'hidden', backgroundColor: brand.accent },
  watchText: { fontFamily: font.bold, fontSize: 13, color: '#fff' },
  playerMsg: { alignItems: 'center', paddingHorizontal: 22, gap: 6 },
  playerIcon: { width: 58, height: 58, borderRadius: 29, backgroundColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  playerTitle: { fontFamily: font.heavy, fontSize: 20, color: '#fff', textAlign: 'center' },
  playerSub: { fontFamily: font.medium, fontSize: 15, lineHeight: 21, color: 'rgba(255,255,255,0.9)', textAlign: 'center' },
  heroBody: { padding: 16, gap: 12 },
  h1: { fontFamily: font.heavy, fontSize: 25, lineHeight: 31, color: brand.ink, letterSpacing: -0.4 },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, rowGap: 6 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  metaText: { fontFamily: font.bold, fontSize: 14.5, color: brand.muted },
  btnMain: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, minHeight: 56, borderRadius: 16, backgroundColor: brand.accent, paddingHorizontal: 16, ...glassBtn },
  btnMainText: { fontFamily: font.heavy, fontSize: 17.5, color: '#fff' },
  btnQuiet: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, minHeight: 54, borderRadius: 16, borderWidth: 1, borderColor: brand.lineStrong, backgroundColor: 'rgba(255,255,255,0.8)', paddingHorizontal: 16 },
  btnQuietText: { fontFamily: font.heavy, fontSize: 17, color: brand.ink },

  card: { ...cardSurface, padding: 16, gap: 12 },
  cardTitle: { fontFamily: font.heavy, fontSize: 18, color: brand.ink },
  cardTitleSmall: { fontFamily: font.heavy, fontSize: 16.5, color: brand.ink },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: 18 },
  ringPct: { fontFamily: font.heavy, fontSize: 24, color: brand.ink, letterSpacing: -0.5 },
  count: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  countLabel: { flex: 1, fontFamily: font.bold, fontSize: 16, color: brand.ink },
  countN: { fontFamily: font.heavy, fontSize: 20, minWidth: 28, textAlign: 'right' },
  timeLeft: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderRadius: 14, backgroundColor: brand.tint },
  timeLeftText: { flex: 1, fontFamily: font.bold, fontSize: 15, color: brand.ink },

  sectionRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4 },
  section: { fontFamily: font.heavy, fontSize: 21, color: brand.ink },
  sectionSub: { fontFamily: font.medium, fontSize: 14.5, color: brand.muted },
  allBtn: { minHeight: 40, paddingHorizontal: 14, borderRadius: 999, justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.75)', borderWidth: 1, borderColor: brand.lineStrong },
  allBtnText: { fontFamily: font.bold, fontSize: 14, color: brand.ink },

  part: { ...cardSurface, overflow: 'hidden' },
  partHere: isGlass ? { borderColor: 'rgba(227,38,47,0.35)', borderWidth: 1.5 } : { borderColor: brand.accent },
  partHead: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, minHeight: 72 },
  partDot: { width: 42, height: 42, borderRadius: 21, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: brand.lineStrong, backgroundColor: 'rgba(255,255,255,0.85)' },
  partDotDone: { backgroundColor: '#059669', borderColor: '#059669' },
  partDotHere: { borderColor: 'transparent' },
  partNum: { fontFamily: font.heavy, fontSize: 17, color: brand.ink },
  hereChip: { alignSelf: 'flex-start', backgroundColor: brand.tint, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 },
  hereChipText: { fontFamily: font.heavy, fontSize: 12, color: brand.accent, letterSpacing: 0.3 },
  partTitle: { fontFamily: font.heavy, fontSize: 17, lineHeight: 22, color: brand.ink },
  partSub: { fontFamily: font.medium, fontSize: 14, color: brand.muted },
  partBar: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4 },
  partCount: { fontFamily: font.heavy, fontSize: 14, color: brand.ink },
  chevron: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: softFill },
  partEmpty: { fontFamily: font.medium, fontSize: 15, color: brand.muted, paddingHorizontal: 18, paddingVertical: 16, borderTopWidth: 1, borderTopColor: brand.line },
  partEmptyCard: { fontFamily: font.medium, fontSize: 15, color: brand.muted },
  lessons: { borderTopWidth: 1, borderTopColor: brand.line },

  lesson: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14, paddingHorizontal: 14, minHeight: 76, borderTopWidth: 1, borderTopColor: brand.line },
  lessonCurrent: { backgroundColor: isGlass ? 'rgba(227,38,47,0.06)' : softFill },
  lessonDot: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: brand.lineStrong, backgroundColor: 'rgba(255,255,255,0.8)' },
  lessonDotDone: { backgroundColor: '#10b981', borderColor: '#10b981' },
  lessonDotLocked: { backgroundColor: softFill, borderColor: 'transparent' },
  lessonNum: { fontFamily: font.heavy, fontSize: 15, color: brand.ink },
  nextChip: { alignSelf: 'flex-start', backgroundColor: brand.accent, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 2 },
  nextChipText: { fontFamily: font.heavy, fontSize: 11.5, color: '#fff', letterSpacing: 0.4 },
  lessonTitle: { fontFamily: font.bold, fontSize: 16, lineHeight: 21, color: brand.ink },
  free: { fontFamily: font.medium, fontSize: 13, color: brand.muted },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  lessonStatus: { fontFamily: font.bold, fontSize: 14 },
  lessonPlay: { width: 46, height: 46, borderRadius: 23, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: 'rgba(227,38,47,0.3)', backgroundColor: 'rgba(255,255,255,0.85)', paddingLeft: 2 },
  lessonPlayOn: { borderColor: 'transparent', boxShadow: isGlass ? glass.glow : undefined },

  about: { fontFamily: font.medium, fontSize: 16, lineHeight: 24, color: brand.ink },
  aboutDivider: { marginTop: 4, paddingTop: 14, borderTopWidth: 1, borderTopColor: brand.line },
  include: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  includeIcon: { width: 38, height: 38, borderRadius: 12, backgroundColor: brand.tint, alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1, fontFamily: font.medium, fontSize: 15.5, lineHeight: 22, color: brand.ink },
  link: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 36, alignSelf: 'flex-start' },
  linkText: { fontFamily: font.bold, fontSize: 15, color: brand.accent },

  certReady: { borderColor: 'rgba(16,185,129,0.35)' },
  certHead: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  certIcon: { width: 52, height: 52, borderRadius: 16, backgroundColor: brand.tint, alignItems: 'center', justifyContent: 'center' },
});
