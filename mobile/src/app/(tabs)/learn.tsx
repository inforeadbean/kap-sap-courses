import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/icon';
import { Async, Bar, Button, Card, Empty, RowGroup, Screen, SectionTitle, text } from '@/components/ui';
import { assetUrl } from '@/lib/assets';
import { brand, font, isRoyal } from '@/lib/brand';
import { minutes } from '@/lib/format';
import type { Enrollment, Lesson, ProgramModule } from '@/lib/types';
import { useApi } from '@/lib/use-api';

/** A course as the app shows it: the cohort program first, then the self-paced short courses. */
interface CourseSummary {
  slug: string;
  title: string;
  cover: string | null;
  kind: 'program' | 'short';
  coach: string | null;
  modules: ProgramModule[];
  /** Program only: "Week 7 of 16" */
  weekLine?: string;
}

interface ApiCourse {
  slug: string;
  title: string;
  tagline: string;
  cover: string | null;
  level: string;
  coach: { name: string } | null;
  modules: ProgramModule[];
}

/** Learn (Look 9): the lesson to carry on at the top, then every course as a row with a photo and a progress bar. */
export default function Learn() {
  const enrollments = useApi<Enrollment[]>('/my/enrollments');
  const e = enrollments.data?.[0];
  const programModules = useApi<ProgramModule[]>(e ? `/programs/${e.program.slug}/modules` : null);
  const short = useApi<ApiCourse[]>('/my/courses?kind=short');

  const loading = enrollments.loading || short.loading || (!!e && programModules.loading);
  const error = enrollments.error ?? short.error ?? programModules.error;
  const reload = async () => {
    await Promise.all([enrollments.reload(), short.reload(), programModules.reload()]);
  };

  const mine: CourseSummary[] = e
    ? [
        {
          slug: e.program.slug,
          title: e.program.title,
          cover: '/photos/community-group.webp',
          kind: 'program',
          coach: e.batch.coach?.name ?? null,
          modules: programModules.data ?? [],
          weekLine: `Week ${e.currentWeek} of ${e.program.durationWeeks}`,
        },
      ]
    : [];
  const more: CourseSummary[] = (short.data ?? []).map((c) => ({
    slug: c.slug,
    title: c.title,
    cover: c.cover,
    kind: 'short',
    coach: c.coach?.name ?? null,
    modules: c.modules,
  }));

  // Where to carry on: the first open, unfinished video in the program, else in a short course.
  const resumeFrom = [...mine, ...more].map((c) => ({ c, l: c.modules.flatMap((m) => m.lessons).find((l) => !l.locked && !l.completed && l.type === 'video') })).find((x) => x.l);

  return (
    <Screen title="My learning" subtitle="Watch one lesson at a time. It starts where you stopped." onRefresh={reload}>
      <Async loading={loading} error={error} onRetry={reload}>
        {mine.length + more.length === 0 ? <Empty icon="school-outline" title="No courses yet" detail="Your courses will appear here." /> : null}

        {resumeFrom?.l && isRoyal ? <ResumeBig course={resumeFrom.c} lesson={resumeFrom.l} /> : null}

        {resumeFrom?.l && !isRoyal ? (
          <Card onPress={() => router.push(`/lesson/${resumeFrom.l!.id}?title=${encodeURIComponent(resumeFrom.l!.title)}`)}>
            <View style={styles.row}>
              <Thumb path={resumeFrom.c.cover} size={64} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.label}>CONTINUE</Text>
                <Text style={text.title} numberOfLines={2}>
                  {resumeFrom.l.title}
                </Text>
                <Text style={text.small}>
                  {resumeFrom.l.watchedSec > 0 ? `You stopped at ${clock(resumeFrom.l.watchedSec)}` : `New · ${minutes(resumeFrom.l.durationSec)}`}
                </Text>
                {resumeFrom.l.durationSec > 0 ? (
                  <View style={{ marginTop: 5 }}>
                    <Bar pct={(resumeFrom.l.watchedSec / resumeFrom.l.durationSec) * 100} />
                  </View>
                ) : null}
              </View>
              <View style={styles.play}>
                <Icon name="play" size={20} color="#fff" />
              </View>
            </View>
          </Card>
        ) : null}

        {mine.length ? <SectionTitle>My program</SectionTitle> : null}
        {mine.map((c) => (
          <CourseRow key={c.slug} course={c} />
        ))}
        {more.length ? <SectionTitle>Learn at your own pace</SectionTitle> : null}
        {more.map((c) => (
          <CourseRow key={c.slug} course={c} />
        ))}
      </Async>
    </Screen>
  );
}

