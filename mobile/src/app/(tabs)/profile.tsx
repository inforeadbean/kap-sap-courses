import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon, type IconName } from '@/components/icon';
import { Avatar, Heading, TabPage } from '@/components/kap';
import { SocialButtons } from '@/components/social-buttons';
import { Button, Pill } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { brand, font } from '@/lib/brand';
import { FEATURES } from '@/lib/features';
import { rupees } from '@/lib/format';
import { confirm, openHelp } from '@/lib/notify';
import type { Enrollment, PaymentSummary } from '@/lib/types';
import { useApi } from '@/lib/use-api';

/** Shortcuts to everything about learning, shown as black-to-red tiles. */
/** Entries with a `show` of false are switched off in lib/features.ts. */
const ALL_TILES: { icon: IconName; label: string; href: Parameters<typeof router.push>[0]; show: boolean }[] = [
  { icon: 'videocam-outline', label: 'My classes', href: '/classes', show: FEATURES.live },
  { icon: 'play-circle-outline', label: 'Course videos', href: '/learn', show: FEATURES.live /* with live off, My learning is a bottom tab */ },
  { icon: 'document-text-outline', label: 'Homework', href: '/homework', show: FEATURES.homework },
  { icon: 'calendar-outline', label: 'Attendance', href: '/attendance', show: FEATURES.attendance },
  { icon: 'ribbon-outline', label: 'Certificate', href: '/certificates', show: true },
  { icon: 'chatbubbles-outline', label: 'Ask a question', href: '/doubts', show: true },
];
const TILES = ALL_TILES.filter((t) => t.show);

/** My Profile: my card (name, number, batch), the learning shortcuts, then fees, notices, settings and help. */
export default function Profile() {
  const { session, signOut } = useAuth();
  const me = session?.user;
  const enrollments = useApi<Enrollment[]>('/my/enrollments');
  const payments = useApi<PaymentSummary>(FEATURES.fees ? '/my/payments' : null);
  const e = enrollments.data?.[0];
  const dueNow = (payments.data?.installments ?? []).filter((i) => i.status === 'due' || i.status === 'overdue').reduce((s, i) => s + i.amount, 0);

  const reload = async () => {
    await Promise.all([enrollments.reload(), payments.reload()]);
  };
  const logout = async () => {
    if (await confirm('Sign out', 'Do you want to sign out?', 'Sign out')) await signOut();
  };

  const menu: { icon: IconName; label: string; detail?: string; onPress: () => void; right?: React.ReactNode }[] = [
    ...(FEATURES.fees ? [{ icon: 'wallet-outline' as IconName, label: 'Fees', detail: 'Payments and GST bills', onPress: () => router.push('/fees'), right: dueNow > 0 ? <Pill label={`${rupees(dueNow)} due`} tone="warn" /> : undefined }] : []),
    { icon: 'notifications-outline', label: 'Notices', detail: 'News from your coaches', onPress: () => router.push('/notices') },
    ...(FEATURES.live || FEATURES.fees ? [{ icon: 'settings-outline' as IconName, label: 'Settings', detail: 'Reminders and GST details', onPress: () => router.push('/settings') }] : []),
    { icon: 'call-outline', label: 'Help', detail: 'Talk to our team', onPress: openHelp },
  ];

  return (
    <TabPage onRefresh={reload}>
      <View style={styles.card}>
        <LinearGradient colors={brand.band} locations={[0, 0.6, 1]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
        <Avatar person={{ name: me?.name ?? '?', avatarUrl: me?.avatar }} size={68} />
        <View style={{ flex: 1 }}>
          <Text style={styles.name}>{me?.name}</Text>
          <Text style={styles.line} numberOfLines={1}>
            {me?.phone ?? me?.email ?? ''}
          </Text>
          {e ? <Text style={styles.batch}>{`${e.batch.name} · Week ${e.currentWeek} of ${e.program.durationWeeks}`}</Text> : null}
        </View>
      </View>

      <Heading>My learning</Heading>
      <View style={styles.tiles}>
        {TILES.map((t) => (
          <Pressable key={t.label} accessibilityRole="button" onPress={() => router.push(t.href)} style={({ pressed }) => [styles.tile, pressed && { opacity: 0.85 }]}>
            <LinearGradient colors={brand.band} locations={[0, 0.55, 1]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
            <View style={styles.tileIcon}>
              <Icon name={t.icon} size={20} color="#fff" />
            </View>
            <Text style={styles.tileText} numberOfLines={2}>
              {t.label}
            </Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.menu}>
        {menu.map((m, i) => (
          <Pressable key={m.label} accessibilityRole="button" onPress={m.onPress} style={({ pressed }) => [styles.row, i > 0 && styles.divider, pressed && { opacity: 0.7 }]}>
            <View style={styles.rowIcon}>
              <Icon name={m.icon} size={19} color={brand.ink} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>{m.label}</Text>
              {m.detail ? <Text style={styles.rowDetail}>{m.detail}</Text> : null}
            </View>
            {m.right ?? <Icon name="chevron-forward" size={18} color={brand.muted} />}
          </Pressable>
        ))}
      </View>

      <Heading>Follow us</Heading>
      <SocialButtons />
      <Button label="Sign out" variant="quiet" icon="log-out-outline" onPress={logout} style={{ marginTop: 6 }} />
      <Text style={styles.version}>Kitchen Auto Pilot · with Bobby Singh</Text>
    </TabPage>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 22, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 14, overflow: 'hidden' },
  name: { fontFamily: font.heavy, fontSize: 21, color: '#fff' },
  line: { fontFamily: font.medium, fontSize: 14, color: 'rgba(255,255,255,0.8)' },
  batch: { fontFamily: font.bold, fontSize: 12.5, color: 'rgba(255,255,255,0.7)', marginTop: 2 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { flexBasis: '47%', flexGrow: 1, minHeight: 64, borderRadius: 14, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, overflow: 'hidden' },
  tileIcon: { width: 36, height: 36, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center' },
  tileText: { flex: 1, fontFamily: font.bold, fontSize: 14.5, color: '#fff' },
  menu: { backgroundColor: brand.surface, borderRadius: 18, borderWidth: 1, borderColor: brand.line, paddingHorizontal: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingVertical: 10 },
  divider: { borderTopWidth: 1, borderTopColor: brand.line },
  rowIcon: { width: 38, height: 38, borderRadius: 11, backgroundColor: brand.track, alignItems: 'center', justifyContent: 'center' },
  rowTitle: { fontFamily: font.bold, fontSize: 16, color: brand.ink },
  rowDetail: { fontFamily: font.medium, fontSize: 13, color: brand.muted },
  version: { fontFamily: font.medium, textAlign: 'center', color: brand.placeholder, fontSize: 13 },
});
