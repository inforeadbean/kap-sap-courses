import { router } from 'expo-router';
import { useState } from 'react';
import { Image } from 'expo-image';
import { Linking, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { Icon } from '@/components/icon';
import { Heading, Pills, TabPage } from '@/components/kap';
import { Async, Button, Chips, Empty, Pill, text } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { brand, font, cardSurface, glass, isGlass } from '@/lib/brand';
import { GradFill } from '@/components/glass';
import { LiquidTabs } from '@/components/liquid-tabs';
import { canJoinNow, minutes } from '@/lib/format';
import { joinClass } from '@/lib/notify';
import type { ClassSession } from '@/lib/types';
import { classPhoto } from '@/lib/thumbs';
import { useApi } from '@/lib/use-api';

const IST = 'Asia/Kolkata';
const TYPE_LABEL = { live: 'Live class', webinar: 'Webinar', mentorship: 'Mentorship' } as const;
type Filter = 'all' | ClassSession['type'];

const ymd = (iso: string) => new Date(iso).toLocaleDateString('en-CA', { timeZone: IST });
const clock = (iso: string) => new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: IST }).toUpperCase();
const length = (s: ClassSession) => minutes((new Date(s.endsAt).getTime() - new Date(s.startsAt).getTime()) / 1000);

/** Live classes (the raised centre tab): the red-black top bar with Coming up / Past pills, a type filter, then a heading per day and one card per class (photo left, details right). */
export default function Classes() {
  const { session } = useAuth();
  const { data, error, loading, reload } = useApi<ClassSession[]>('/my/schedule');
  const [joining, setJoining] = useState<number | null>(null);
  const [tab, setTab] = useState<'up' | 'past'>('up');
  const [filter, setFilter] = useState<Filter>('all');
  const width = useWindowDimensions().width;
  // Fixed photo width: about a third of the card, 96 px on small phones, never more than 140
  const photoW = Math.round(Math.min(140, Math.max(96, (Math.min(width, 640) - 32) * 0.32)));

  const all = (data ?? []).filter((s) => filter === 'all' || s.type === filter);
  const list =
    tab === 'up'
      ? all.filter((s) => s.status === 'live' || s.status === 'scheduled')
      : all.filter((s) => s.status === 'completed' || s.status === 'cancelled').reverse().slice(0, 30);
  const firstUp = list[0]?.id;

  // Group by day, keeping order.
  const days: { key: string; items: ClassSession[] }[] = [];
  for (const s of list) {
    const key = ymd(s.startsAt);
    const last = days[days.length - 1];
    if (last?.key === key) last.items.push(s);
    else days.push({ key, items: [s] });
  }
  const today = new Date().toLocaleDateString('en-CA', { timeZone: IST });

  return (
    <TabPage
      onRefresh={reload}
      pills={
        isGlass ? (
          // Glass: the same liquid-glass switch as the Courses and lesson tabs
          <View style={{ paddingHorizontal: 12, paddingTop: 4 }}>
            <LiquidTabs
              value={tab}
              onChange={setTab}
              equal
              options={[
                { value: 'up', label: 'Coming up' },
                { value: 'past', label: 'Past classes' },
              ]}
            />
          </View>
        ) : (
          <Pills
            value={tab}
            onChange={setTab}
            options={[
              { value: 'up', label: 'Coming up', icon: 'radio-outline' },
              { value: 'past', label: 'Past classes' },
            ]}
          />
        )
      }
    >
      <Heading>Live classes</Heading>
      <Text style={styles.lead}>All times are Indian time (IST). Join opens 10 minutes before each class.</Text>
      <Chips
        value={filter}
        onChange={setFilter}
        options={[
          { value: 'all', label: 'All' },
          { value: 'live', label: 'Live class' },
          { value: 'mentorship', label: 'Mentorship' },
          { value: 'webinar', label: 'Webinar' },
        ]}
      />
      <Async loading={loading} error={error} onRetry={reload}>
        {days.length === 0 ? (
          <Empty icon="calendar-outline" title={tab === 'up' ? 'No classes coming up' : 'No past classes yet'} detail={tab === 'up' ? 'New classes will show here.' : 'Classes you had will show here.'} />
        ) : null}
        {days.map((d) => {
          const first = d.items[0].startsAt;
          const isToday = d.key === today;
          const dayLabel = new Date(first).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short', timeZone: IST });
          return (
            <View key={d.key} style={{ gap: 10 }}>
              <View style={styles.dayHead}>
                {isToday ? <Text style={styles.todayTag}>TODAY</Text> : null}
                <Text style={[styles.dayText, isToday && { color: brand.accent }]}>{dayLabel}</Text>
              </View>
              {d.items.map((s) => {
                const open = canJoinNow(s.startsAt, s.endsAt);
                // The live or next class gets the dark card with Join.
                const featured = tab === 'up' && (s.status === 'live' || s.id === firstUp);
                return (
                  <View key={s.id} style={[styles.classCard, featured && styles.classCardDark]}>
                    {/* Glass: the class on now / next is the red gradient card, like the Home banner */}
                    {featured && isGlass ? <GradFill deep /> : null}
                    <View style={[styles.photo, { width: photoW }]}>
                      <Image source={classPhoto(s)} contentFit="cover" contentPosition="top" style={StyleSheet.absoluteFill} />
                      <View style={styles.photoShade} />
                      <View style={styles.timeBadge}>
                        <Icon name="time-outline" size={12} color="#fff" />
                        <Text style={styles.timeBadgeText}>{clock(s.startsAt)}</Text>
                      </View>
                      {tab === 'past' && s.recordingAvailable ? (
                        <View style={styles.playBadge}>
                          <Icon name="play" size={16} color="#fff" />
                        </View>
                      ) : null}
                    </View>
                    <View style={styles.classBody}>
                      <View style={styles.kind}>
                        {tab === 'up' ? (
                          <Pill label={s.status === 'live' ? 'Live now' : TYPE_LABEL[s.type]} tone={featured ? 'live' : 'neutral'} />
                        ) : (
                          <Pill
                            label={s.status === 'cancelled' ? 'Cancelled' : s.attended ? '✓ Attended' : '✗ Missed'}
                            tone={s.status === 'cancelled' ? 'neutral' : s.attended ? 'good' : 'bad'}
                          />
                        )}
                      </View>
                      <Text style={[styles.classTitle, featured && { color: '#fff' }]} numberOfLines={3}>
                        {s.title}
                      </Text>
                      <Text style={[text.small, featured && text.onDarkMuted]} numberOfLines={1}>
                        {s.coach?.name ?? 'Your coach'} · {length(s)}
                      </Text>
                      {featured ? (
                        open ? (
                          <Button
                            small
                            label="Join class"
                            icon="videocam"
                            busy={joining === s.id}
                            // On the red glass card the Join button is white, so it stands out
                            variant={isGlass ? 'quiet' : 'primary'}
                            style={isGlass ? { marginTop: 6, backgroundColor: '#fff', borderColor: '#fff' } : { marginTop: 6 }}
                            onPress={async () => {
                              setJoining(s.id);
                              await joinClass(s, session?.token);
                              setJoining(null);
                            }}
                          />
                        ) : (
                          <Text style={[styles.note, text.onDarkMuted]}>Join opens 10 minutes before the class.</Text>
                        )
                      ) : null}
                      {tab === 'past' && s.recordingAvailable ? (
                        <Text style={styles.link} onPress={() => (s.recordingUrl ? void Linking.openURL(s.recordingUrl) : router.push('/learn'))}>
                          ▶ Watch the recording
                        </Text>
                      ) : null}
                    </View>
                  </View>
                );
              })}
            </View>
          );
        })}
      </Async>
    </TabPage>
  );
}

