import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon, type IconName } from '@/components/icon';
import { TabPage } from '@/components/kap';
import { SocialButtons } from '@/components/social-buttons';
import { Bar, Button, PageTitle, Pill, Segmented } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { GradFill } from '@/components/glass';
import { brand, font, iconTone, cardSurface, glass, isGlass, softFill } from '@/lib/brand';
import { summarize, useMyCourses } from '@/lib/courses';
import { FEATURES } from '@/lib/features';
import { rupees } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { confirm, openHelp } from '@/lib/notify';
import type { PaymentSummary } from '@/lib/types';
import { useApi } from '@/lib/use-api';

/**
 * My profile, the same as the website: who you are with your progress at a glance, shortcuts (Certificate, Ask a
 * question, plus the switched-on extras), my details, language, the certificate steps, notices / help, and the
 * account with Log out. Text size follows the phone's own setting, so there is no picker here.
 */
export default function Profile() {
  const { t, lang, setLang } = useT();
  const T = t.profile;
  const { session, signOut } = useAuth();
  const me = session?.user;
  const data = useMyCourses();
  const payments = useApi<PaymentSummary>(FEATURES.fees ? '/my/payments' : null);
  const e = data.enrollment;

  // Progress counts the cohort program when there is one (the certificate is for it), else every course.
  const program = data.courses.find((c) => c.kind === 'program');
  const counted = (program ? [program] : data.courses).map(summarize);
  const lessonsTotal = counted.reduce((a, m) => a + m.all.length, 0);
  const lessonsDone = counted.reduce((a, m) => a + m.done, 0);
  const pct = lessonsTotal ? Math.round((lessonsDone / lessonsTotal) * 100) : 0;

  // Steps for switched-off features (lib/features.ts) are left out, like on the website.
  const steps: { done: boolean; label: string; hint?: string }[] = [
    ...(FEATURES.attendance && e ? [{ done: e.attendancePct >= 75, label: T.certAttendance(e.attendancePct) }] : []),
    { done: lessonsTotal > 0 && lessonsDone >= lessonsTotal, label: T.certLessons(lessonsDone, lessonsTotal) },
    ...(FEATURES.homework ? [{ done: false, label: T.certFinal, hint: T.certFinalWhen }] : []),
  ];
  const doneSteps = steps.filter((s) => s.done).length;
  const dueNow = (payments.data?.installments ?? []).filter((i) => i.status === 'due' || i.status === 'overdue').reduce((s, i) => s + i.amount, 0);
  const batchName = e ? e.batch.name : t.learn.shortCourse;

  const reload = async () => {
    await Promise.all([data.reload(), payments.reload()]);
  };
  const logout = async () => {
    if (await confirm(t.shell.logout, '', t.shell.logout)) await signOut();
  };

  const tiles: { icon: IconName; label: string; href: Parameters<typeof router.push>[0] }[] = [
    { icon: 'ribbon-outline', label: t.nav.certificate, href: '/certificates' },
    { icon: 'chatbubbles-outline', label: t.nav.doubts, href: '/doubts' },
    ...(FEATURES.live ? [{ icon: 'videocam-outline' as IconName, label: t.nav.schedule, href: '/classes' as const }] : []),
    ...(FEATURES.homework ? [{ icon: 'document-text-outline' as IconName, label: t.nav.assignments, href: '/homework' as const }] : []),
    ...(FEATURES.attendance ? [{ icon: 'calendar-outline' as IconName, label: t.nav.attendance, href: '/attendance' as const }] : []),
  ];

  const menu: { icon: IconName; label: string; detail?: string; onPress: () => void; right?: React.ReactNode }[] = [
    ...(FEATURES.fees ? [{ icon: 'wallet-outline' as IconName, label: t.nav.payments, detail: T.feesSub, onPress: () => router.push('/fees'), right: dueNow > 0 ? <Pill label={`${rupees(dueNow)}`} tone="warn" /> : undefined }] : []),
    { icon: 'notifications-outline', label: t.home.announcements, detail: T.noticesSub, onPress: () => router.push('/notices') },
    ...(FEATURES.live || FEATURES.fees ? [{ icon: 'settings-outline' as IconName, label: T.settings, detail: T.settingsSub, onPress: () => router.push('/settings') }] : []),
    { icon: 'call-outline', label: t.shell.helpBtn, detail: t.shell.helpBody, onPress: openHelp },
  ];

  const details: { icon: IconName; label: string; value: string }[] = [
    { icon: 'person-outline', label: T.name, value: me?.name ?? '—' },
    { icon: 'call-outline', label: T.phone, value: me?.phone ?? '—' },
    { icon: 'mail-outline', label: T.email, value: me?.email ?? '—' },
    { icon: 'location-outline', label: `${T.city}, ${T.state}`, value: [me?.city, me?.state].filter(Boolean).join(', ') || '—' },
    { icon: 'people-outline', label: T.batch, value: batchName },
  ];

  return (
    <TabPage onRefresh={reload}>
      <PageTitle title={T.title} sub={T.sub} />

      {/* Who you are, and your progress at a glance */}
      {/* Glass: a red-to-coral card with white words and see-through stat tiles */}
      <View style={[styles.card, isGlass && styles.heroCard]}>
        {isGlass ? <GradFill deep /> : null}
        {isGlass ? <View style={styles.heroBubble} /> : null}
        <View style={styles.who}>
          <View style={[styles.initials, isGlass && styles.heroInitials, { overflow: 'hidden' }]}>
            {me?.avatar ? <Image source={{ uri: me.avatar }} style={{ width: '100%', height: '100%' }} contentFit="cover" /> : <Text style={styles.initialsText}>{initials(me?.name ?? '?')}</Text>}
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={[styles.name, isGlass && { color: '#fff' }]} numberOfLines={1}>
              {me?.name}
            </Text>
            <Text style={[styles.muted, isGlass && { color: 'rgba(255,255,255,0.85)' }]} numberOfLines={1}>
              {batchName}
            </Text>
            <View style={[styles.active, isGlass && styles.heroActive]}>
              <View style={[styles.dot, isGlass && { backgroundColor: '#6ee7b7' }]} />
              <Text style={[styles.activeText, isGlass && { color: '#fff' }]}>{T.active}</Text>
            </View>
          </View>
        </View>
        <View style={[styles.stats, isGlass && styles.heroStats]}>
          {[
            { value: `${pct}%`, label: t.home.progress },
            { value: `${lessonsDone}/${lessonsTotal}`, label: t.home.lessons },
            { value: `${doneSteps}/${steps.length}`, label: T.certSteps },
          ].map((s, i) => (
            <View key={s.label} style={[styles.stat, i > 0 && !isGlass && styles.statLine, isGlass && styles.heroStat]}>
              <Text style={[styles.statValue, isGlass && { color: '#fff' }]}>{s.value}</Text>
              <Text style={[styles.statLabel, isGlass && { color: 'rgba(255,255,255,0.85)' }]} numberOfLines={2}>
                {s.label}
              </Text>
            </View>
          ))}
        </View>
      </View>

      {/* Shortcuts */}
      <View style={styles.tiles}>
        {tiles.map((tile) => (
          <Pressable key={tile.label} accessibilityRole="button" onPress={() => router.push(tile.href)} style={({ pressed }) => [styles.tile, pressed && { opacity: 0.85 }]}>
            <View style={isGlass ? styles.tileIcon : undefined}>
              <Icon name={tile.icon} size={20} color={iconTone} />
            </View>
            <Text style={styles.tileText} numberOfLines={2}>
              {tile.label}
            </Text>
            <Icon name="chevron-forward" size={16} color={brand.placeholder} />
          </Pressable>
        ))}
      </View>

      {/* My details */}
      <View style={styles.card}>
        <Text style={styles.section}>{T.details}</Text>
        {details.map((d) => (
          <View key={d.label} style={styles.detail}>
            <Icon name={d.icon} size={18} color={iconTone} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.label}>{d.label}</Text>
              <Text style={styles.value} numberOfLines={1}>
                {d.value}
              </Text>
            </View>
          </View>
        ))}
        <View style={styles.hint}>
          <Icon name="information-circle-outline" size={16} color={brand.muted} />
          <Text style={[styles.small, { flex: 1 }]}>{T.changeHint}</Text>
        </View>
        <Button variant="quiet" icon="create-outline" label={T.editDetails} onPress={() => router.push('/complete-profile?edit=1')} style={{ marginTop: 12 }} />
      </View>

      {/* Language */}
      <View style={styles.card}>
        <View style={styles.langHead}>
          <Icon name="language-outline" size={18} color={iconTone} />
          <Text style={styles.value}>{T.language}</Text>
        </View>
        <Segmented
          value={lang}
          onChange={setLang}
          options={[
            { value: 'en', label: 'English' },
            { value: 'hi', label: 'हिंदी' },
          ]}
        />
      </View>

      {/* Certificate steps */}
      <View style={styles.card}>
        <View style={styles.sectionRow}>
          <Text style={styles.section}>{T.certificate}</Text>
          <Text style={styles.small}>{T.certCount(doneSteps, steps.length)}</Text>
        </View>
        <Text style={styles.muted}>{T.certSub}</Text>
        <Bar pct={(doneSteps / Math.max(1, steps.length)) * 100} tone="good" />
        <View style={styles.steps}>
          {steps.map((s, i) => (
            <View key={i} style={[styles.step, i > 0 && styles.stepLine]}>
              <View style={[styles.stepDot, s.done && styles.stepDone]}>{s.done ? <Icon name="checkmark" size={13} color="#fff" /> : <Text style={styles.stepN}>{i + 1}</Text>}</View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.stepText, s.done && styles.stepTextDone]}>{s.label}</Text>
                {s.hint ? <Text style={styles.small}>{s.hint}</Text> : null}
              </View>
            </View>
          ))}
        </View>
        <Pressable accessibilityRole="button" onPress={() => router.push('/certificates')} style={({ pressed }) => [styles.secondary, pressed && { backgroundColor: softFill }]}>
          <Icon name="ribbon-outline" size={18} color={iconTone} />
          <Text style={styles.secondaryText}>{T.seeCert}</Text>
          <Icon name="arrow-forward" size={16} color={brand.ink} />
        </Pressable>
      </View>

      {/* Notices, settings, help */}
      <View style={[styles.card, { paddingVertical: 4 }]}>
        {menu.map((m, i) => (
          <Pressable key={m.label} accessibilityRole="button" onPress={m.onPress} style={({ pressed }) => [styles.row, i > 0 && styles.stepLine, pressed && { opacity: 0.7 }]}>
            <Icon name={m.icon} size={20} color={iconTone} />
            <View style={{ flex: 1 }}>
              <Text style={styles.value}>{m.label}</Text>
              {m.detail ? <Text style={styles.small}>{m.detail}</Text> : null}
            </View>
            {m.right ?? <Icon name="chevron-forward" size={18} color={brand.placeholder} />}
          </Pressable>
        ))}
      </View>

      <Text style={styles.section}>{T.followUs}</Text>
      <SocialButtons />

      {/* Account */}
      <View style={styles.card}>
        <Text style={styles.section}>{T.account}</Text>
        <View>
          <Text style={styles.label}>{T.signedInAs}</Text>
          <Text style={styles.value} numberOfLines={1}>
            {me?.email ?? me?.phone}
          </Text>
        </View>
        <Pressable accessibilityRole="button" onPress={logout} style={({ pressed }) => [styles.secondary, pressed && { backgroundColor: softFill }]}>
          <Icon name="log-out-outline" size={18} color={brand.accentDark} />
          <Text style={[styles.secondaryText, { color: brand.accentDark }]}>{t.shell.logout}</Text>
        </Pressable>
      </View>
      <Text style={styles.version}>
        {t.nav.appName} · {t.nav.appBy}
      </Text>
    </TabPage>
  );
}

