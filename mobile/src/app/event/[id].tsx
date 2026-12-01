import { Image } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';

import { untilLabel } from '@/components/events-strip';
import { Icon } from '@/components/icon';
import { Async, Button, Card, Screen } from '@/components/ui';
import { brand, font } from '@/lib/brand';
import type { AppEvent } from '@/lib/community';
import { notify } from '@/lib/notify';
import { useApi, useWrite } from '@/lib/use-api';

const IST = 'Asia/Kolkata';

/** One event: poster, date and time, place with directions, Call / WhatsApp, and I'm interested. */
export default function EventScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const ev = useApi<AppEvent>(`/events/${id}`);
  const write = useWrite();
  const [busy, setBusy] = useState(false);
  const e = ev.data;

  const toggle = async () => {
    if (!e) return;
    setBusy(true);
    try {
      const r = await write<{ interested: boolean; interestedCount: number }>(`/events/${e.id}/interest`, e.interested ? 'DELETE' : 'POST');
      ev.setData({ ...e, ...r });
      if (r.interested) notify('Great!', 'We will remind you before the event.');
    } catch {
      notify('Could not save', 'Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const digits = (p: string) => p.replace(/\D/g, '');
  const d = e ? new Date(e.startsAt) : null;
  const time = (iso: string) => new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: IST });

  return (
    <Screen title={e?.title ?? 'Event'} subtitle={e ? untilLabel(e.startsAt) : undefined} back onRefresh={ev.reload}>
      <Async loading={ev.loading} error={ev.error} onRetry={ev.reload}>
        {e && d ? (
          <>
            {e.posterUrl ? <Image source={{ uri: e.posterUrl }} contentFit="contain" style={styles.poster} accessibilityLabel="Event poster" /> : null}
            <View style={styles.speaker}>
              {e.speakerPhotoUrl ? (
                <Image source={{ uri: e.speakerPhotoUrl }} contentFit="cover" contentPosition="top" style={styles.speakerPhoto} accessibilityLabel={e.speakerName} />
              ) : (
                <View style={styles.speakerInitials}>
                  <Text style={styles.speakerInitialsText}>
                    {e.speakerName
                      .split(' ')
                      .map((p) => p[0])
                      .slice(0, 2)
                      .join('')}
                  </Text>
                </View>
              )}
              <View style={{ flex: 1 }}>
                <Text style={styles.speakerKicker}>LED BY</Text>
                <Text style={styles.speakerName}>{e.speakerName}</Text>
                {e.speakerTitle ? <Text style={styles.speakerTitle}>{e.speakerTitle}</Text> : null}
              </View>
            </View>
            <Card style={{ gap: 12 }}>
              <Line icon="calendar-outline" title={d.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: IST })} detail={`${time(e.startsAt)}${e.endsAt ? ` to ${time(e.endsAt)}` : ''} (IST)`} />
              <Line icon={e.isOnline ? 'videocam-outline' : 'home-outline'} title={e.isOnline ? 'Online event' : (e.venue ?? 'Venue to be announced')} detail={e.isOnline ? 'The joining link comes before the event.' : [e.address, e.city].filter(Boolean).join(', ')} />
              <Line icon="people-outline" title={`${e.interestedCount} interested`} detail="Members who said they are coming" />
            </Card>

            <Button label={e.interested ? "✓ I'm interested" : "I'm interested"} variant={e.interested ? 'quiet' : 'primary'} busy={busy} onPress={toggle} />
            {e.mapUrl && !e.isOnline ? <Button variant="quiet" icon="open-outline" label="Get directions" onPress={() => void Linking.openURL(e.mapUrl!)} /> : null}
            {e.registerUrl ? <Button variant="quiet" icon="open-outline" label="Register" onPress={() => void Linking.openURL(e.registerUrl!)} /> : null}

            {e.description ? (
              <Card>
                <Text style={styles.desc}>{e.description}</Text>
              </Card>
            ) : null}

            {e.phones.length ? (
              <Card style={{ gap: 10 }}>
                <Text style={styles.contact}>Contact us</Text>
                {e.phones.map((p) => (
                  <View key={p} style={styles.phoneRow}>
                    <Text style={styles.phone}>{p}</Text>
                    <Button small variant="quiet" icon="call-outline" label="Call" onPress={() => void Linking.openURL(`tel:+${digits(p)}`)} />
                    <Button small variant="quiet" icon="logo-whatsapp" label="WhatsApp" onPress={() => void Linking.openURL(`https://wa.me/${digits(p)}?text=${encodeURIComponent(`Hi, I want to know about ${e.title}.`)}`)} />
                  </View>
                ))}
              </Card>
            ) : null}
          </>
        ) : null}
      </Async>
    </Screen>
  );
}

function Line({ icon, title, detail }: { icon: Parameters<typeof Icon>[0]['name']; title: string; detail?: string }) {
  return (
    <View style={styles.line}>
      <View style={styles.lineIcon}>
        <Icon name={icon} size={20} color={brand.ink} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.lineTitle}>{title}</Text>
        {detail ? <Text style={styles.lineDetail}>{detail}</Text> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  poster: { width: '100%', aspectRatio: 4 / 5, borderRadius: 16, backgroundColor: brand.ink },
  speaker: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: brand.ink, borderRadius: 18, padding: 14 },
  speakerPhoto: { width: 64, height: 64, borderRadius: 32, backgroundColor: brand.accentDark },
  speakerInitials: { width: 64, height: 64, borderRadius: 32, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center' },
  speakerInitialsText: { fontFamily: font.heavy, fontSize: 22, color: '#fff' },
  speakerKicker: { fontFamily: font.heavy, fontSize: 11, letterSpacing: 1.2, color: 'rgba(255,255,255,0.6)' },
  speakerName: { fontFamily: font.heavy, fontSize: 18, color: '#fff' },
  speakerTitle: { fontFamily: font.medium, fontSize: 13.5, color: 'rgba(255,255,255,0.75)' },
  line: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  lineIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: brand.track, alignItems: 'center', justifyContent: 'center' },
  lineTitle: { fontFamily: font.bold, fontSize: 16, color: brand.ink },
  lineDetail: { fontFamily: font.medium, fontSize: 14, color: brand.muted },
  desc: { fontFamily: font.medium, fontSize: 15.5, lineHeight: 23, color: brand.ink },
  contact: { fontFamily: font.heavy, fontSize: 16, color: brand.ink },
  phoneRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  phone: { flex: 1, minWidth: 140, fontFamily: font.bold, fontSize: 16, color: brand.ink },
});