/** 12:40 from seconds. */
function clock(sec: number) {
  const m = Math.floor(sec / 60);
  return `${m}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
}

/**
 * Royal Purple (Look 19 "continue"): a big picture of the lesson with a play button and how far you got,
 * a Resume button, then the course's months with the current one opened up (done, current, locked).
 */
function ResumeBig({ course, lesson }: { course: CourseSummary; lesson: Lesson }) {
  const url = assetUrl(course.cover);
  const all = course.modules.flatMap((m) => m.lessons);
  const n = all.findIndex((l) => l.id === lesson.id) + 1;
  const open = () => router.push(`/lesson/${lesson.id}?title=${encodeURIComponent(lesson.title)}`);
  const current = course.modules.find((m) => m.lessons.some((l) => l.id === lesson.id));
  const pct = lesson.durationSec > 0 ? (lesson.watchedSec / lesson.durationSec) * 100 : 0;
  return (
    <>
      <Card flush>
        <View style={styles.video}>
          {url ? <Image source={{ uri: url }} contentFit="cover" style={StyleSheet.absoluteFill} transition={200} /> : null}
          <View style={styles.videoWash} />
          <View style={styles.videoPlay}>
            <Icon name="play" size={26} color="#fff" />
          </View>
          {lesson.durationSec > 0 ? (
            <Text style={styles.videoTime}>
              {clock(lesson.watchedSec)} / {clock(lesson.durationSec)}
            </Text>
          ) : null}
          <View style={styles.videoBar}>
            <View style={[styles.videoBarFill, { width: `${Math.min(100, pct)}%` }]} />
          </View>
        </View>
        <View style={{ padding: 14, gap: 3 }}>
          <Text style={styles.label} numberOfLines={1}>
            {course.title.toUpperCase()} · LESSON {n} OF {all.length}
          </Text>
          <Text style={[text.title, { fontSize: 18 }]}>{lesson.title}</Text>
          <Text style={text.small}>{lesson.watchedSec > 0 ? `You stopped at ${clock(lesson.watchedSec)}. It starts from there.` : `New lesson · ${minutes(lesson.durationSec)}`}</Text>
          <Button label={lesson.watchedSec > 0 ? 'Resume lesson' : 'Start lesson'} icon="play" onPress={open} style={{ marginTop: 10 }} />
        </View>
      </Card>
      <RowGroup>
        {course.modules.map((m, i) => {
          const done = m.lessons.filter((l) => l.completed).length;
          const isCur = m.id === current?.id;
          const allDone = m.lessons.length > 0 && done === m.lessons.length;
          const locked = m.lessons.length > 0 && m.lessons.every((l) => l.locked);
          return (
            <View key={m.id} style={{ paddingVertical: 10, gap: 6 }}>
              <View style={styles.row}>
                <View style={[styles.lsi, allDone && styles.lsiOk, isCur && styles.lsiCur]}>
                  {allDone ? <Icon name="checkmark" size={15} color={brand.ok} /> : locked ? <Icon name="lock-closed-outline" size={13} color={brand.muted} /> : <Text style={[styles.lsiNum, isCur && { color: '#fff' }]}>{i + 1}</Text>}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[text.title, locked && { color: brand.muted }]}>{m.title}</Text>
                  <Text style={text.small}>
                    {done} of {m.lessons.length} done
                  </Text>
                </View>
              </View>
              {isCur
                ? m.lessons.map((l) => {
                    const cur = l.id === lesson.id;
                    return (
                      <Pressable
                        key={l.id}
                        disabled={l.locked}
                        accessibilityRole="button"
                        onPress={() => router.push(`/lesson/${l.id}?title=${encodeURIComponent(l.title)}`)}
                        style={({ pressed }) => [styles.lessonRow, pressed && { opacity: 0.7 }]}
                      >
                        <View style={[styles.lsiSm, l.completed && styles.lsiOk, cur && styles.lsiCur]}>
                          <Icon name={l.completed ? 'checkmark' : l.locked ? 'lock-closed-outline' : 'play'} size={12} color={l.completed ? brand.ok : cur ? '#fff' : brand.muted} />
                        </View>
                        <Text style={[styles.lessonTitle, cur && { fontFamily: font.bold, color: brand.ink }, l.locked && { color: brand.muted }]} numberOfLines={1}>
                          {l.title}
                        </Text>
                        {l.durationSec > 0 ? <Text style={text.small}>{minutes(l.durationSec)}</Text> : null}
                      </Pressable>
                    );
                  })
                : null}
            </View>
          );
        })}
      </RowGroup>
    </>
  );
}

function Thumb({ path, size }: { path: string | null; size: number }) {
  const url = assetUrl(path);
  return <View style={[styles.thumb, { width: size, height: size }]}>{url ? <Image source={{ uri: url }} contentFit="cover" style={StyleSheet.absoluteFill} transition={200} /> : null}</View>;
}

function CourseRow({ course: c }: { course: CourseSummary }) {
  const lessons = c.modules.flatMap((m) => m.lessons);
  const done = lessons.filter((l) => l.completed).length;
  const pct = lessons.length ? Math.round((done / lessons.length) * 100) : 0;
  return (
    <Card style={{ padding: 12 }} onPress={() => router.push(`/course/${c.slug}?title=${encodeURIComponent(c.title)}`)}>
      <View style={styles.row}>
        <Thumb path={c.cover} size={60} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={text.title} numberOfLines={2}>
            {c.title}
          </Text>
          <Text style={text.small}>
            {lessons.length ? (done ? `${done} of ${lessons.length} lessons · ${pct}%` : `${lessons.length} lessons · Not started`) : c.weekLine ?? 'Lessons coming soon'}
          </Text>
          {c.kind === 'program' && c.weekLine ? <Text style={text.small}>{c.weekLine}{c.coach ? ` · ${c.coach}` : ''}</Text> : c.coach ? <Text style={text.small}>With {c.coach}</Text> : null}
          {lessons.length ? (
            <View style={{ marginTop: 5 }}>
              <Bar pct={pct} />
            </View>
          ) : null}
        </View>
        <Icon name="chevron-forward" size={20} color={brand.muted} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  thumb: { borderRadius: 12, overflow: 'hidden', backgroundColor: brand.tint },
  label: { fontFamily: font.bold, fontSize: 11.5, letterSpacing: 1, color: brand.muted },
  play: { width: 46, height: 46, borderRadius: 23, backgroundColor: brand.accent, alignItems: 'center', justifyContent: 'center', paddingLeft: 3 },
  video: { aspectRatio: 16 / 9, backgroundColor: brand.ink, alignItems: 'center', justifyContent: 'center' },
  videoWash: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.22)' },
  videoPlay: { width: 60, height: 60, borderRadius: 30, backgroundColor: brand.accent, alignItems: 'center', justifyContent: 'center', paddingLeft: 4 },
  videoTime: { position: 'absolute', right: 10, bottom: 12, fontFamily: font.bold, fontSize: 12.5, color: '#fff', backgroundColor: 'rgba(0,0,0,0.55)', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6, overflow: 'hidden' },
  videoBar: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 5, backgroundColor: 'rgba(255,255,255,0.3)' },
  videoBarFill: { height: 5, backgroundColor: brand.accent },
  lsi: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: brand.track },
  lsiSm: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: brand.track },
  lsiOk: { backgroundColor: brand.okBg },
  lsiCur: { backgroundColor: brand.accent },
  lsiNum: { fontFamily: font.bold, fontSize: 14, color: brand.ink },
  lessonRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 4, minHeight: 40 },
  lessonTitle: { flex: 1, fontFamily: font.medium, fontSize: 15, color: brand.ink },
});