function initials(name: string) {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase())
      .join('') || '?'
  );
}

const styles = StyleSheet.create({
  card: { ...cardSurface, padding: 16, gap: 12 },
  who: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  initials: { width: 60, height: 60, borderRadius: 30, backgroundColor: '#18181b', alignItems: 'center', justifyContent: 'center' },
  initialsText: { fontFamily: font.bold, fontSize: 20, color: '#fff' },
  name: { fontFamily: font.bold, fontSize: 20, color: brand.ink, letterSpacing: -0.2 },
  muted: { fontFamily: font.regular, fontSize: 15, lineHeight: 21, color: brand.muted },
  small: { fontFamily: font.regular, fontSize: 13.5, lineHeight: 19, color: brand.muted },
  active: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#10b981' },
  activeText: { fontFamily: font.medium, fontSize: 13.5, color: brand.ok },
  stats: { flexDirection: 'row', borderWidth: 1, borderColor: brand.line, borderRadius: 8 },
  stat: { flex: 1, paddingVertical: 12, paddingHorizontal: 6, alignItems: 'center' },
  statLine: { borderLeftWidth: 1, borderLeftColor: brand.line },
  statValue: { fontFamily: font.bold, fontSize: 19, color: brand.ink, fontVariant: ['tabular-nums'] },
  heroCard: { borderColor: 'rgba(255,255,255,0.35)', boxShadow: glass.glow, overflow: 'hidden', padding: 18 },
  heroBubble: { position: 'absolute', width: 160, height: 160, borderRadius: 80, right: -50, top: -70, backgroundColor: 'rgba(255,255,255,0.12)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)' },
  heroInitials: { backgroundColor: 'rgba(255,255,255,0.22)', borderWidth: 2, borderColor: 'rgba(255,255,255,0.7)', width: 64, height: 64, borderRadius: 32 },
  heroActive: { alignSelf: 'flex-start', backgroundColor: 'rgba(255,255,255,0.18)', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 },
  heroStats: { borderWidth: 0, gap: 8 },
  heroStat: { borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.16)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.3)' },
  tileIcon: { width: 38, height: 38, borderRadius: 12, backgroundColor: brand.tint, alignItems: 'center', justifyContent: 'center' },
  statLabel: { fontFamily: font.regular, fontSize: 12, lineHeight: 15, color: brand.muted, textAlign: 'center', marginTop: 2 },

  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { ...cardSurface, flexBasis: '47%', flexGrow: 1, minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14 },
  tileText: { flex: 1, fontFamily: font.medium, fontSize: 15, color: brand.ink },

  section: { fontFamily: font.bold, fontSize: 17, color: brand.ink },
  sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  detail: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: isGlass ? 14 : 8, borderWidth: 1, borderColor: isGlass ? glass.edge : brand.line, backgroundColor: isGlass ? 'rgba(255,255,255,0.6)' : undefined },
  label: { fontFamily: font.medium, fontSize: 12.5, color: brand.muted },
  value: { fontFamily: font.medium, fontSize: 15.5, color: brand.ink },
  hint: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  langHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },

  steps: { borderWidth: 1, borderColor: isGlass ? glass.edge : brand.line, borderRadius: isGlass ? 14 : 8, backgroundColor: isGlass ? 'rgba(255,255,255,0.6)' : undefined },
  step: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, padding: 12 },
  stepLine: { borderTopWidth: 1, borderTopColor: brand.line },
  stepDot: { width: 24, height: 24, borderRadius: 12, borderWidth: 1, borderColor: brand.lineStrong, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  stepDone: { backgroundColor: '#059669', borderColor: '#059669' },
  stepN: { fontFamily: font.medium, fontSize: 12, color: brand.muted },
  stepText: { fontFamily: font.regular, fontSize: 15, lineHeight: 21, color: brand.ink },
  stepTextDone: { color: brand.muted, textDecorationLine: 'line-through' },
  secondary: { minHeight: 48, borderRadius: isGlass ? 16 : 8, borderWidth: 1, borderColor: brand.lineStrong, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: brand.surface },
  secondaryText: { fontFamily: font.bold, fontSize: 15.5, color: brand.ink },

  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingVertical: 10 },
  version: { fontFamily: font.regular, textAlign: 'center', color: brand.placeholder, fontSize: 13 },
});
