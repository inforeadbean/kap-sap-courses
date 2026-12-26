import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { EventsStrip } from '@/components/events-strip';
import { Icon } from '@/components/icon';
import { Heading, TabPage } from '@/components/kap';
import { VideoCard, VideoThumb } from '@/components/media-cards';
import { openLesson } from '@/components/course-page';
import { GradFill } from '@/components/glass';
import { Bar, Button } from '@/components/ui';
import { assetUrl } from '@/lib/assets';
import { useAuth } from '@/lib/auth';
import { brand, cardSurface, font, glass, isGlass } from '@/lib/brand';
import { DEFAULT_COVER, summarize, useMyCourses, type Mine } from '@/lib/courses';
import { FEATURES } from '@/lib/features';
import { minutes } from '@/lib/format';
import { accessOf, openVideo, requestCourse, type FeaturedCourse, type HomeData, type Testimonial } from '@/lib/home';
import { useFmt, useT } from '@/lib/i18n';
import { useApi, useReloadOnFocus, useWrite } from '@/lib/use-api';

/**
 * Home (Nov 28, the client's order): the slider, featured courses (open one, or ask for a locked one), free
 * videos from MD Sir's YouTube channel, partner testimonials, and the AI short film of his life story.
 * The community feed moved to /community.
 */
export default function Home() {
  const { t } = useT();
  const A = t.app;
  const home = useApi<HomeData>('/home');
  const mine = useMyCourses();
  useReloadOnFocus(home.reload);
  const d = home.data;
  const { session } = useAuth();
  const reload = async () => {
    await Promise.all([home.reload(), mine.reload()]);
  };
  const summaries = mine.courses.map(summarize);
  const hour = Number(new Date().toLocaleString('en-GB', { hour: 'numeric', hour12: false, timeZone: 'Asia/Kolkata' }));
  const hello = hour < 12 ? t.greet.morning : hour < 17 ? t.greet.afternoon : t.greet.evening;

  return (
    <TabPage onRefresh={reload} hello={session ? { kicker: `${hello} 👋`, name: session.user.name, avatar: session.user.avatar } : undefined}>
      <Greeting week={mine.enrollment ? t.home.week(mine.enrollment.currentWeek, mine.enrollment.program.durationWeeks) : null} />
      {/* The hero banner is the first slide, then MD Sir's posters and the next event; slides every 5 s */}
      <EventsStrip bare lead={<Hero courses={summaries} />} />
      <Learning courses={summaries} />

      <Heading action={A.seeAll} onAction={() => router.push('/courses')}>
        {A.featured}
      </Heading>
      {d ? d.featured.map((c) => <CourseCard key={c.slug} course={c} onAsked={() => void home.reload()} />) : <ActivityIndicator color={brand.accent} style={{ marginVertical: 24 }} />}
      {home.error && !d ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{home.error}</Text>
          <Button small variant="quiet" label={A.tryAgain} icon="refresh" onPress={() => void home.reload()} />
        </View>
      ) : null}

      {d ? (
        <>
          <Heading action="YouTube" onAction={() => openVideo(d.channelUrl)}>
            {A.freeVideos}
          </Heading>
          {d.videos.length ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row} style={styles.bleed}>
              {d.videos.map((v) => (
                <VideoCard key={v.youtubeId} video={v} />
              ))}
            </ScrollView>
          ) : (
            <Pressable accessibilityRole="button" onPress={() => openVideo(d.channelUrl)} style={({ pressed }) => [styles.channel, pressed && { opacity: 0.85 }]}>
              <Icon name="logo-youtube" size={28} color="#ff0000" />
              <View style={{ flex: 1 }}>
                <Text style={styles.channelTitle}>{A.watchOnYoutube}</Text>
                <Text style={styles.channelSub}>{A.youtubeSub}</Text>
              </View>
              <Icon name="chevron-forward" size={20} color={brand.muted} />
            </Pressable>
          )}

          {d.testimonials.length ? (
            <>
              <Heading>{A.partners}</Heading>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row} style={styles.bleed}>
                {d.testimonials.map((t) => (
                  <TestimonialCard key={t.youtubeId} item={t} />
                ))}
              </ScrollView>
            </>
          ) : null}

          {/* MD Sir's life story shows once the film is on YouTube (HOME_STORY_YOUTUBE_ID); a "Coming soon" card made the app look unfinished */}
          {d.story.url ? (
            <>
              <Heading>{A.lifeStory}</Heading>
              <StoryCard story={d.story} />
            </>
          ) : null}
        </>
      ) : null}
    </TabPage>
  );
}

