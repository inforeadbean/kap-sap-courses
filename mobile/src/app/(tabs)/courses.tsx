import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { Icon } from '@/components/icon';
import { Banner, Heading, Pills, TabPage } from '@/components/kap';
import { CourseTile } from '@/components/media-cards';
import { Bar, Empty } from '@/components/ui';
import { assetUrl } from '@/lib/assets';
import { useAuth } from '@/lib/auth';
import { brand, font } from '@/lib/brand';
import { FEATURES } from '@/lib/features';
import { canJoinNow, minutes } from '@/lib/format';
import type { HomeData } from '@/lib/home';
import { joinClass } from '@/lib/notify';
import { classPhoto } from '@/lib/thumbs';
import type { ClassSession, Enrollment, ProgramModule } from '@/lib/types';
import { useApi } from '@/lib/use-api';

type Pane = 'explore' | 'mine' | 'live';
const IST = 'Asia/Kolkata';
const TYPE_LABEL = { live: 'Live class', webinar: 'Webinar', mentorship: 'Mentorship' } as const;

interface ApiCourse {
  slug: string;
  title: string;
  tagline: string;
  cover: string | null;
  level: string;
  coach: { name: string } | null;
  modules: ProgramModule[];
}
interface CourseCard {
  slug: string;
  title: string;
  sub: string;
  cover: string | null;
  kind: 'program' | 'short';
  coach: string | null;
  modules: ProgramModule[];
}

/**
 * Courses, laid out like the community app the client picked: Explore / My Courses / LIVE Session pills.
 * Only courses live here (the learning shortcuts are on My Profile). Every card has the photo on the left.
 * Explore = the flagship banner, Top courses (price, learners, videos and hours, View) and Continue learning.
 * My Courses = rows with progress and a red View course button. LIVE = class cards with Join.
 */
export default function Courses() {
  const [pane, setPane] = useState<Pane>('explore');
  const enrollments = useApi<Enrollment[]>('/my/enrollments');
  const e = enrollments.data?.[0];
  const programModules = useApi<ProgramModule[]>(e ? `/programs/${e.program.slug}/modules` : null);
  const short = useApi<ApiCourse[]>('/my/courses?kind=short');
  const home = useApi<HomeData>(pane === 'explore' ? '/home' : null);
  const schedule = useApi<ClassSession[]>(pane === 'live' ? '/my/schedule' : null);

  const courses: CourseCard[] = [
    ...(e
      ? [{ slug: e.program.slug, title: e.program.title, sub: `${e.batch.name} · Week ${e.currentWeek} of ${e.program.durationWeeks}`, cover: '/photos/sector-hospitals.webp', kind: 'program' as const, coach: e.batch.coach?.name ?? null, modules: programModules.data ?? [] }]
      : []),
    ...(short.data ?? []).map((c) => ({ slug: c.slug, title: c.title, sub: c.tagline, cover: c.cover, kind: 'short' as const, coach: c.coach?.name ?? null, modules: c.modules })),
  ];
  // Wait for the program's lessons too, or the card would briefly say 0 lessons.
  const loading = enrollments.loading || short.loading || (!!e && !programModules.data && !programModules.error);
  const started = courses.filter((c) => progressOf(c).done > 0);
  const reload = async () => {
    await Promise.all([enrollments.reload(), short.reload(), programModules.reload(), schedule.reload(), home.reload()]);
  };

  return (
    <TabPage
        onRefresh={reload}
        pills={
          <Pills
            value={pane}
            onChange={setPane}
            options={[
              { value: 'explore', label: 'Explore' },
              { value: 'mine', label: 'My Courses' },
              ...(FEATURES.live ? [{ value: 'live' as const, label: 'LIVE Session', icon: 'radio-outline' as const }] : []),
            ]}
          />
        }
      >
        {pane === 'explore' ? (
          <>
            <Banner
              kicker="FLAGSHIP PROGRAM"
              title="Kitchen Auto Pilot"
              sub={FEATURES.live ? '4 months of live classes with Bobby Singh. Set up a kitchen that runs itself.' : '4 months of video lessons with Bobby Singh. Set up a kitchen that runs itself.'}
              cta={e ? 'Continue learning' : 'See the program'}
              icon="school"
              onPress={() =>
                e ? router.push(`/course/${e.program.slug}?title=${encodeURIComponent(e.program.title)}`) : router.push({ pathname: '/course-info/[slug]', params: { slug: 'kitchen-auto-pilot' } })
              }
            />

            <Heading action="See all" onAction={() => setPane('mine')}>
              Top courses
            </Heading>
            {home.data ? (
              <View style={{ gap: 12 }}>
                {home.data.featured.map((c) => (
                  <CourseTile key={c.slug} course={c} />
                ))}
              </View>
            ) : (
              <ActivityIndicator color={brand.accent} style={{ marginVertical: 20 }} />
            )}

            {!loading && started.length ? (
              <>
                <Heading>Continue learning</Heading>
                <View style={{ gap: 12 }}>
                  {started.map((c) => (
                    <BigCourse key={c.slug} course={c} />
                  ))}
                </View>
              </>
            ) : null}

          </>
        ) : null}

        {pane === 'mine' ? (
          loading ? (
            <ActivityIndicator color={brand.accent} style={{ marginTop: 30 }} />
          ) : courses.length === 0 ? (
            <Empty icon="school-outline" title="No courses yet" detail="Your courses will appear here." />
          ) : (
            courses.map((c) => <CourseRow key={c.slug} course={c} />)
          )
        ) : null}

        {FEATURES.live && pane === 'live' ? <LiveList sessions={schedule.data} loading={schedule.loading} /> : null}
    </TabPage>
  );
}

