import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { EventsStrip } from '@/components/events-strip';
import { Icon } from '@/components/icon';
import { Heading, TabPage } from '@/components/kap';
import { VideoCard, VideoThumb } from '@/components/media-cards';
import { openLesson } from '@/components/course-page';
import { Bar, Button } from '@/components/ui';
import { assetUrl } from '@/lib/assets';
import { useAuth } from '@/lib/auth';
import { brand, font, iconTone } from '@/lib/brand';
import { clock, DEFAULT_COVER, summarize, useMyCourses, type Mine } from '@/lib/courses';
import { FEATURES } from '@/lib/features';
import { rupees } from '@/lib/format';
import { buyCourse, openVideo, type FeaturedCourse, type HomeData, type Testimonial } from '@/lib/home';
import { useFmt, useT } from '@/lib/i18n';
import { useApi, useWrite } from '@/lib/use-api';

/**
 * Home (Nov 28, the client's order): the slider, featured courses with prices (View details / Buy now), free
 * videos from MD Sir's YouTube channel, partner testimonials, and the AI short film of his life story.
 * The community feed moved to /community.
 */
export default function Home() {
  const { t } = useT();
  const A = t.app;
  const home = useApi<HomeData>('/home');
  const mine = useMyCourses();
  const d = home.data;
  const reload = async () => {
    await Promise.all([home.reload(), mine.reload()]);
  };

  return (
    <TabPage onRefresh={reload}>
      <Greeting week={mine.enrollment ? t.home.week(mine.enrollment.currentWeek, mine.enrollment.program.durationWeeks) : null} />
      <Learning courses={mine.courses.map(summarize)} />

      <EventsStrip />

      <Heading>{A.featured}</Heading>
      {d ? d.featured.map((c) => <CourseCard key={c.slug} course={c} />) : <ActivityIndicator color={brand.accent} style={{ marginVertical: 24 }} />}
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

          <Heading>{A.lifeStory}</Heading>
          <StoryCard story={d.story} />
        </>
      ) : null}
    </TabPage>
  );
}

