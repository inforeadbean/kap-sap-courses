import { LinearGradient } from 'expo-linear-gradient';
import { BtnFill, GradFill } from '@/components/glass';
import { router, useLocalSearchParams } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type GestureResponderEvent } from 'react-native';

import { LessonRow, openLesson } from '@/components/course-page';
import { Icon, type IconName } from '@/components/icon';
import { TabPage } from '@/components/kap';
import { LessonTabs } from '@/components/lesson-tabs';
import { Async, Bar, Card, PlayBadge } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { brand, font, cardSurface, glass, softFill } from '@/lib/brand';
import { clock, summarize, useMyCourses, type Mine } from '@/lib/courses';
import { useT } from '@/lib/i18n';
import { notify } from '@/lib/notify';
import type { Lesson, LessonStream } from '@/lib/types';
import { useApi } from '@/lib/use-api';

const HEARTBEAT_MS = 8000;
const HIDE_AFTER = 2600;
const NEXT_COUNTDOWN = 8;
const DONE_AT = 0.9;
const GOLD = '#f5b301';

const mmss = (s: number) => {
  const v = Math.max(0, Math.floor(s));
  const h = Math.floor(v / 3600);
  const m = Math.floor((v % 3600) / 60);
  const sec = String(v % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
};

/**
 * One lesson, the same as the website's lesson page: course name and "Lesson n of N", the player, a line with the
 * length and how far was watched, Mark as done + Next lesson, the previous lesson, the lesson tabs (Overview /
 * My notes / Questions / Files) and the course's lesson list.
 */
export default function LessonScreen() {
  const { id, title } = useLocalSearchParams<{ id: string; title?: string }>();
  const lessonId = Number(id);
  const { t } = useT();
  const data = useMyCourses();

  const found = data.courses.map(summarize).find((m) => m.all.some((l) => l.id === lessonId));
  const lesson = found?.all.find((l) => l.id === lessonId);

  return (
    <TabPage back onRefresh={data.reload}>
      <Async loading={data.loading && !found} error={found ? null : data.error} onRetry={data.reload}>
        {found && lesson ? (
          <LessonBody key={lesson.id} mine={found} lesson={lesson} />
        ) : !data.loading ? (
          <Card>
            <Text style={styles.h1}>{title ?? t.player.notOpenTitle}</Text>
            <Text style={styles.muted}>{t.player.notOpenBody}</Text>
          </Card>
        ) : null}
      </Async>
    </TabPage>
  );
}

function LessonBody({ mine, lesson }: { mine: Mine; lesson: Lesson }) {
  const { t } = useT();
  const P = t.player;
  const { course, all, modules } = mine;
  const index = all.findIndex((l) => l.id === lesson.id);
  const prev = index > 0 ? all[index - 1] : undefined;
  const next = all[index + 1];
  const nextOpen = next && !next.locked ? next : undefined;

  const [completed, setCompleted] = useState(lesson.completed);
  const [time, setTime] = useState(0);
  const [watched, setWatched] = useState(lesson.watchedSec);
  const seekRef = useRef<((s: number) => void) | null>(null);
  const markRef = useRef<(() => void) | null>(null);

  const units = P.units;
  const lengthLabel = (sec: number) => {
    if (sec < 60) return `${sec} ${units.sec}`;
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    if (h) return `${h} ${units.hr} ${m} ${units.min}`;
    return s ? `${m} ${units.min} ${s} ${units.sec}` : `${m} ${units.min}`;
  };

  const isVideo = lesson.type !== 'pdf';
  const canMark = completed || watched / (lesson.durationSec || 1) >= DONE_AT;
  const doneCount = all.filter((l) => (l.id === lesson.id ? completed : l.completed)).length;
  const goNext = () => nextOpen && router.replace(`/lesson/${nextOpen.id}?title=${encodeURIComponent(nextOpen.title)}`);

  const part = modules.find((m) => m.id === lesson.moduleId)?.title;
  const watchedPct = isVideo && lesson.durationSec ? Math.min(100, Math.round((watched / lesson.durationSec) * 100)) : 0;

  return (
    <>
      {/* The player sits first, like a cinema screen; everything about the lesson follows under it */}
      <View style={styles.stage}>
        {lesson.locked ? (
          <Placeholder icon="lock-closed-outline" title={P.notOpenTitle} body={P.notOpenBody} />
        ) : !isVideo ? (
          <Placeholder icon="document-text-outline" title={P.pdfTitle} body={P.pdfBody}>
            <Pressable accessibilityRole="button" onPress={() => notify(P.downloadSoon, '')} style={styles.lightBtn}>
              <Text style={styles.lightBtnText}>{P.download}</Text>
            </Pressable>
          </Placeholder>
        ) : (
          <StreamPlayer
            lesson={lesson}
            completed={completed}
            nextOpen={nextOpen}
            onNext={goNext}
            onTime={setTime}
            onWatched={setWatched}
            onCompleted={() => setCompleted(true)}
            seekRef={seekRef}
            markRef={markRef}
          />
        )}
      </View>

      {/* About this lesson: where it sits, its name, length and state, and the one action that matters */}
      <View style={styles.info}>
        <View style={styles.chips}>
          <View style={[styles.chip, styles.chipAccent]}>
            <Text style={[styles.chipText, { color: brand.accent }]} numberOfLines={1}>
              {course.title}
            </Text>
          </View>
          <View style={styles.chip}>
            <Text style={styles.chipText}>{t.learn.lessonOf(index + 1, all.length)}</Text>
          </View>
        </View>
        <Text style={styles.h1}>{lesson.title}</Text>
        <View style={styles.meta}>
          <Meta icon={isVideo ? 'time-outline' : 'document-text-outline'} text={isVideo ? lengthLabel(lesson.durationSec) : P.notes} />
          {part ? <Meta icon="layers-outline" text={part} /> : null}
          {/* Done shows once, on the big button below; a locked lesson gets a small lock here */}
          {lesson.locked ? (
            <View style={styles.state}>
              <Icon name="lock-closed-outline" size={13} color={brand.muted} />
            </View>
          ) : null}
        </View>

        {isVideo && !completed && !lesson.locked ? (
          <View style={{ gap: 6 }}>
            <View style={styles.progressHead}>
              <Text style={styles.small}>{watched > 0 ? P.watchedUpTo(mmss(watched)) : P.autosave}</Text>
              <Text style={styles.progressPct}>{watchedPct}%</Text>
            </View>
            <Bar pct={watchedPct} thin />
          </View>
        ) : null}

        {!lesson.locked ? (
          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: completed || !canMark }}
              onPress={() => {
                if (completed) return;
                if (!canMark) return notify(P.markDoneHint, '');
                markRef.current?.();
              }}
              style={({ pressed }) => [styles.markBtn, completed && styles.markDone, !completed && canMark && styles.markReady, pressed && !completed && { opacity: 0.85 }]}
            >
              {!completed && canMark ? <BtnFill /> : null}
              <Icon name={completed ? 'checkmark-circle' : 'checkmark-circle-outline'} size={20} color={completed ? brand.ok : canMark ? '#fff' : brand.muted} />
              <Text style={[styles.markText, { color: completed ? brand.ok : canMark ? '#fff' : brand.muted }]}>{completed ? P.done : P.markDone}</Text>
            </Pressable>
            {prev && !prev.locked ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${P.prevLesson}: ${prev.title}`}
                onPress={() => router.replace(`/lesson/${prev.id}?title=${encodeURIComponent(prev.title)}`)}
                style={({ pressed }) => [styles.prevBtn, pressed && { opacity: 0.8 }]}
              >
                <Icon name="play-back" size={18} color={brand.ink} />
              </Pressable>
            ) : null}
          </View>
        ) : null}
        {!completed && !canMark && isVideo && !lesson.locked ? <Text style={styles.small}>{P.markDoneHint}</Text> : null}
      </View>

      {/* Up next: the next lesson as one big card (or the way back when this was the last one) */}
      {!lesson.locked ? (
        next ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => (nextOpen ? goNext() : openLesson(next, t.learn.lockedToast))}
            style={({ pressed }) => [styles.upNext, pressed && { opacity: 0.92 }]}
          >
            <GradFill deep />
            <View style={styles.upBubble} />
            <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
              <Text style={styles.upKicker}>
                {t.home.upNext} · {t.learn.lessonOf(index + 2, all.length)}
              </Text>
              <Text style={styles.upTitle} numberOfLines={2}>
                {next.title}
              </Text>
              <Text style={styles.upMeta}>{next.type === 'pdf' ? P.notes : lengthLabel(next.durationSec)}</Text>
            </View>
            <View style={styles.upPlay}>
              <Icon name={nextOpen ? 'play' : 'lock-closed'} size={nextOpen ? 22 : 18} color={brand.accent} />
            </View>
          </Pressable>
        ) : (
          <Pressable accessibilityRole="button" onPress={() => (router.canGoBack() ? router.back() : router.replace(`/course/${course.slug}`))} style={({ pressed }) => [styles.finishCard, pressed && { opacity: 0.9 }]}>
            <View style={styles.finishIcon}>
              <Icon name="trophy-outline" size={22} color={brand.ok} />
            </View>
            <Text style={[styles.prevTitle, { flex: 1 }]}>{P.back}</Text>
            <Icon name="chevron-forward" size={18} color={brand.placeholder} />
          </Pressable>
        )
      ) : null}

      {!lesson.locked ? (
        <LessonTabs
          lesson={lesson}
          partLabel={modules.find((m) => m.id === lesson.moduleId)?.title ?? course.title}
          lengthLabel={isVideo ? lengthLabel(lesson.durationSec) : P.notes}
          time={time}
          onSeek={(s) => seekRef.current?.(s)}
        />
      ) : null}

      <View style={styles.list}>
        <View style={styles.listHead}>
          <Text style={styles.listTitle}>{P.listTitle}</Text>
          <View style={styles.listMeta}>
            <Text style={styles.small}>{P.doneOf(doneCount, all.length)}</Text>
            <Text style={styles.listPct}>{all.length ? Math.round((doneCount / all.length) * 100) : 0}%</Text>
          </View>
          <Bar pct={all.length ? (doneCount / all.length) * 100 : 0} />
        </View>
        {modules.map((m) => (
          <View key={m.id}>
            {modules.length > 1 ? (
              <View style={styles.partHead}>
                <Text style={styles.partTitle}>{m.title}</Text>
                <Text style={styles.small}>{t.learn.partMeta(m.lessons.length, clock(m.lessons.reduce((a, l) => a + l.durationSec, 0)))}</Text>
              </View>
            ) : null}
            {m.lessons.map((l) => (
              <LessonRow
                key={l.id}
                l={l.id === lesson.id ? { ...l, completed } : l}
                n={all.findIndex((x) => x.id === l.id) + 1}
                current={l.id === lesson.id}
                onPlay={() => (l.id === lesson.id ? undefined : l.locked ? openLesson(l, t.learn.lockedToast) : router.replace(`/lesson/${l.id}?title=${encodeURIComponent(l.title)}`))}
              />
            ))}
          </View>
        ))}
      </View>
    </>
  );
}

function Meta({ icon, text }: { icon: IconName; text: string }) {
  return (
    <View style={styles.metaItem}>
      <Icon name={icon} size={14} color={brand.muted} />
      <Text style={styles.metaText} numberOfLines={1}>
        {text}
      </Text>
    </View>
  );
}

function Placeholder({ icon, title, body, children }: { icon: IconName; title: string; body: string; children?: React.ReactNode }) {
  return (
    <View style={[styles.frame, styles.placeholder]}>
      <View style={styles.phIcon}>
        <Icon name={icon} size={24} color="rgba(255,255,255,0.85)" />
      </View>
      <Text style={styles.phTitle}>{title}</Text>
      <Text style={styles.phBody}>{body}</Text>
      {children}
    </View>
  );
}

type PlayerProps = {
  lesson: Lesson;
  completed: boolean;
  nextOpen: Lesson | undefined;
  onNext: () => void;
  onTime: (s: number) => void;
  onWatched: (s: number) => void;
  onCompleted: () => void;
  seekRef: React.RefObject<((s: number) => void) | null>;
  markRef: React.RefObject<(() => void) | null>;
};

function StreamPlayer(props: PlayerProps) {
  const { t } = useT();
  const stream = useApi<LessonStream>(`/lessons/${props.lesson.id}/stream`);
  if (stream.error || (!stream.loading && !stream.data)) {
    return <Placeholder icon="hourglass-outline" title={t.player.preparingTitle} body={t.player.preparingBody} />;
  }
  if (!stream.data) {
    return (
      <View style={[styles.frame, styles.placeholder]}>
        <ActivityIndicator color="#fff" accessibilityLabel={t.player.loading} />
      </View>
    );
  }
  return <Player {...props} stream={stream.data} />;
}

/**
 * The website's minimal player for phones. The video fills the frame; nothing is on it until the first play (a big
 * play button, "Continue from 12:30", "Start from the beginning", the length). Then a tap shows or hides the
 * controls: 10 sec back and play / pause in the middle, the bar with the watched part and a gold "You stopped here"
 * tick, the time, sound and full screen at the bottom. They fade 2.6 s after the last tap while it plays.
 * No skipping ahead: the bar only seeks inside what was watched, anything that moves the playhead further is put
 * back, and the server applies the same rule to the progress it records. At the end the lesson is marked done
 * (90% watched) and the next lesson starts after 8 seconds unless the student stays.
 */
function Player({ lesson, stream, completed, nextOpen, onNext, onTime, onWatched, onCompleted, seekRef, markRef }: PlayerProps & { stream: LessonStream }) {
  const { t } = useT();
  const P = t.player;
  const { session } = useAuth();
  const token = session?.token;
  const duration = stream.durationSec || lesson.durationSec;
  const resumeAt = !completed && stream.watchedSec > 5 && stream.watchedSec < duration - 5 ? stream.watchedSec : null;

  const player = useVideoPlayer(stream.url, (p) => {
    p.loop = false;
    p.timeUpdateEventInterval = 0.5;
  });
  const view = useRef<ComponentRef<typeof VideoView>>(null);
  const barRef = useRef<ComponentRef<typeof Pressable>>(null);

  const [started, setStarted] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [buffering, setBuffering] = useState(false);
  const [ended, setEnded] = useState(false);
  const [muted, setMuted] = useState(false);
  const [showUi, setShowUi] = useState(true);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [time, setTime] = useState(0);
  const [furthest, setFurthest] = useState(stream.watchedSec);

  // Once the lesson is done the whole bar is open.
  const free = completed;
  const furthestRef = useRef(stream.watchedSec);
  const posRef = useRef(0);
  const sent = useRef(-1);
  const completedRef = useRef(completed);
  completedRef.current = completed;
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const sendProgress = useCallback(async () => {
    const position = Math.floor(posRef.current);
    if (!token || position <= 0 || position === sent.current) return;
    sent.current = position;
    try {
      await api(`/lessons/${lesson.id}/progress`, { method: 'POST', token, body: JSON.stringify({ position }) });
    } catch {
      /* a missed heartbeat is fine, the next one carries on */
    }
  }, [lesson.id, token]);

  const complete = useCallback(
    async (quiet: boolean) => {
      if (completedRef.current) return true;
      try {
        sent.current = -1;
        await sendProgress();
        await api(`/lessons/${lesson.id}/complete`, { method: 'POST', token });
        completedRef.current = true;
        onCompleted();
        if (!quiet) notify(P.marked, '');
        return true;
      } catch (e) {
        if (!quiet) notify(P.markDoneHint, e instanceof Error ? e.message : '');
        return false;
      }
    },
    [lesson.id, token, sendProgress, onCompleted, P.marked, P.markDoneHint],
  );

  const wake = useCallback(() => {
    setShowUi(true);
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => setShowUi(false), HIDE_AFTER);
  }, []);
  useEffect(() => {
    if (!playing) {
      if (hideTimer.current) clearTimeout(hideTimer.current);
      setShowUi(true);
    }
  }, [playing]);
  useEffect(() => () => void (hideTimer.current && clearTimeout(hideTimer.current)), []);

  useEffect(() => {
    const subs = [
      player.addListener('timeUpdate', ({ currentTime }) => {
        // Something moved the playhead past what was watched (a native gesture, full screen): put it back.
        if (!completedRef.current && currentTime > furthestRef.current + 2) {
          player.currentTime = furthestRef.current;
          return;
        }
        posRef.current = currentTime;
        setTime(currentTime);
        onTime(currentTime);
        if (currentTime > furthestRef.current) {
          furthestRef.current = currentTime;
          setFurthest(currentTime);
          onWatched(currentTime);
        }
      }),
      player.addListener('playingChange', ({ isPlaying }) => {
        setPlaying(isPlaying);
        if (isPlaying) {
          setEnded(false);
          setCountdown(null);
        } else void sendProgress();
      }),
      player.addListener('statusChange', ({ status }) => setBuffering(status === 'loading')),
      player.addListener('mutedChange', ({ muted: m }) => setMuted(m)),
      player.addListener('playToEnd', () => {
        posRef.current = duration;
        setEnded(true);
        setPlaying(false);
        void (async () => {
          const ok = completedRef.current || furthestRef.current / (duration || 1) >= DONE_AT ? await complete(true) : false;
          if (ok && nextOpen) setCountdown(NEXT_COUNTDOWN);
          else void sendProgress();
        })();
      }),
    ];
    return () => subs.forEach((s) => s.remove());
  }, [player, sendProgress, complete, duration, nextOpen, onTime, onWatched]);

  // Heartbeat while playing, and a last one when leaving the screen.
  useEffect(() => {
    if (!playing) return;
    const iv = setInterval(() => void sendProgress(), HEARTBEAT_MS);
    return () => clearInterval(iv);
  }, [playing, sendProgress]);
  useEffect(() => () => void sendProgress(), [sendProgress]);

  // Next lesson countdown.
  useEffect(() => {
    if (countdown === null) return;
    if (countdown <= 0) {
      onNext();
      return;
    }
    const tm = setTimeout(() => setCountdown((c) => (c === null ? null : c - 1)), 1000);
    return () => clearTimeout(tm);
  }, [countdown, onNext]);

  const seekTo = useCallback(
    (seconds: number) => {
      if (!Number.isFinite(seconds)) return;
      const limit = completedRef.current ? duration : furthestRef.current;
      const target = Math.max(0, Math.min(seconds, limit));
      player.currentTime = target;
      posRef.current = target;
      setTime(target);
      onTime(target);
    },
    [player, duration, onTime],
  );

  const start = (fromStart = false) => {
    const at = fromStart ? 0 : (resumeAt ?? 0);
    player.currentTime = at;
    posRef.current = at;
    setTime(at);
    setStarted(true);
    setEnded(false);
    setCountdown(null);
    player.play();
    wake();
  };

  const togglePlay = () => {
    if (!started) return start();
    if (playing) player.pause();
    else {
      if (ended) return start(true);
      player.play();
      wake();
    }
  };

  // The lesson tabs (a note's time stamp) and the Mark as done button talk to the player through these.
  useEffect(() => {
    seekRef.current = (s: number) => {
      if (!started) setStarted(true);
      seekTo(s);
      wake();
    };
    markRef.current = () => void complete(false);
  });

  const back10 = () => {
    seekTo(posRef.current - 10);
    wake();
  };

  const onSurface = () => {
    if (!started || ended) return;
    if (showUi && playing) {
      if (hideTimer.current) clearTimeout(hideTimer.current);
      setShowUi(false);
    } else if (playing) wake();
    else setShowUi(true);
  };

  const onBarPress = (e: GestureResponderEvent) => {
    const pageX = e.nativeEvent.pageX;
    barRef.current?.measureInWindow((x, _y, w) => {
      if (w > 0 && Number.isFinite(pageX)) seekTo(Math.min(1, Math.max(0, (pageX - x) / w)) * duration);
    });
    wake();
  };

  const pct = (s: number) => (duration > 0 ? Math.max(0, Math.min(100, (s / duration) * 100)) : 0);
  const stoppedAt = resumeAt;

  return (
    <View style={styles.frame}>
      <VideoView ref={view} player={player} style={StyleSheet.absoluteFill} nativeControls={false} contentFit="contain" fullscreenOptions={{ enable: true }} />

      {/* Tap the video to show or hide the controls */}
      <Pressable accessibilityLabel={playing ? P.pause : P.resume} onPress={onSurface} style={StyleSheet.absoluteFill} />

      {started && buffering && playing ? (
        <View pointerEvents="none" style={styles.center}>
          <ActivityIndicator size="large" color="#fff" accessibilityLabel={P.loading} />
        </View>
      ) : null}

      {/* Big round buttons in the middle: 10 sec back and play / pause */}
      {started && !ended && showUi ? (
        <View pointerEvents="box-none" style={[styles.center, styles.dim, { flexDirection: 'row', gap: 32 }]}>
          <Pressable accessibilityRole="button" accessibilityLabel={P.back10} onPress={back10} style={styles.roundSm}>
            <Icon name="play-back" size={20} color="#fff" />
            <Text style={styles.roundLabel}>10</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={playing ? P.pause : P.resume} onPress={togglePlay} style={styles.roundLg}>
            <View style={{ marginLeft: playing ? 0 : 3 }}>
              <Icon name={playing ? 'pause' : 'play'} size={30} color="#fff" />
            </View>
          </Pressable>
          <View style={{ width: 48 }} />
        </View>
      ) : null}

      {/* Start screen: one big play button */}
      {!started ? (
        <View style={StyleSheet.absoluteFill}>
          <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.35)' }]} />
          <Pressable accessibilityRole="button" accessibilityLabel={resumeAt ? P.continueFrom(mmss(resumeAt)) : P.play} onPress={() => start()} style={styles.startBtn}>
            <PlayBadge size="lg" />
            <View style={styles.startPill}>
              <Text style={styles.startPillText}>{resumeAt ? P.continueFrom(mmss(resumeAt)) : P.play}</Text>
            </View>
          </Pressable>
          {resumeAt !== null ? (
            <Pressable accessibilityRole="button" onPress={() => start(true)} style={styles.fromStart}>
              <Icon name="refresh" size={15} color="#fff" />
              <Text style={styles.fromStartText}>{P.fromStart}</Text>
            </Pressable>
          ) : null}
          <View pointerEvents="none" style={styles.lengthChip}>
            <Text style={styles.lengthChipText}>{mmss(duration)}</Text>
          </View>
        </View>
      ) : null}

      {/* End screen */}
      {ended ? (
        <View style={[StyleSheet.absoluteFill, styles.endWrap]}>
          <View style={styles.endTick}>
            <Icon name="checkmark" size={22} color="#34d399" />
          </View>
          <Text style={styles.endTitle}>{P.wellDone}</Text>
          {nextOpen ? (
            <Text style={styles.endSub} numberOfLines={1}>
              {P.nextTitle(nextOpen.title)}
              {countdown !== null && countdown > 0 ? P.startsIn(countdown) : ''}
            </Text>
          ) : null}
          <View style={styles.endBtns}>
            {nextOpen ? (
              <Pressable accessibilityRole="button" onPress={onNext} style={[styles.endBtn, { backgroundColor: '#fff', overflow: 'hidden' }]}>
                <Text style={[styles.endBtnText, { color: brand.ink }]}>{P.nextLesson}</Text>
                <Icon name="arrow-forward" size={18} color={brand.ink} />
                {countdown !== null ? (
                  <View style={styles.countTrack}>
                    <View style={[styles.countFill, { width: `${((NEXT_COUNTDOWN - countdown) / NEXT_COUNTDOWN) * 100}%` }]} />
                  </View>
                ) : null}
              </Pressable>
            ) : null}
            {countdown !== null ? (
              <Pressable accessibilityRole="button" onPress={() => setCountdown(null)} style={[styles.endBtn, styles.endGhost]}>
                <Text style={[styles.endBtnText, { color: '#fff' }]}>{P.stay}</Text>
              </Pressable>
            ) : (
              <Pressable accessibilityRole="button" onPress={() => start(true)} style={[styles.endBtn, styles.endGhost]}>
                <Icon name="refresh" size={16} color="#fff" />
                <Text style={[styles.endBtnText, { color: '#fff' }]}>{P.again}</Text>
              </Pressable>
            )}
          </View>
        </View>
      ) : null}

      {/* Bottom controls: the bar, the time, sound and full screen */}
      {started && !ended && showUi ? (
        <View style={styles.bottom}>
          <LinearGradient pointerEvents="none" colors={["rgba(0,0,0,0)", "rgba(0,0,0,0.45)", "rgba(0,0,0,0.85)"]} locations={[0, 0.45, 1]} style={styles.shade} />
          <Pressable
            ref={barRef}
            accessibilityRole="adjustable"
            accessibilityLabel={P.position}
            accessibilityValue={{ min: 0, max: Math.floor(duration), now: Math.floor(time), text: `${mmss(time)} / ${mmss(duration)}. ${P.watchedUpTo(mmss(furthest))}` }}
            onPress={onBarPress}
            style={styles.barHit}
          >
            <View style={styles.track}>
              <View style={[styles.open, { width: `${free ? 100 : pct(furthest)}%` }]} />
              <View style={[styles.played, { width: `${pct(time)}%` }]} />
            </View>
            {stoppedAt !== null ? (
              <View pointerEvents="none" style={[styles.tick, { left: `${pct(stoppedAt)}%` }]}>
                {!playing ? (
                  <View style={styles.tickLabel}>
                    <Text style={styles.tickText}>{P.stoppedHere}</Text>
                  </View>
                ) : null}
              </View>
            ) : null}
            <View pointerEvents="none" style={[styles.knob, { left: `${pct(time)}%` }]} />
          </Pressable>
          <View style={styles.row}>
            <Text style={styles.time}>
              {mmss(time)} <Text style={{ color: 'rgba(255,255,255,0.55)' }}>/ {mmss(duration)}</Text>
            </Text>
            <View style={{ flex: 1 }} />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={muted ? P.soundOn : P.soundOff}
              onPress={() => {
                player.muted = !player.muted;
                setMuted(player.muted);
                wake();
              }}
              style={styles.iconBtn}
            >
              <Icon name={muted ? 'volume-mute' : 'volume-high'} size={21} color="#fff" />
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel={P.fullscreen} onPress={() => void view.current?.enterFullscreen().catch(() => undefined)} style={styles.iconBtn}>
              <Icon name="expand" size={20} color="#fff" />
            </Pressable>
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  eyebrow: { fontFamily: font.bold, fontSize: 14, color: brand.accent },
  h1: { fontFamily: font.bold, fontSize: 23, lineHeight: 30, color: brand.ink, marginTop: 2, letterSpacing: -0.3 },
  muted: { fontFamily: font.regular, fontSize: 14.5, lineHeight: 21, color: brand.muted },
  small: { fontFamily: font.regular, fontSize: 13.5, color: brand.muted },

  frame: { width: '100%', aspectRatio: 16 / 9, borderRadius: 18, overflow: 'hidden', backgroundColor: '#000' },
  // The player as a cinema screen: a deep shadow under it so it lifts off the page
  stage: { borderRadius: 18, backgroundColor: '#000', boxShadow: '0px 18px 36px -18px rgba(40,10,10,0.55), 0px 2px 8px rgba(0,0,0,0.12)' },
  info: { ...cardSurface, padding: 16, gap: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { flexShrink: 1, height: 28, paddingHorizontal: 10, borderRadius: 999, justifyContent: 'center', backgroundColor: softFill },
  chipAccent: { backgroundColor: 'rgba(227,38,47,0.09)' },
  chipText: { fontFamily: font.bold, fontSize: 12.5, color: brand.muted },
  meta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 14, marginTop: -4 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 5, flexShrink: 1 },
  metaText: { fontFamily: font.medium, fontSize: 13.5, color: brand.muted, flexShrink: 1 },
  state: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 26, paddingHorizontal: 9, borderRadius: 999, backgroundColor: softFill },
  progressHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 },
  progressPct: { fontFamily: font.bold, fontSize: 13, color: brand.ink },
  actions: { flexDirection: 'row', gap: 10 },
  markBtn: { flex: 1, minHeight: 52, borderRadius: 14, overflow: 'hidden', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 14, backgroundColor: softFill, borderWidth: 1, borderColor: brand.line },
  markReady: { backgroundColor: brand.accent, borderColor: 'transparent', boxShadow: glass.glow },
  markDone: { backgroundColor: brand.okBg, borderColor: 'transparent' },
  markText: { fontFamily: font.bold, fontSize: 15.5 },
  prevBtn: { width: 52, minHeight: 52, borderRadius: 14, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: brand.line, backgroundColor: 'rgba(255,255,255,0.85)' },
  upNext: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: 20, overflow: 'hidden', backgroundColor: brand.accent, boxShadow: '0px 14px 30px -14px rgba(227,38,47,0.6)' },
  upBubble: { position: 'absolute', right: -30, top: -40, width: 130, height: 130, borderRadius: 65, borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)', backgroundColor: 'rgba(255,255,255,0.1)' },
  upKicker: { fontFamily: font.bold, fontSize: 12, letterSpacing: 0.5, textTransform: 'uppercase', color: 'rgba(255,255,255,0.85)' },
  upTitle: { fontFamily: font.heavy, fontSize: 18, lineHeight: 23, color: '#fff' },
  upMeta: { fontFamily: font.medium, fontSize: 13, color: 'rgba(255,255,255,0.85)' },
  upPlay: { width: 52, height: 52, borderRadius: 26, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', paddingLeft: 3, boxShadow: '0px 6px 16px -6px rgba(0,0,0,0.35)' },
  finishCard: { ...cardSurface, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingHorizontal: 14 },
  finishIcon: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: brand.okBg },
  placeholder: { alignItems: 'center', justifyContent: 'center', padding: 20, backgroundColor: '#111114' },
  phIcon: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.08)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  phTitle: { fontFamily: font.bold, fontSize: 17, color: '#fff', marginTop: 10, textAlign: 'center' },
  phBody: { fontFamily: font.regular, fontSize: 14, lineHeight: 20, color: 'rgba(255,255,255,0.7)', marginTop: 4, textAlign: 'center' },
  lightBtn: { marginTop: 14, minHeight: 44, paddingHorizontal: 18, borderRadius: 8, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  lightBtnText: { fontFamily: font.bold, fontSize: 15, color: brand.ink },

  center: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  dim: { backgroundColor: 'rgba(0,0,0,0.25)' },
  roundSm: { width: 48, height: 48, borderRadius: 24, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center' },
  roundLabel: { fontFamily: font.bold, fontSize: 10, color: '#fff', marginTop: -2 },
  roundLg: { width: 64, height: 64, borderRadius: 32, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center' },

  // Leaves the bottom 46 px to "Start from the beginning" and the length, so on a small phone the play button and
  // "Continue from" never sit on top of them.
  startBtn: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 46, alignItems: 'center', justifyContent: 'center', gap: 8 },
  startPill: { backgroundColor: 'rgba(0,0,0,0.45)', borderRadius: 99, paddingHorizontal: 16, paddingVertical: 6 },
  startPillText: { fontFamily: font.bold, fontSize: 15, color: '#fff' },
  fromStart: { position: 'absolute', left: 10, bottom: 10, flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 36, paddingHorizontal: 12, borderRadius: 99, backgroundColor: 'rgba(0,0,0,0.45)' },
  fromStartText: { fontFamily: font.medium, fontSize: 13, color: '#fff' },
  lengthChip: { position: 'absolute', right: 10, bottom: 12, backgroundColor: 'rgba(0,0,0,0.6)', borderRadius: 6, paddingHorizontal: 7, paddingVertical: 3 },
  lengthChipText: { fontFamily: font.bold, fontSize: 12, color: '#fff', fontVariant: ['tabular-nums'] },

  endWrap: { backgroundColor: 'rgba(0,0,0,0.82)', alignItems: 'center', justifyContent: 'center', padding: 14 },
  endTick: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(16,185,129,0.15)', borderWidth: 1, borderColor: 'rgba(52,211,153,0.3)' },
  endTitle: { fontFamily: font.bold, fontSize: 17, color: '#fff', marginTop: 6, textAlign: 'center' },
  endSub: { fontFamily: font.regular, fontSize: 13, color: 'rgba(255,255,255,0.65)', marginTop: 2, maxWidth: '100%' },
  endBtns: { flexDirection: 'row', gap: 8, marginTop: 10 },
  endBtn: { minHeight: 42, paddingHorizontal: 14, borderRadius: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  endGhost: { borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)' },
  endBtnText: { fontFamily: font.bold, fontSize: 14.5 },
  countTrack: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 3, backgroundColor: 'rgba(0,0,0,0.1)' },
  countFill: { height: '100%', backgroundColor: brand.accent },

  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 10, paddingBottom: 4 },
  shade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 110 },
  barHit: { height: 26, justifyContent: 'center', marginHorizontal: 4 },
  track: { height: 5, borderRadius: 99, backgroundColor: 'rgba(255,255,255,0.2)', overflow: 'hidden' },
  open: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: 'rgba(255,255,255,0.35)' },
  played: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: brand.accent },
  tick: { position: 'absolute', top: 7, width: 3, height: 12, marginLeft: -1.5, borderRadius: 2, backgroundColor: GOLD, alignItems: 'center' },
  tickLabel: { position: 'absolute', bottom: 16, width: 120, alignItems: 'center' },
  tickText: { fontFamily: font.bold, fontSize: 11, color: brand.ink, backgroundColor: GOLD, borderRadius: 5, paddingHorizontal: 6, paddingVertical: 2, overflow: 'hidden' },
  knob: { position: 'absolute', top: 6, width: 14, height: 14, marginLeft: -7, borderRadius: 7, backgroundColor: '#fff' },
  row: { flexDirection: 'row', alignItems: 'center' },
  time: { fontFamily: font.medium, fontSize: 13, color: '#fff', marginLeft: 4, fontVariant: ['tabular-nums'] },
  iconBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },

  lengthRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginTop: -4 },
  bigBtn: { minHeight: 50, borderRadius: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 16 },
  bigBtnText: { fontFamily: font.bold, fontSize: 16 },
  outlineBtn: { borderWidth: 1, borderColor: brand.lineStrong, backgroundColor: brand.surface },
  doneBtn: { backgroundColor: brand.okBg },
  prev: { ...cardSurface, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingHorizontal: 14, paddingVertical: 8 },
  prevTitle: { fontFamily: font.medium, fontSize: 15.5, color: brand.ink },

  list: { ...cardSurface, overflow: 'hidden' },
  listHead: { padding: 16, gap: 6, borderBottomWidth: 1, borderBottomColor: brand.line },
  listTitle: { fontFamily: font.bold, fontSize: 16.5, color: brand.ink },
  listMeta: { flexDirection: 'row', justifyContent: 'space-between' },
  listPct: { fontFamily: font.bold, fontSize: 13.5, color: brand.ink },
  partHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 10, paddingHorizontal: 16, paddingVertical: 10, backgroundColor: softFill, borderBottomWidth: 1, borderBottomColor: brand.line },
  partTitle: { fontFamily: font.bold, fontSize: 14, color: brand.ink, flex: 1 },
});