function progressOf(c: CourseCard) {
  const lessons = c.modules.flatMap((m) => m.lessons);
  const done = lessons.filter((l) => l.completed).length;
  return { lessons, done, pct: lessons.length ? Math.round((done / lessons.length) * 100) : 0 };
}

const openCourse = (c: CourseCard) => router.push(`/course/${c.slug}?title=${encodeURIComponent(c.title)}`);

/** A course in progress: photo on the left, details on the right (the photo narrows on small phones so the text keeps room). */
function BigCourse({ course: c }: { course: CourseCard }) {
  const width = useWindowDimensions().width;
  const photoW = Math.round(Math.min(150, Math.max(104, (Math.min(width, 640) - 24) * 0.36)));
  const { lessons, done, pct } = progressOf(c);
  const url = assetUrl(c.cover);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${c.title}. ${lessons.length} lessons. ${done ? `${done} done` : 'Not started'}`}
      onPress={() => openCourse(c)}
      style={({ pressed }) => [styles.big, pressed && { opacity: 0.92, transform: [{ scale: 0.99 }] }]}
    >
      <View style={[styles.bigCover, { width: photoW }]}>
        {url ? <Image source={{ uri: url }} contentFit="cover" style={StyleSheet.absoluteFill} transition={200} /> : null}
        <View style={styles.bigTag}>
          <Text style={styles.bigTagText} numberOfLines={1}>
            {c.kind === 'program' ? 'Your program' : 'Self-paced'}
          </Text>
        </View>
      </View>
      <View style={styles.bigBody}>
        <Text style={styles.bigTitle} numberOfLines={2}>
          {c.title}
        </Text>
        <Text style={styles.small} numberOfLines={2}>
          {c.coach ? `${c.coach} · ` : ''}
          {lessons.length} lessons
        </Text>
        <View style={{ marginTop: 6 }}>
          <Bar pct={pct} />
        </View>
        <View style={styles.bigFoot}>
          <Text style={styles.smallBold} numberOfLines={1}>
            {`${done} of ${lessons.length} done`}
          </Text>
          <View style={styles.bigGo}>
            <Text style={styles.bigGoText}>Continue</Text>
            <Icon name="arrow-forward" size={14} color={brand.accent} />
          </View>
        </View>
      </View>
    </Pressable>
  );
}

/** My Courses row (like the community app): photo left; name, batch or pace, progress, and a red View course button. */
function CourseRow({ course: c }: { course: CourseCard }) {
  const { lessons, done, pct } = progressOf(c);
  const url = assetUrl(c.cover);
  return (
    <View style={styles.row}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Open ${c.title}`} onPress={() => openCourse(c)} style={styles.rowThumb}>
        {url ? <Image source={{ uri: url }} contentFit="cover" style={StyleSheet.absoluteFill} /> : null}
      </Pressable>
      <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
        <Text style={styles.rowTitle} numberOfLines={2}>
          {c.title}
        </Text>
        <Text style={styles.small} numberOfLines={1}>
          {c.kind === 'program' ? c.sub : `${lessons.length} lessons · at your own pace`}
        </Text>
        <View style={{ marginTop: 4 }}>
          <Bar pct={pct} />
        </View>
        <View style={styles.rowFoot}>
          <Text style={styles.smallBold} numberOfLines={1}>
            {lessons.length ? `${pct}% done` : 'Coming soon'}
          </Text>
          <Pressable accessibilityRole="button" onPress={() => openCourse(c)} style={({ pressed }) => [styles.viewBtn, pressed && { opacity: 0.85 }]}>
            <Text style={styles.viewBtnText}>View course</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

