import { Image } from 'expo-image';
import { BtnFill } from '@/components/glass';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { CoursePage } from '@/components/course-page';
import { Icon } from '@/components/icon';
import { TabPage } from '@/components/kap';
import { Async, Bar, Button, PageTitle, SearchBox, Segmented, ShowMore } from '@/components/ui';
import { assetUrl } from '@/lib/assets';
import { brand, font, cardSurface, glassBtn, softFill } from '@/lib/brand';
import { clock, DEFAULT_COVER, matches, summarize, useMyCourses, type Mine } from '@/lib/courses';
import { useT } from '@/lib/i18n';

type Filter = 'all' | 'progress' | 'new' | 'finished';
const STEP = 5;

/**
 * My learning, the same as the website: one course goes straight to its watch page; several show as cards with the
 * photo, what comes next, the progress and one button. Long lists get a filter (In progress / Not started /
 * Finished), a search box and 5 at a time.
 */
export default function Learn() {
  const { t } = useT();
  const data = useMyCourses();
  const mine = data.courses.map(summarize);
  const [filter, setFilter] = useState<Filter>('all');
  const [q, setQ] = useState('');
  const [limit, setLimit] = useState(STEP);

  const stateOf = (m: Mine): Exclude<Filter, 'all'> => (m.pct >= 100 ? 'finished' : m.done > 0 || m.all.some((l) => l.watchedSec > 0) ? 'progress' : 'new');
  const count = (f: Filter) => (f === 'all' ? mine.length : mine.filter((m) => stateOf(m) === f).length);
  const order = { progress: 0, new: 1, finished: 2 } as const;
  const listed = mine.filter((m) => (filter === 'all' || stateOf(m) === filter) && matches(q, m.course.title, m.course.tagline)).sort((a, b) => order[stateOf(a)] - order[stateOf(b)]);
  const only = mine.length === 1 ? mine[0] : undefined;

  return (
    <TabPage onRefresh={data.reload}>
      <Async loading={data.loading} error={data.error} onRetry={data.reload}>
        {only ? (
          <>
            <PageTitle title={t.learn.title} sub={t.learn.sub} />
            <CoursePage mine={only} />
          </>
        ) : (
          <>
            <PageTitle title={t.learn.title} sub={t.learn.sub} />
            {mine.length > 3 ? (
              <Segmented
                value={filter}
                onChange={(f) => {
                  setFilter(f);
                  setLimit(STEP);
                }}
                options={[
                  { value: 'all', label: t.common.all, count: count('all') },
                  { value: 'progress', label: t.learn.filterInProgress, count: count('progress') },
                  { value: 'new', label: t.learn.filterNotStarted, count: count('new') },
                  { value: 'finished', label: t.learn.filterFinished, count: count('finished') },
                ]}
              />
            ) : null}
            {mine.length > 5 ? (
              <SearchBox
                value={q}
                onChange={(v) => {
                  setQ(v);
                  setLimit(STEP);
                }}
                placeholder={t.learn.searchPh}
              />
            ) : null}
            {listed.slice(0, limit).map((m) => (
              <CourseCard key={m.course.slug} mine={m} />
            ))}
            {mine.length === 0 ? (
              <>
                <Text style={styles.none}>{t.learn.noCourses}</Text>
                <Button label={t.courses.chooseCourse} icon="arrow-forward" onPress={() => router.push('/courses')} />
              </>
            ) : null}
            {mine.length > 0 && listed.length === 0 ? <Text style={styles.none}>{t.common.noMatch}</Text> : null}
            <ShowMore shown={limit} total={listed.length} step={STEP} onChange={setLimit} moreLabel={t.common.showMore} lessLabel={t.common.showLess} />
          </>
        )}
      </Async>
    </TabPage>
  );
}

/** One course: photo with its kind, name, coach and length, "Up next", then the % with a bar and one button. */
function CourseCard({ mine }: { mine: Mine }) {
  const { t } = useT();
  const { course, pct, done, all, totalSec, resume } = mine;
  const cta = pct >= 100 ? t.learn.reviewCourse : done === 0 ? t.learn.start : t.learn.resume;
  const photo = assetUrl(course.cover || DEFAULT_COVER);
  return (
    <Pressable accessibilityRole="button" onPress={() => router.push(`/course/${course.slug}`)} style={({ pressed }) => [styles.card, pressed && { opacity: 0.9 }]}>
      <View style={styles.photo}>
        {photo ? <Image source={{ uri: photo }} contentFit="cover" style={StyleSheet.absoluteFill} transition={200} /> : null}
        <View style={styles.kind}>
          <Text style={styles.kindText}>{course.kind === 'program' ? t.learn.program : t.learn.shortCourse}</Text>
        </View>
      </View>
      <View style={styles.body}>
        <Text style={styles.title}>{course.title}</Text>
        <Text style={styles.muted}>
          {course.coach?.name ?? 'Bobby Singh'} · {t.learn.partMeta(all.length, clock(totalSec))}
        </Text>
        {resume ? (
          <View style={styles.next}>
            <Icon name="play-circle" size={30} color={brand.accent} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.label}>{t.home.upNext}</Text>
              <Text style={styles.nextTitle} numberOfLines={1}>
                {resume.title}
              </Text>
            </View>
          </View>
        ) : null}
      </View>
      <View style={styles.foot}>
        <View style={styles.pctRow}>
          <View>
            <Text style={styles.pct}>{pct}%</Text>
            <Text style={styles.muted}>{done === 0 ? t.learn.startCourse : t.learn.pctDone(pct)}</Text>
          </View>
          <Text style={styles.muted}>
            {done}/{all.length}
          </Text>
        </View>
        <Bar pct={pct} tone={pct >= 100 ? 'good' : undefined} />
        <View style={styles.btn}>
          <BtnFill />
          <Icon name="play" size={19} color="#fff" />
          <Text style={styles.btnText}>{cta}</Text>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  none: { fontFamily: font.regular, fontSize: 16, color: brand.muted, textAlign: 'center', padding: 28, borderWidth: 1, borderStyle: 'dashed', borderColor: brand.lineStrong, borderRadius: 12 },
  card: { ...cardSurface, overflow: 'hidden' },
  photo: { margin: 8, marginBottom: 0, aspectRatio: 16 / 9, borderRadius: 16, overflow: 'hidden', backgroundColor: brand.track },
  kind: { position: 'absolute', left: 10, top: 10, backgroundColor: 'rgba(255,255,255,0.9)', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5 },
  kindText: { fontFamily: font.bold, fontSize: 13, color: brand.ink },
  body: { padding: 16, gap: 6 },
  title: { fontFamily: font.heavy, fontSize: 21, lineHeight: 27, color: brand.ink },
  muted: { fontFamily: font.medium, fontSize: 15, color: brand.muted },
  next: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 8, padding: 12, borderRadius: 14, backgroundColor: softFill },
  label: { fontFamily: font.bold, fontSize: 13, color: brand.accent },
  nextTitle: { fontFamily: font.bold, fontSize: 16, color: brand.ink },
  foot: { gap: 12, padding: 16, borderTopWidth: 1, borderTopColor: brand.line },
  pctRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
  pct: { fontFamily: font.heavy, fontSize: 30, color: brand.ink, letterSpacing: -0.5 },
  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, minHeight: 56, borderRadius: 16, backgroundColor: brand.accent, ...glassBtn },
  btnText: { fontFamily: font.heavy, fontSize: 17.5, color: '#fff' },
});