const styles = StyleSheet.create({
  lead: { fontFamily: font.medium, fontSize: 13.5, lineHeight: 19, color: brand.muted, marginTop: -6 },
  dayHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  todayTag: { fontFamily: font.heavy, fontSize: 11, letterSpacing: 1, color: '#fff', backgroundColor: brand.accent, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2, overflow: 'hidden' },
  dayText: { fontFamily: font.heavy, fontSize: 16, color: brand.ink },
  classCard: { ...cardSurface, flexDirection: 'row', minHeight: 124, overflow: 'hidden' },
  classCardDark: isGlass ? { backgroundColor: brand.accent, borderColor: 'rgba(255,255,255,0.4)', boxShadow: glass.glow } : { backgroundColor: brand.ink, borderColor: brand.ink },
  photo: { alignSelf: 'stretch', backgroundColor: brand.ink },
  photoShade: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(0,0,0,0.12)' },
  timeBadge: { position: 'absolute', left: 6, bottom: 6, flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: 'rgba(0,0,0,0.7)', borderRadius: 999, paddingHorizontal: 7, paddingVertical: 3 },
  timeBadgeText: { fontFamily: font.bold, fontSize: 11, color: '#fff' },
  playBadge: { position: 'absolute', top: '50%', left: '50%', width: 34, height: 34, marginLeft: -17, marginTop: -17, borderRadius: 17, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center', paddingLeft: 2 },
  classBody: { flex: 1, minWidth: 0, padding: 12, gap: 4, justifyContent: 'center' },
  classTitle: { fontFamily: font.heavy, fontSize: 16, lineHeight: 21, color: brand.ink },
  kind: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 2 },
  note: { fontFamily: font.medium, fontSize: 13, marginTop: 4 },
  link: { fontFamily: font.bold, fontSize: 14.5, color: brand.accent, marginTop: 4 },
});
