import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { EventsStrip } from '@/components/events-strip';
import { Icon } from '@/components/icon';
import { Heading, TabPage } from '@/components/kap';
import { VideoCard, VideoThumb } from '@/components/media-cards';
import { Button } from '@/components/ui';
import { brand, font } from '@/lib/brand';
import { FEATURES } from '@/lib/features';
import { rupees } from '@/lib/format';
import { buyCourse, openVideo, type FeaturedCourse, type HomeData, type Testimonial } from '@/lib/home';
import { useApi, useWrite } from '@/lib/use-api';

/**
 * Home (Nov 28, the client's order): the slider, featured courses with prices (View details / Buy now), free
 * videos from MD Sir's YouTube channel, partner testimonials, and the AI short film of his life story.
 * The community feed moved to /community.
 */
export default function Home() {
  const home = useApi<HomeData>('/home');
  const d = home.data;

  return (
    <TabPage onRefresh={home.reload}>
      <EventsStrip />

      <Heading>Featured courses</Heading>
      {d ? d.featured.map((c) => <CourseCard key={c.slug} course={c} />) : <ActivityIndicator color={brand.accent} style={{ marginVertical: 24 }} />}
      {home.error && !d ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{home.error}</Text>
          <Button small variant="quiet" label="Try again" icon="refresh" onPress={() => void home.reload()} />
        </View>
      ) : null}

      {d ? (
        <>
          <Heading action="YouTube" onAction={() => openVideo(d.channelUrl)}>
            Free videos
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
                <Text style={styles.channelTitle}>Watch MD Sir on YouTube</Text>
                <Text style={styles.channelSub}>Free videos on the contract food business</Text>
              </View>
              <Icon name="chevron-forward" size={20} color={brand.muted} />
            </Pressable>
          )}

          {d.testimonials.length ? (
            <>
              <Heading>What our partners say</Heading>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row} style={styles.bleed}>
                {d.testimonials.map((t) => (
                  <TestimonialCard key={t.youtubeId} item={t} />
                ))}
              </ScrollView>
            </>
          ) : null}

          <Heading>Life story</Heading>
          <StoryCard story={d.story} />
        </>
      ) : null}
    </TabPage>
  );
}

function CourseCard({ course: c }: { course: FeaturedCourse }) {
  const write = useWrite();
  const details = () => router.push({ pathname: '/course-info/[slug]', params: { slug: c.slug } });
  const meta = [c.kind === 'program' ? `${c.durationWeeks ?? 16} weeks${FEATURES.live ? ' · Live classes' : ''}` : 'Self-paced', `${c.lessons} lessons`, c.level].filter(Boolean).join(' · ');

  return (
    <View style={styles.course}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${c.title}, view details`} onPress={details}>
        <View style={styles.cover}>
          {c.coverUrl ? <Image source={{ uri: c.coverUrl }} contentFit="cover" style={StyleSheet.absoluteFill} /> : null}
          <LinearGradient colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.65)']} style={StyleSheet.absoluteFill} />
          <View style={styles.kindChip}>
            <Text style={styles.kindText}>{c.kind === 'program' ? (FEATURES.live ? 'LIVE PROGRAM' : 'PROGRAM') : 'SELF-PACED'}</Text>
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
              {c.nextBatch.name.split(' · ')[0]} starts {new Date(c.nextBatch.startDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} · {c.nextBatch.seatsLeft} seats left
            </Text>
          </View>
        ) : null}
        <View style={styles.priceRow}>
          <Text style={styles.price}>{c.price ? rupees(c.price) : 'Price on request'}</Text>
          {c.mrp ? <Text style={styles.mrp}>{rupees(c.mrp)}</Text> : null}
          {c.price ? <Text style={styles.gst}>+ 18% GST</Text> : null}
        </View>
        {c.owned ? <Text style={styles.owned}>You are enrolled in this course</Text> : null}
        <View style={styles.actions}>
          <Button small variant="quiet" label="View details" onPress={details} style={{ flex: 1 }} />
          {c.owned ? (
            <Button small label="Open course" onPress={() => router.push({ pathname: '/course/[slug]', params: { slug: c.slug } })} style={{ flex: 1 }} />
          ) : (
            <Button small label="Buy now" onPress={() => void buyCourse(c, (p, m) => write(p, m))} style={{ flex: 1 }} />
          )}
        </View>
      </View>
    </View>
  );
}

function TestimonialCard({ item: t }: { item: Testimonial }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Watch ${t.name} on YouTube`} onPress={() => openVideo(t.url)} style={({ pressed }) => [styles.testimonial, pressed && { opacity: 0.85 }]}>
      <VideoThumb uri={t.thumbnailUrl} length={t.length} width={230} />
      <View style={styles.testimonialBody}>
        <Icon name="chatbubble-outline" size={18} color={brand.accent} />
        <Text style={styles.quote} numberOfLines={3}>
          {t.line}
        </Text>
        <Text style={styles.who}>{t.name}</Text>
        <Text style={styles.whoSub}>Redbean partner</Text>
      </View>
    </Pressable>
  );
}