/** LIVE Session: class cards (photo left, details right), the live or next class first, with Join inside the 10-minute window. */
function LiveList({ sessions, loading }: { sessions: ClassSession[] | null; loading: boolean }) {
  const { session } = useAuth();
  const [joining, setJoining] = useState<number | null>(null);
  const width = useWindowDimensions().width;
  const photoW = Math.round(Math.min(140, Math.max(96, (Math.min(width, 640) - 32) * 0.32)));
  if (loading) return <ActivityIndicator color={brand.accent} style={{ marginTop: 30 }} />;
  const up = (sessions ?? []).filter((s) => s.status === 'live' || s.status === 'scheduled');
  if (up.length === 0) return <Empty icon="calendar-outline" title="No classes coming up" detail="New live classes will show here." />;
  return (
    <>
      {up.slice(0, 8).map((s) => {
        const open = canJoinNow(s.startsAt, s.endsAt);
        const live = s.status === 'live';
        const d = new Date(s.startsAt);
        return (
          <View key={s.id} style={[styles.live, live && styles.liveOn]}>
            <View style={[styles.livePhoto, { width: photoW }]}>
              <Image source={classPhoto(s)} contentFit="cover" contentPosition="top" style={StyleSheet.absoluteFill} />
              <LinearGradient colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.6)']} style={StyleSheet.absoluteFill} />
              <View style={[styles.liveBadge, live && { backgroundColor: brand.accent }]}>
                {live ? <View style={styles.liveDot} /> : null}
                <Text style={styles.liveBadgeText}>{live ? 'LIVE NOW' : TYPE_LABEL[s.type].toUpperCase()}</Text>
              </View>
            </View>
            <View style={styles.liveBody}>
              <Text style={[styles.liveWhenText, live && { color: 'rgba(255,255,255,0.85)' }]}>
                {d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: IST })} · {d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: IST })}
              </Text>
              <Text style={[styles.rowTitle, live && { color: '#fff' }]} numberOfLines={3}>
                {s.title}
              </Text>
              <Text style={[styles.small, live && { color: 'rgba(255,255,255,0.72)' }]}>
                {s.coach?.name ?? 'Your coach'} · {minutes((new Date(s.endsAt).getTime() - d.getTime()) / 1000)}
              </Text>
              {open ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={async () => {
                    setJoining(s.id);
                    await joinClass(s, session?.token);
                    setJoining(null);
                  }}
                  style={({ pressed }) => [styles.joinBtn, pressed && { opacity: 0.88 }]}
                >
                  {joining === s.id ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <>
                      <Icon name="videocam" size={18} color="#fff" />
                      <Text style={styles.joinText}>Join class</Text>
                    </>
                  )}
                </Pressable>
              ) : (
                <Text style={[styles.hintLeft, live && { color: 'rgba(255,255,255,0.72)' }]}>Join opens 10 minutes before the class.</Text>
              )}
            </View>
          </View>
        );
      })}
      <Pressable accessibilityRole="button" onPress={() => router.push('/classes')} style={({ pressed }) => [styles.allClasses, pressed && { opacity: 0.85 }]}>
        <Text style={styles.allClassesText}>See all classes and recordings</Text>
        <Icon name="chevron-forward" size={18} color={brand.ink} />
      </Pressable>
      <Text style={styles.hint}>All times are Indian time (IST).</Text>
    </>
  );
}