/**
 * Featured course, compact (Dec 8, user: the big photo cards took a whole screen each): photo on the left (the
 * client's rule for course cards), then kind, title, facts, the next batch, then open / locked / waiting with one main button.
 * The whole card opens the course details.
 */
function CourseCard({ course: c, onAsked }: { course: FeaturedCourse; onAsked: () => void }) {
  const { t } = useT();
  const A = t.app;
  const { fmtDay } = useFmt();
  const write = useWrite();
  const T = t.courses;
  const state = accessOf(c);
  const ask = async () => {
    if (await requestCourse(c, write, T)) onAsked();
  };
  const details = () =>
    router.push({ pathname: "/course-info/[slug]", params: { slug: c.slug } });
  const open = () =>
    router.push({ pathname: "/course/[slug]", params: { slug: c.slug } });
  const kind =
    c.kind === "program"
      ? FEATURES.live
        ? A.kindLive
        : A.kindProgram
      : A.kindSelf;
  const length =
    c.kind === "program"
      ? A.weeks(c.durationWeeks ?? 52)
      : c.durationSec
        ? minutes(c.durationSec)
        : null;

  return (
    <View style={styles.course}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${c.title}, ${A.viewDetails}`}
        onPress={details}
        style={({ pressed }) => [styles.cover, pressed && { opacity: 0.9 }]}
      >
        {c.coverUrl ? (
          <Image
            source={{ uri: c.coverUrl }}
            contentFit="cover"
            style={StyleSheet.absoluteFill}
            transition={200}
          />
        ) : null}
        {c.owned ? (
          <View style={styles.coverBadge}>
            <Icon name="checkmark-circle" size={13} color="#fff" />
          </View>
        ) : (
          <View accessibilityLabel={T.lockedChip} style={[styles.coverBadge, { backgroundColor: 'rgba(17,17,19,0.72)' }]}>
            <Icon name="lock-closed" size={12} color="#fff" />
          </View>
        )}
      </Pressable>

      <View style={styles.courseBody}>
        {/* The words open the details too; the last row holds the one main button (no button inside a button) */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${c.title}, ${A.viewDetails}`}
          onPress={details}
          style={({ pressed }) => [{ gap: 4 }, pressed && { opacity: 0.8 }]}
        >
          <View style={styles.kindRow}>
            <Text style={styles.kind} numberOfLines={1}>
              {kind}
            </Text>
            <Icon name="chevron-forward" size={16} color={brand.placeholder} />
          </View>
          <Text style={styles.courseTitle} numberOfLines={2}>
            {c.title}
          </Text>
          <Text style={styles.facts} numberOfLines={1}>
            {[
              A.lessons(c.lessons),
              length,
              c.learners ? A.learners(c.learners) : null,
            ]
              .filter(Boolean)
              .join("  ·  ")}
          </Text>
          {c.nextBatch && !c.owned ? (
            <View style={styles.batch}>
              <Icon name="calendar-outline" size={13} color={brand.accent} />
              <Text style={styles.batchText} numberOfLines={2}>
                {A.batchStarts(
                  c.nextBatch.name.split(" · ")[0],
                  fmtDay(c.nextBatch.startDate),
                  c.nextBatch.seatsLeft,
                )}
              </Text>
            </View>
          ) : null}
        </Pressable>

        <View style={styles.foot}>
          {c.owned ? (
            <View style={styles.ownedRow}>
              <Icon name="checkmark-circle" size={16} color={brand.ok} />
              <Text style={styles.owned} numberOfLines={1}>
                {t.courses.enrolled}
              </Text>
            </View>
          ) : state === 'locked' ? null : (
            <View style={styles.ownedRow}>
              {state === 'waiting' ? <Icon name="time-outline" size={15} color={brand.muted} /> : null}
              <Text style={[styles.owned, { color: brand.muted }]} numberOfLines={1}>
                {state === 'waiting' ? T.waitingChip : T.refusedChip}
              </Text>
            </View>
          )}
          <Pressable
            accessibilityRole="button"
            onPress={state === 'open' ? open : state === 'waiting' ? details : () => void ask()}
            style={({ pressed }) => [styles.cta, state === 'locked' && { flex: 1 }, pressed && { opacity: 0.85 }]}
            hitSlop={6}
          >
            {isGlass ? <GradFill /> : null}
            <Text style={styles.ctaText} numberOfLines={1}>
              {state === 'open' ? A.openCourse : state === 'waiting' ? T.view : state === 'refused' ? T.askAgain : T.ask}
            </Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

function TestimonialCard({ item: t }: { item: Testimonial }) {
  const { t: words } = useT();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Watch ${t.name} on YouTube`} onPress={() => openVideo(t.url)} style={({ pressed }) => [styles.testimonial, pressed && { opacity: 0.85 }]}>
      <VideoThumb uri={t.thumbnailUrl} length={t.length} width={230} />
      <View style={styles.testimonialBody}>
        <Icon name="chatbubble-outline" size={18} color={brand.accent} />
        <Text style={styles.quote} numberOfLines={3}>
          {t.line}
        </Text>
        <Text style={styles.who}>{t.name}</Text>
        <Text style={styles.whoSub}>{words.app.partner}</Text>
      </View>
    </Pressable>
  );
}

function StoryCard({ story: s }: { story: HomeData['story'] }) {
  const { t } = useT();
  const ready = !!s.url;
  return (
    <Pressable accessibilityRole="button" disabled={!ready} accessibilityLabel={ready ? `Watch ${s.title}` : `${s.title}, coming soon`} onPress={() => s.url && openVideo(s.url)} style={({ pressed }) => [styles.story, pressed && { opacity: 0.9 }]}>
      <LinearGradient colors={brand.band} locations={[0, 0.6, 1]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <View style={styles.storyMedia}>
        {s.thumbnailUrl ? (
          <Image source={{ uri: s.thumbnailUrl }} contentFit="cover" style={StyleSheet.absoluteFill} />
        ) : (
          <Image source={require('../../../assets/photos/md-bobby-singh.webp')} contentFit="cover" contentPosition="top" style={StyleSheet.absoluteFill} accessibilityLabel="Bobby Singh" />
        )}
        <LinearGradient colors={['rgba(0,0,0,0)', 'rgba(11,11,15,0.9)']} style={StyleSheet.absoluteFill} />
        <View style={[styles.play, styles.storyPlay, !ready && { backgroundColor: 'rgba(255,255,255,0.2)' }]}>
          <Icon name={ready ? 'play' : 'time-outline'} size={24} color="#fff" />
        </View>
      </View>
      <View style={styles.storyBody}>
        <Text style={styles.storyKicker}>{t.app.storyKicker}</Text>
        <Text style={styles.storyTitle}>{s.title}</Text>
        <Text style={styles.storyBlurb}>{s.blurb}</Text>
        <View style={styles.storyCta}>
          <Text style={styles.storyCtaText}>{ready ? t.app.watchFilm : t.app.comingSoon}</Text>
        </View>
      </View>
    </Pressable>
  );
}

/** Today's date and, in the program, the week chip (the welcome line itself is in the top bar). */
function Greeting({ week }: { week: string | null }) {
  const { fmtDayLong } = useFmt();
  return (
    <View style={ls.greetRow}>
      <View style={ls.dateChip}>
        <Icon name="calendar-clear-outline" size={15} color={brand.accent} />
        <Text style={ls.dateText}>{fmtDayLong(new Date())}</Text>
      </View>
      {week ? (
        <View style={ls.weekChip}>
          <Text style={ls.weekText}>{week}</Text>
        </View>
      ) : null}
    </View>
  );
}

/**
 * The big banner at the top of Home (like the hero cards in the reference shots): red-to-coral gradient, MD Sir's
 * photo melting into it on the right, the program promise and one white button that carries on the lesson
 * (or opens My learning / Courses).
 */
function Hero({ courses }: { courses: Mine[] }) {
  const { t } = useT();
  const A = t.app;
  const focus = courses.find((m) => m.resume && m.resume.watchedSec > 0) ?? courses.find((m) => m.resume);
  const resume = focus?.resume ?? null;
  const go = () => (resume ? openLesson(resume, t.learn.lockedToast) : router.push(courses.length ? '/learn' : '/courses'));
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${A.heroTitle}. ${resume ? A.heroContinue : A.heroStart}`} onPress={go} style={({ pressed }) => [hs.card, pressed && { transform: [{ scale: 0.99 }] }]}>
      <GradFill deep />
      <View style={hs.photo}>
        <Image source={require('../../../assets/photos/md-bobby-singh.webp')} contentFit="cover" contentPosition="top" style={StyleSheet.absoluteFill} />
        <LinearGradient colors={['#e6363d', 'rgba(230,54,61,0)']} start={{ x: 0, y: 0.5 }} end={{ x: 0.6, y: 0.5 }} style={StyleSheet.absoluteFill} />
      </View>
      {/* Soft glass circles for depth */}
      <View style={[hs.bubble, { width: 140, height: 140, left: -50, bottom: -60 }]} />
      <View style={[hs.bubble, { width: 70, height: 70, left: 120, top: -28 }]} />
      <View style={hs.body}>
        <View style={hs.kicker}>
          <Text style={hs.kickerText}>{A.heroKicker}</Text>
        </View>
        <Text style={hs.title}>{A.heroTitle}</Text>
        <Text style={hs.sub} numberOfLines={3}>
          {A.heroSub}
        </Text>
        <View style={hs.cta}>
          <Text style={hs.ctaText}>{resume ? A.heroContinue : A.heroStart}</Text>
          <Icon name="arrow-forward" size={15} color={brand.accent} />
        </View>
      </View>
    </Pressable>
  );
}

