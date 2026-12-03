import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { Icon } from '@/components/icon';
import { brand, font } from '@/lib/brand';
import { FEATURES } from '@/lib/features';
import { ago, compact } from '@/lib/community';
import { minutes, rupees } from '@/lib/format';
import { openVideo, type FeaturedCourse, type YouTubeVideo } from '@/lib/home';

/**
 * Cards shared by Home and Courses: a YouTube video card (with its 16:9 thumbnail) and a course card with
 * price, learners, videos and hours (photo on the left).
 */

/** A 16:9 photo with a red play button and an optional length badge. */
export function VideoThumb({ uri, length, width }: { uri: string; length?: string; width: number }) {
  return (
    <View style={[styles.thumb, { width, height: Math.round((width * 9) / 16) }]}>
      <Image source={{ uri }} contentFit="cover" style={StyleSheet.absoluteFill} />
      <View style={styles.play}>
        <Icon name="play" size={18} color="#fff" />
      </View>
      {length ? (
        <View style={styles.length}>
          <Text style={styles.lengthText}>{length}</Text>
        </View>
      ) : null}
    </View>
  );
}

/** A free YouTube video: thumbnail, title, how long ago. Opens YouTube. */
export function VideoCard({ video: v, width = 250 }: { video: YouTubeVideo; width?: number }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Play on YouTube: ${v.title}`} onPress={() => openVideo(v.url)} style={({ pressed }) => [{ width, gap: 6 }, pressed && { opacity: 0.85 }]}>
      <VideoThumb uri={v.thumbnailUrl} width={width} />
      <Text style={styles.videoTitle} numberOfLines={2}>
        {v.title}
      </Text>
      <Text style={styles.sub}>{ago(v.publishedAt)}</Text>
    </Pressable>
  );
}

/**
 * A course for sale or in progress, photo on the left and details on the right (the client asked for that on
 * Courses): kind badge, title, coach, videos and total time, learners, then price (or Enrolled) and a red
 * View button. The photo is about a third of the card, 104 to 150 px, so small phones keep room for the text.
 */
export function CourseTile({ course: c }: { course: FeaturedCourse }) {
  const width = useWindowDimensions().width;
  const photoW = Math.round(Math.min(150, Math.max(104, (Math.min(width, 640) - 32) * 0.36)));
  const open = () =>
    c.owned ? router.push({ pathname: '/course/[slug]', params: { slug: c.slug } }) : router.push({ pathname: '/course-info/[slug]', params: { slug: c.slug } });
  const facts = [`${c.lessons} videos`, c.durationSec ? minutes(c.durationSec) : null].filter(Boolean).join(' · ');
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${c.title}, ${facts}`} onPress={open} style={({ pressed }) => [styles.tile, pressed && { opacity: 0.92, transform: [{ scale: 0.99 }] }]}>
      <View style={[styles.tileCover, { width: photoW }]}>
        {c.coverUrl ? <Image source={{ uri: c.coverUrl }} contentFit="cover" style={StyleSheet.absoluteFill} transition={200} /> : null}
        <View style={[styles.kind, c.kind === 'program' && { backgroundColor: brand.accent }]}>
          {c.kind === 'program' ? <View style={styles.liveDot} /> : null}
          <Text style={styles.kindText}>{c.kind === 'program' ? (FEATURES.live ? 'LIVE' : 'PROGRAM') : 'SELF-PACED'}</Text>
        </View>
      </View>
      <View style={styles.tileBody}>
        <Text style={styles.tileTitle} numberOfLines={2}>
          {c.title}
        </Text>
        <Text style={styles.sub} numberOfLines={1}>
          Bobby Singh
        </Text>
        <View style={styles.facts}>
          <Icon name="play-circle-outline" size={15} color={brand.muted} />
          <Text style={styles.factText} numberOfLines={1}>
            {facts}
          </Text>
        </View>
        {c.learners ? (
          <View style={styles.facts}>
            <Icon name="people-outline" size={15} color={brand.muted} />
            <Text style={styles.factText} numberOfLines={1}>
              {compact(c.learners)} learning
            </Text>
          </View>
        ) : null}
        <View style={styles.tileFoot}>
          {c.owned ? (
            <Text style={[styles.price, { color: brand.ok, fontSize: 14 }]}>Enrolled</Text>
          ) : (
            <Text style={styles.price} numberOfLines={1}>
              {c.price ? rupees(c.price) : 'Ask us'}
            </Text>
          )}
          <View style={styles.viewBtn}>
            <Text style={styles.viewBtnText}>{c.owned ? 'Open' : 'View'}</Text>
          </View>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  thumb: { borderRadius: 14, overflow: 'hidden', backgroundColor: brand.ink, alignItems: 'center', justifyContent: 'center' },
  play: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(224,20,38,0.92)', alignItems: 'center', justifyContent: 'center', paddingLeft: 3 },
  length: { position: 'absolute', right: 8, bottom: 8, backgroundColor: 'rgba(0,0,0,0.75)', borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
  lengthText: { fontFamily: font.bold, fontSize: 11.5, color: '#fff' },
  videoTitle: { fontFamily: font.bold, fontSize: 14.5, lineHeight: 21, color: brand.ink },
  sub: { fontFamily: font.medium, fontSize: 12.5, color: brand.muted },

  tile: { flexDirection: 'row', minHeight: 150, borderRadius: 16, backgroundColor: brand.surface, borderWidth: 1, borderColor: brand.line, overflow: 'hidden' },
  tileCover: { alignSelf: 'stretch', backgroundColor: brand.ink },
  kind: { position: 'absolute', left: 8, top: 8, flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: 'rgba(11,11,15,0.78)', borderRadius: 7, paddingHorizontal: 7, paddingVertical: 3 },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#fff' },
  kindText: { fontFamily: font.heavy, fontSize: 10, letterSpacing: 1, color: '#fff' },
  tileBody: { flex: 1, minWidth: 0, padding: 12, gap: 3, justifyContent: 'center' },
  tileTitle: { fontFamily: font.heavy, fontSize: 16, lineHeight: 21, color: brand.ink },
  facts: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  factText: { flex: 1, fontFamily: font.medium, fontSize: 12.5, color: brand.muted },
  tileFoot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 6 },
  price: { flexShrink: 1, fontFamily: font.heavy, fontSize: 17, color: brand.ink },
  viewBtn: { minHeight: 36, borderRadius: 999, backgroundColor: brand.accent, paddingHorizontal: 16, justifyContent: 'center' },
  viewBtnText: { fontFamily: font.heavy, fontSize: 13.5, color: '#fff' },
});