function CourseCard({ course: c }: { course: FeaturedCourse }) {
  const { t } = useT();
  const A = t.app;
  const { fmtDay } = useFmt();
  const write = useWrite();
  const details = () => router.push({ pathname: '/course-info/[slug]', params: { slug: c.slug } });
  const meta = [c.kind === 'program' ? `${A.weeks(c.durationWeeks ?? 16)}${FEATURES.live ? ` · ${A.liveClasses}` : ''}` : A.selfPaced, A.lessons(c.lessons), c.level].filter(Boolean).join(' · ');

  return (
    <View style={styles.course}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${c.title}, view details`} onPress={details}>
        <View style={styles.cover}>
          {c.coverUrl ? <Image source={{ uri: c.coverUrl }} contentFit="cover" style={StyleSheet.absoluteFill} /> : null}
          <LinearGradient colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.65)']} style={StyleSheet.absoluteFill} />
          <View style={styles.kindChip}>
            <Text style={styles.kindText}>{c.kind === 'program' ? (FEATURES.live ? A.kindLive : A.kindProgram) : A.kindSelf}</Text>
          </View>
          <Text style={styles.coverTitle} numberOfLines={2}>
            {c.title}
          </Text>
        </View>
      </Pressable>
      <View style={styles.courseBody}>
        {c.tagline ? (
          <Text style={styles.tagline} numberOfLines={3}>
            {c.tagline}
          </Text>
        ) : null}
        <Text style={styles.meta}>{meta}</Text>
        {c.nextBatch ? (
          <View style={styles.batch}>
            <Icon name="calendar-outline" size={16} color={brand.ink} />
            <Text style={styles.batchText}>
              {A.batchStarts(c.nextBatch.name.split(' · ')[0], fmtDay(c.nextBatch.startDate), c.nextBatch.seatsLeft)}
            </Text>
          </View>
        ) : null}
        <View style={styles.priceRow}>
          <Text style={styles.price}>{c.price ? rupees(c.price) : A.priceOnRequest}</Text>
          {c.mrp ? <Text style={styles.mrp}>{rupees(c.mrp)}</Text> : null}
          {c.price ? <Text style={styles.gst}>{A.gst}</Text> : null}
        </View>
        {c.owned ? <Text style={styles.owned}>{A.enrolled}</Text> : null}
        <View style={styles.actions}>
          <Button small variant="quiet" label={A.viewDetails} onPress={details} style={{ flex: 1 }} />
          {c.owned ? (
            <Button small label={A.openCourse} onPress={() => router.push({ pathname: '/course/[slug]', params: { slug: c.slug } })} style={{ flex: 1 }} />
          ) : (
            <Button small label={A.buyNow} onPress={() => void buyCourse(c, (p, m) => write(p, m), t.courses)} style={{ flex: 1 }} />
          )}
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

/** "Good morning, Ritesh" with today's date and, in the program, the week chip (website dashboard header). */
function Greeting({ week }: { week: string | null }) {
  const { t } = useT();
  const { fmtDayLong } = useFmt();
  const { session } = useAuth();
  const hour = Number(new Date().toLocaleString('en-GB', { hour: 'numeric', hour12: false, timeZone: 'Asia/Kolkata' }));
  const hello = hour < 12 ? t.greet.morning : hour < 17 ? t.greet.afternoon : t.greet.evening;
  const first = session?.user.name.split(' ')[0] ?? '';
  return (
    <View style={ls.greet}>
      <Text style={ls.hello}>
        {hello}
        {first ? `, ${first}` : ''}
      </Text>
      <View style={ls.greetRow}>
        <Text style={ls.muted}>{fmtDayLong(new Date())}</Text>
        {week ? (
          <View style={ls.weekChip}>
            <Text style={ls.weekText}>{week}</Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

/**
 * The website dashboard's two learning cards: "Carry on where you stopped" (photo, the lesson with its watched bar,
 * Up next, Resume lesson) and the course progress with the next goal. Hidden when the student has no course yet.
 */
function Learning({ courses }: { courses: Mine[] }) {
  const { t } = useT();
  const H = t.home;
  if (!courses.length) return null;
  // The course to carry on: one with a lesson already started, else the first with an open lesson.
  const focus = courses.find((m) => m.resume && m.resume.watchedSec > 0) ?? courses.find((m) => m.resume) ?? courses[0];
  const { course, all, resume, pct, done, modules } = focus;
  const n = resume ? all.findIndex((l) => l.id === resume.id) + 1 : 0;
  const upNext = resume ? all.slice(n, n + 3) : [];
  const photo = assetUrl(course.cover || DEFAULT_COVER);
  const goal = modules.find((m) => m.lessons.some((l) => !l.completed));
  const goalLeft = goal ? goal.lessons.filter((l) => !l.completed).length : 0;

  return (
    <>
      <View style={ls.card}>
        <View style={ls.photo}>
          {photo ? <Image source={{ uri: photo }} contentFit="cover" style={StyleSheet.absoluteFill} transition={200} /> : null}
        </View>
        <View style={ls.body}>
          <Text style={ls.eyebrow}>{resume ? (resume.watchedSec > 0 ? H.resumeWhere : H.resumeStart) : H.resumeNone}</Text>
          {resume ? (
            <>
              <Text style={ls.small} numberOfLines={1}>
                {course.title} · {H.lessonOf(n, all.length)}
              </Text>
              <Text style={ls.title} numberOfLines={2}>
                {resume.title}
              </Text>
              {resume.durationSec > 0 ? (
                <View style={{ gap: 6 }}>
                  <Bar pct={(resume.watchedSec / resume.durationSec) * 100} thin />
                  <Text style={ls.small}>{H.watchedOf(clock(resume.watchedSec), clock(resume.durationSec))}</Text>
                </View>
              ) : null}
              <Pressable accessibilityRole="button" onPress={() => openLesson(resume, t.learn.lockedToast)} style={({ pressed }) => [ls.primary, pressed && { backgroundColor: brand.accentDark }]}>
                <Icon name="play" size={16} color="#fff" />
                <Text style={ls.primaryText}>{resume.watchedSec > 0 ? H.resumeCta : H.startCta}</Text>
              </Pressable>
            </>
          ) : (
            <Text style={ls.muted}>{H.resumeEmptyTitle}</Text>
          )}
        </View>
        {upNext.length ? (
          <View style={ls.next}>
            <Text style={ls.label}>{H.upNext}</Text>
            {upNext.map((l) => (
              <Pressable key={l.id} accessibilityRole="button" onPress={() => openLesson(l, t.learn.lockedToast)} style={ls.nextRow}>
                <Icon name={l.locked ? 'lock-closed-outline' : 'play-circle-outline'} size={18} color={iconTone} />
                <Text style={[ls.nextTitle, l.locked && { color: brand.muted }]} numberOfLines={1}>
                  {l.title}
                </Text>
                <Text style={ls.small}>{l.locked ? H.opensLater : clock(l.durationSec)}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}
      </View>

      <View style={[ls.card, ls.progress]}>
        <View style={ls.progressTop}>
          <View style={{ flex: 1 }}>
            <Text style={ls.label}>{H.progress}</Text>
            <Text style={ls.small}>{H.lessonsDone(done, all.length)}</Text>
          </View>
          <Text style={ls.pct}>{pct}%</Text>
        </View>
        <Bar pct={pct} tone={pct >= 100 ? 'good' : undefined} />
        {goal ? (
          <View style={ls.goal}>
            <Icon name="flag-outline" size={18} color={iconTone} />
            <View style={{ flex: 1 }}>
              <Text style={ls.label}>{H.nextGoal}</Text>
              <Text style={ls.goalText}>{H.finishPart(goal.title, goalLeft)}</Text>
            </View>
          </View>
        ) : null}
      </View>
    </>
  );
}

const ls = StyleSheet.create({
  greet: { gap: 4, marginTop: 2 },
  hello: { fontFamily: font.bold, fontSize: 24, lineHeight: 30, color: brand.ink, letterSpacing: -0.3 },
  greetRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  weekChip: { backgroundColor: brand.okBg, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 },
  weekText: { fontFamily: font.medium, fontSize: 13, color: brand.ok },
  muted: { fontFamily: font.regular, fontSize: 15, lineHeight: 21, color: brand.muted },
  small: { fontFamily: font.regular, fontSize: 13.5, color: brand.muted },
  label: { fontFamily: font.medium, fontSize: 13, color: brand.muted },
  card: { backgroundColor: brand.surface, borderRadius: 12, borderWidth: 1, borderColor: brand.line, overflow: 'hidden' },
  photo: { aspectRatio: 16 / 7, backgroundColor: brand.track },
  body: { padding: 16, gap: 8 },
  eyebrow: { fontFamily: font.bold, fontSize: 13.5, color: brand.accent },
  title: { fontFamily: font.bold, fontSize: 19, lineHeight: 25, color: brand.ink },
  primary: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 48, borderRadius: 8, backgroundColor: brand.accent, marginTop: 4 },
  primaryText: { fontFamily: font.bold, fontSize: 16, color: '#fff' },
  next: { borderTopWidth: 1, borderTopColor: brand.line, paddingHorizontal: 16, paddingVertical: 12, gap: 4 },
  nextRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 40 },
  nextTitle: { flex: 1, fontFamily: font.medium, fontSize: 15, color: brand.ink },
  progress: { padding: 16, gap: 12 },
  progressTop: { flexDirection: 'row', alignItems: 'flex-end', gap: 12 },
  pct: { fontFamily: font.heavy, fontSize: 30, color: brand.ink, letterSpacing: -0.5 },
  goal: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, padding: 12, borderRadius: 8, backgroundColor: '#f6f6f7' },
  goalText: { fontFamily: font.medium, fontSize: 15, lineHeight: 21, color: brand.ink },
});

const styles = StyleSheet.create({
  bleed: { marginHorizontal: -16 },
  row: { gap: 12, paddingHorizontal: 16 },
  errorBox: { gap: 10, padding: 14, borderRadius: 12, backgroundColor: brand.surface, borderWidth: 1, borderColor: brand.line },
  errorText: { fontFamily: font.medium, fontSize: 15, color: brand.ink },

  course: { borderRadius: 12, backgroundColor: brand.surface, borderWidth: 1, borderColor: brand.line, overflow: 'hidden' },
  cover: { height: 170, backgroundColor: brand.ink, justifyContent: 'flex-end', padding: 14 },
  kindChip: { position: 'absolute', top: 12, left: 12, backgroundColor: 'rgba(11,11,15,0.75)', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 },
  kindText: { fontFamily: font.heavy, fontSize: 11, letterSpacing: 1.2, color: '#fff' },
  coverTitle: { fontFamily: font.heavy, fontSize: 24, lineHeight: 28, color: '#fff' },
  courseBody: { padding: 14, gap: 8 },
  tagline: { fontFamily: font.medium, fontSize: 15, lineHeight: 21, color: brand.ink },
  meta: { fontFamily: font.bold, fontSize: 13, color: brand.muted },
  batch: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', backgroundColor: brand.bg, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6 },
  batchText: { fontFamily: font.bold, fontSize: 13, color: brand.ink, flexShrink: 1 },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', gap: 8, marginTop: 2 },
  price: { fontFamily: font.heavy, fontSize: 24, color: brand.ink },
  mrp: { fontFamily: font.medium, fontSize: 15, color: brand.muted, textDecorationLine: 'line-through' },
  gst: { fontFamily: font.medium, fontSize: 13, color: brand.muted },
  owned: { fontFamily: font.bold, fontSize: 13.5, color: brand.ok },
  actions: { flexDirection: 'row', gap: 10, marginTop: 4 },

  play: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(224,20,38,0.92)', alignItems: 'center', justifyContent: 'center', paddingLeft: 3 },
  channel: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, minHeight: 64, borderRadius: 12, backgroundColor: brand.surface, borderWidth: 1, borderColor: brand.line },
  channelTitle: { fontFamily: font.bold, fontSize: 15.5, color: brand.ink },
  channelSub: { fontFamily: font.medium, fontSize: 13, color: brand.muted },

  testimonial: { width: 230, borderRadius: 12, backgroundColor: brand.surface, borderWidth: 1, borderColor: brand.line, overflow: 'hidden' },
  testimonialBody: { padding: 12, gap: 4 },
  quote: { fontFamily: font.medium, fontSize: 14, lineHeight: 20, color: brand.ink, minHeight: 60 },
  who: { fontFamily: font.heavy, fontSize: 14.5, color: brand.ink, marginTop: 4 },
  whoSub: { fontFamily: font.medium, fontSize: 12.5, color: brand.muted },

  story: { borderRadius: 12, overflow: 'hidden', marginBottom: 8 },
  storyMedia: { height: 200, alignItems: 'center', justifyContent: 'center' },
  storyPlay: { width: 60, height: 60, borderRadius: 30 },
  storyBody: { padding: 16, paddingTop: 4, gap: 6 },
  storyKicker: { fontFamily: font.heavy, fontSize: 11.5, letterSpacing: 1.4, color: '#ff8a94' },
  storyTitle: { fontFamily: font.heavy, fontSize: 22, color: '#fff' },
  storyBlurb: { fontFamily: font.medium, fontSize: 14.5, lineHeight: 20, color: 'rgba(255,255,255,0.8)' },
  storyCta: { alignSelf: 'flex-start', marginTop: 6, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 10, backgroundColor: 'rgba(255,255,255,0.14)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)' },
  storyCtaText: { fontFamily: font.bold, fontSize: 14, color: '#fff' },
});