/**
 * "Continue learning", kept small (user, Dec 8): one slim card with the course photo, the lesson to carry on, a thin
 * bar with the course progress, and a round play button. Tapping it opens the lesson (or My learning when every open
 * lesson is watched). Hidden when the student has no course yet.
 */
function Learning({ courses }: { courses: Mine[] }) {
  const { t } = useT();
  const H = t.home;
  const A = t.app;
  if (!courses.length) return null;
  // The course to carry on: one with a lesson already started, else the first with an open lesson.
  const focus = courses.find((m) => m.resume && m.resume.watchedSec > 0) ?? courses.find((m) => m.resume) ?? courses[0];
  const { course, all, resume, pct, done } = focus;
  const n = resume ? all.findIndex((l) => l.id === resume.id) + 1 : 0;
  const photo = assetUrl(course.cover || DEFAULT_COVER);
  const go = () => (resume ? openLesson(resume, t.learn.lockedToast) : router.push('/learn'));
  const title = resume ? resume.title : H.resumeNone;
  const line = resume ? `${course.title} · ${H.lessonOf(n, all.length)}` : `${course.title} · ${H.lessonsDone(done, all.length)}`;

  return (
    <>
      <Heading>{A.continueTitle}</Heading>
      <Pressable accessibilityRole="button" accessibilityLabel={`${title}. ${line}`} onPress={go} style={({ pressed }) => [ls.card, pressed && { opacity: 0.9 }]}>
        <View style={ls.thumb}>{photo ? <Image source={{ uri: photo }} contentFit="cover" style={StyleSheet.absoluteFill} transition={200} /> : null}</View>
        <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
          <Text style={ls.title} numberOfLines={1}>
            {title}
          </Text>
          <Text style={ls.small} numberOfLines={1}>
            {line}
          </Text>
          <View style={ls.barRow}>
            <View style={{ flex: 1 }}>
              <Bar pct={pct} thin tone={pct >= 100 ? 'good' : undefined} />
            </View>
            <Text style={ls.pct}>{pct}%</Text>
          </View>
        </View>
        <View style={ls.play}>
          {isGlass ? <GradFill /> : null}
          <Icon name={resume ? 'play' : 'arrow-forward'} size={18} color="#fff" />
        </View>
      </Pressable>
    </>
  );
}