const styles = StyleSheet.create({
  big: { flexDirection: 'row', minHeight: 136, backgroundColor: brand.surface, borderRadius: 16, overflow: 'hidden', borderWidth: 1, borderColor: brand.line },
  bigCover: { alignSelf: 'stretch', backgroundColor: brand.ink },
  bigTag: { position: 'absolute', left: 8, top: 8, right: 8, alignSelf: 'flex-start', alignItems: 'flex-start' },
  bigTagText: { fontFamily: font.bold, fontSize: 11, color: '#fff', backgroundColor: 'rgba(0,0,0,0.62)', borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3, overflow: 'hidden' },
  bigBody: { flex: 1, minWidth: 0, padding: 12, gap: 2, justifyContent: 'center' },
  bigFoot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 6 },
  bigGo: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  bigGoText: { fontFamily: font.heavy, fontSize: 13, color: brand.accent },
  bigTitle: { fontFamily: font.heavy, fontSize: 16, lineHeight: 21, color: brand.ink },
  small: { fontFamily: font.medium, fontSize: 13, color: brand.muted },
  smallBold: { fontFamily: font.bold, fontSize: 13, color: brand.ink, flexShrink: 1 },

  row: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: brand.surface, borderRadius: 16, padding: 12, borderWidth: 1, borderColor: brand.line },
  rowThumb: { width: 92, height: 92, borderRadius: 12, overflow: 'hidden', backgroundColor: brand.ink },
  rowTitle: { fontFamily: font.heavy, fontSize: 16, lineHeight: 21, color: brand.ink },
  rowFoot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 6 },
  viewBtn: { minHeight: 38, borderRadius: 999, backgroundColor: brand.accent, paddingHorizontal: 14, justifyContent: 'center' },
  viewBtnText: { fontFamily: font.heavy, fontSize: 13.5, color: '#fff' },

  live: { flexDirection: 'row', minHeight: 150, backgroundColor: brand.surface, borderRadius: 16, overflow: 'hidden', borderWidth: 1, borderColor: brand.line },
  liveOn: { backgroundColor: brand.ink, borderColor: brand.ink },
  livePhoto: { alignSelf: 'stretch', backgroundColor: brand.ink },
  liveBadge: { position: 'absolute', left: 8, top: 8, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(11,11,15,0.78)', borderRadius: 8, paddingHorizontal: 9, paddingVertical: 4 },
  liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#fff' },
  liveBadgeText: { fontFamily: font.heavy, fontSize: 10, letterSpacing: 1, color: '#fff' },
  liveWhenText: { fontFamily: font.heavy, fontSize: 12.5, color: brand.ink },
  liveBody: { flex: 1, minWidth: 0, padding: 12, gap: 4, justifyContent: 'center' },
  joinBtn: { marginTop: 6, minHeight: 46, borderRadius: 999, backgroundColor: brand.accent, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  joinText: { fontFamily: font.heavy, fontSize: 15.5, color: '#fff' },
  hintLeft: { fontFamily: font.medium, fontSize: 13, color: brand.muted, marginTop: 4 },
  allClasses: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 50, borderRadius: 14, backgroundColor: brand.surface, borderWidth: 1, borderColor: brand.line },
  allClassesText: { fontFamily: font.bold, fontSize: 15, color: brand.ink },
  hint: { fontFamily: font.medium, fontSize: 13.5, color: brand.muted, textAlign: 'center' },

});