function StoryCard({ story: s }: { story: HomeData['story'] }) {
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
        <Text style={styles.storyKicker}>AI SHORT FILM · LIFETIME STORY</Text>
        <Text style={styles.storyTitle}>{s.title}</Text>
        <Text style={styles.storyBlurb}>{s.blurb}</Text>
        <View style={styles.storyCta}>
          <Text style={styles.storyCtaText}>{ready ? 'Watch the film' : 'Coming soon'}</Text>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bleed: { marginHorizontal: -16 },
  row: { gap: 12, paddingHorizontal: 16 },
  errorBox: { gap: 10, padding: 14, borderRadius: 16, backgroundColor: brand.surface, borderWidth: 1, borderColor: brand.line },
  errorText: { fontFamily: font.medium, fontSize: 15, color: brand.ink },

  course: { borderRadius: 20, backgroundColor: brand.surface, borderWidth: 1, borderColor: brand.line, overflow: 'hidden' },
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
  channel: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, minHeight: 64, borderRadius: 16, backgroundColor: brand.surface, borderWidth: 1, borderColor: brand.line },
  channelTitle: { fontFamily: font.bold, fontSize: 15.5, color: brand.ink },
  channelSub: { fontFamily: font.medium, fontSize: 13, color: brand.muted },

  testimonial: { width: 230, borderRadius: 16, backgroundColor: brand.surface, borderWidth: 1, borderColor: brand.line, overflow: 'hidden' },
  testimonialBody: { padding: 12, gap: 4 },
  quote: { fontFamily: font.medium, fontSize: 14, lineHeight: 20, color: brand.ink, minHeight: 60 },
  who: { fontFamily: font.heavy, fontSize: 14.5, color: brand.ink, marginTop: 4 },
  whoSub: { fontFamily: font.medium, fontSize: 12.5, color: brand.muted },

  story: { borderRadius: 20, overflow: 'hidden', marginBottom: 8 },
  storyMedia: { height: 200, alignItems: 'center', justifyContent: 'center' },
  storyPlay: { width: 60, height: 60, borderRadius: 30 },
  storyBody: { padding: 16, paddingTop: 4, gap: 6 },
  storyKicker: { fontFamily: font.heavy, fontSize: 11.5, letterSpacing: 1.4, color: '#ff8a94' },
  storyTitle: { fontFamily: font.heavy, fontSize: 22, color: '#fff' },
  storyBlurb: { fontFamily: font.medium, fontSize: 14.5, lineHeight: 20, color: 'rgba(255,255,255,0.8)' },
  storyCta: { alignSelf: 'flex-start', marginTop: 6, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 10, backgroundColor: 'rgba(255,255,255,0.14)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)' },
  storyCtaText: { fontFamily: font.bold, fontSize: 14, color: '#fff' },
});