const hs = StyleSheet.create({
  card: { flex: 1, minHeight: 214, borderRadius: 26, overflow: 'hidden', boxShadow: glass.glow, borderWidth: 1, borderColor: 'rgba(255,255,255,0.35)' },
  photo: { position: 'absolute', top: 0, bottom: 0, right: 0, width: '46%' },
  bubble: { position: 'absolute', borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.12)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)' },
  body: { width: '64%', padding: 18, gap: 8 },
  kicker: { alignSelf: 'flex-start', backgroundColor: 'rgba(255,255,255,0.22)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.4)', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  kickerText: { fontFamily: font.heavy, fontSize: 10.5, letterSpacing: 1, color: '#fff' },
  title: { fontFamily: font.heavy, fontSize: 23, lineHeight: 27, color: '#fff', letterSpacing: -0.3 },
  sub: { fontFamily: font.medium, fontSize: 13.5, lineHeight: 18, color: 'rgba(255,255,255,0.88)' },
  cta: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', marginTop: 4, backgroundColor: '#fff', borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10, boxShadow: '0px 6px 14px -6px rgba(0,0,0,0.3)' },
  ctaText: { fontFamily: font.heavy, fontSize: 14.5, color: brand.accent },
});

const ls = StyleSheet.create({
  greetRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginTop: -4 },
  dateChip: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,255,255,0.7)', borderWidth: 1, borderColor: glass.edge, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  dateText: { fontFamily: font.bold, fontSize: 13.5, color: brand.ink },
  weekChip: { backgroundColor: brand.okBg, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 },
  weekText: { fontFamily: font.bold, fontSize: 13, color: brand.ok },
  card: { ...cardSurface, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10 },
  thumb: { width: 58, height: 58, borderRadius: 14, overflow: 'hidden', backgroundColor: brand.track },
  title: { fontFamily: font.heavy, fontSize: 15.5, lineHeight: 20, color: brand.ink },
  small: { fontFamily: font.medium, fontSize: 12.5, color: brand.muted },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 3 },
  pct: { fontFamily: font.bold, fontSize: 12.5, color: brand.ink },
  play: { width: 44, height: 44, borderRadius: 22, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: brand.accent, paddingLeft: 2, boxShadow: isGlass ? glass.glow : undefined },
});

const styles = StyleSheet.create({
  bleed: { marginHorizontal: -16 },
  row: { gap: 12, paddingHorizontal: 16 },
  errorBox: { ...cardSurface, gap: 10, padding: 14 },
  errorText: { fontFamily: font.medium, fontSize: 15, color: brand.ink },

  course: { ...cardSurface, flexDirection: 'row', gap: 12, padding: 10 },
  cover: { width: 104, alignSelf: 'stretch', minHeight: 132, borderRadius: 14, overflow: 'hidden', backgroundColor: brand.track },
  coverBadge: { position: 'absolute', top: 6, left: 6, width: 22, height: 22, borderRadius: 11, backgroundColor: brand.ok, alignItems: 'center', justifyContent: 'center' },
  courseBody: { flex: 1, minWidth: 0, gap: 4, paddingVertical: 2, paddingRight: 2 },
  kindRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  kind: { fontFamily: font.bold, fontSize: 11.5, letterSpacing: 0.6, textTransform: 'uppercase', color: brand.accent, flexShrink: 1 },
  courseTitle: { fontFamily: font.heavy, fontSize: 17, lineHeight: 21, color: brand.ink, letterSpacing: -0.2 },
  facts: { fontFamily: font.medium, fontSize: 13, color: brand.muted },
  batch: { flexDirection: 'row', alignItems: 'flex-start', gap: 5, marginTop: 1 },
  batchText: { fontFamily: font.bold, fontSize: 12.5, color: brand.accent, flexShrink: 1 },
  foot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 'auto', paddingTop: 6 },
  ownedRow: { flexDirection: 'row', alignItems: 'center', gap: 5, flexShrink: 1 },
  owned: { fontFamily: font.bold, fontSize: 13.5, color: brand.ok, flexShrink: 1 },
  cta: { minHeight: 40, paddingHorizontal: 14, borderRadius: 12, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: brand.accent, flexShrink: 0 },
  ctaText: { fontFamily: font.bold, fontSize: 14, color: '#fff' },

  play: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(224,20,38,0.92)', alignItems: 'center', justifyContent: 'center', paddingLeft: 3 },
  channel: { ...cardSurface, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, minHeight: 64 },
  channelTitle: { fontFamily: font.bold, fontSize: 15.5, color: brand.ink },
  channelSub: { fontFamily: font.medium, fontSize: 13, color: brand.muted },

  testimonial: { ...cardSurface, width: 230, overflow: 'hidden' },
  testimonialBody: { padding: 12, gap: 4 },
  quote: { fontFamily: font.medium, fontSize: 14, lineHeight: 20, color: brand.ink, minHeight: 60 },
  who: { fontFamily: font.heavy, fontSize: 14.5, color: brand.ink, marginTop: 4 },
  whoSub: { fontFamily: font.medium, fontSize: 12.5, color: brand.muted },

  story: { borderRadius: 24, overflow: 'hidden', marginBottom: 8, boxShadow: glass.shadow },
  storyMedia: { height: 200, alignItems: 'center', justifyContent: 'center' },
  storyPlay: { width: 60, height: 60, borderRadius: 30 },
  storyBody: { padding: 16, paddingTop: 4, gap: 6 },
  storyKicker: { fontFamily: font.heavy, fontSize: 11.5, letterSpacing: 1.4, color: '#ff8a94' },
  storyTitle: { fontFamily: font.heavy, fontSize: 22, color: '#fff' },
  storyBlurb: { fontFamily: font.medium, fontSize: 14.5, lineHeight: 20, color: 'rgba(255,255,255,0.8)' },
  storyCta: { alignSelf: 'flex-start', marginTop: 6, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 10, backgroundColor: 'rgba(255,255,255,0.14)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)' },
  storyCtaText: { fontFamily: font.bold, fontSize: 14, color: '#fff' },
});
