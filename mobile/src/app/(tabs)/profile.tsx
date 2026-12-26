import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Linking, Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { GradFill } from '@/components/glass';
import { Icon, type IconName } from '@/components/icon';
import { TabPage, UserBadge } from '@/components/kap';
import { Bar, Pill } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { brand, cardSurface, font, glass, isGlass, softFill } from '@/lib/brand';
import { summarize, useMyCourses } from '@/lib/courses';
import { FEATURES } from '@/lib/features';
import { rupees } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { ApiError } from '@/lib/api';
import { SITE_URL, SUPPORT_PHONE } from '@/lib/config';
import { confirm, notify, openHelp } from '@/lib/notify';
import { SOCIALS } from '@/lib/social';
import { useSoundsOn } from '@/lib/sounds';
import type { PaymentSummary } from '@/lib/types';
import { useApi } from '@/lib/use-api';

/**
 * My profile, rebuilt (Dec 8, user: "scratch se, professional, easy to use"). One calm page, top to bottom:
 *   1. who you are: photo (tap to change), name, batch and place, and three numbers;
 *   2. four shortcuts as big round buttons;
 *   3. the certificate as one progress card;
 *   4. grouped lists like a phone's Settings app: My details, Settings (language, extras), Help and more;
 *   5. Log out on its own, then who is signed in.
 * Rows are 60 px tall, words are plain, and nothing important hides behind an icon only.
 */
export default function Profile() {
  const { t, lang, setLang } = useT();
  const T = t.profile;
  const A = t.app;
  const { session, signOut, deleteAccount } = useAuth();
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
  const steps: { done: boolean; label: string }[] = [
    ...(FEATURES.attendance && e ? [{ done: e.attendancePct >= 75, label: T.certAttendance(e.attendancePct) }] : []),
    { done: lessonsTotal > 0 && lessonsDone >= lessonsTotal, label: T.certLessons(lessonsDone, lessonsTotal) },
    ...(FEATURES.homework ? [{ done: false, label: T.certFinal }] : []),
  ];
  const doneSteps = steps.filter((s) => s.done).length;
  const allDone = doneSteps === steps.length;
  const nextStep = steps.find((s) => !s.done);
  const dueNow = (payments.data?.installments ?? []).filter((i) => i.status === 'due' || i.status === 'overdue').reduce((s, i) => s + i.amount, 0);
  const batchName = e ? e.batch.name : data.courses.length ? t.learn.shortCourse : '';
  const place = [me?.city, me?.state].filter(Boolean).join(', ');

  const reload = async () => {
    await Promise.all([data.reload(), payments.reload()]);
  };
  const logout = async () => {
    if (await confirm(t.shell.logout, '', t.shell.logout)) await signOut();
  };
  // "Delete my account" (store rule): one clear warning that says what goes and what stays, then the server call.
  const [deleting, setDeleting] = useState(false);
  const removeAccount = async () => {
    if (deleting || !(await confirm(T.deleteTitle, T.deleteBody, T.deleteBtn, { no: t.common.cancel, destructive: true }))) return;
    setDeleting(true);
    try {
      await deleteAccount();
    } catch (err) {
      setDeleting(false);
      notify(T.deleteAccount, err instanceof ApiError && err.status === 403 ? T.deleteTeam : T.deleteFailed);
    }
  };
  const openSite = (path: string) => void Linking.openURL(`${SITE_URL}${path}`);
  const edit = () => router.push('/complete-profile?edit=1');
  const [soundsOn, setSoundsOn] = useSoundsOn();

  // Four big round shortcuts: the switched-on extras come first, then the everyday ones fill up to four.
  const shortcuts: { icon: IconName; label: string; onPress: () => void }[] = [
    ...(FEATURES.live ? [{ icon: 'videocam-outline' as IconName, label: t.nav.schedule, onPress: () => router.push('/classes') }] : []),
    ...(FEATURES.homework ? [{ icon: 'document-text-outline' as IconName, label: t.nav.assignments, onPress: () => router.push('/homework') }] : []),
    { icon: 'ribbon-outline' as IconName, label: t.nav.certificate, onPress: () => router.push('/certificates') },
    { icon: 'chatbubbles-outline' as IconName, label: t.nav.doubts, onPress: () => router.push('/doubts') },
    { icon: 'notifications-outline' as IconName, label: A.notices, onPress: () => router.push('/notices') },
    { icon: 'call-outline' as IconName, label: t.shell.helpBtn, onPress: openHelp },
  ].slice(0, 4);

  return (
    <TabPage onRefresh={reload}>
      {/* 1. Who you are */}
      <View style={styles.hero}>
        <View style={styles.cover}>
          {isGlass ? <GradFill deep /> : <LinearGradient colors={brand.band} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />}
          <View style={[styles.bubble, { width: 150, height: 150, top: -70, right: -30 }]} />
          <View style={[styles.bubble, { width: 84, height: 84, bottom: -44, left: 26 }]} />
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={me?.avatar ? t.setup.change : t.setup.choose} onPress={edit} style={styles.photoWrap}>
          <View style={styles.photoRing}>
            <UserBadge uri={me?.avatar} size={92} label={me?.name} ring={false} />
          </View>
          <View style={styles.camera}>
            {isGlass ? <GradFill /> : null}
            <Icon name="camera-outline" size={16} color="#fff" />
          </View>
        </Pressable>
        <Text style={styles.name} numberOfLines={2}>
          {me?.name}
        </Text>
        <Text style={styles.batch} numberOfLines={1}>
          {[batchName, place].filter(Boolean).join('  ·  ')}
        </Text>
        <View style={styles.activeRow}>
          <View style={styles.active}>
            <View style={styles.dot} />
            <Text style={styles.activeText}>{T.active}</Text>
          </View>
          <Pressable accessibilityRole="button" onPress={edit} style={({ pressed }) => [styles.editPill, pressed && { opacity: 0.8 }]} hitSlop={6}>
            <Icon name="create-outline" size={15} color={brand.ink} />
            <Text style={styles.editText}>{T.editDetails}</Text>
          </Pressable>
        </View>
        <View style={styles.stats}>
          {[
            { value: `${pct}%`, label: t.home.progress },
            { value: `${lessonsDone}/${lessonsTotal}`, label: t.home.lessons },
            { value: `${doneSteps}/${steps.length}`, label: T.certSteps },
          ].map((s, i) => (
            <View key={s.label} style={[styles.stat, i > 0 && styles.statLine]}>
              <Text style={styles.statValue}>{s.value}</Text>
              <Text style={styles.statLabel} numberOfLines={2}>
                {s.label}
              </Text>
            </View>
          ))}
        </View>
      </View>

      {/* 2. Shortcuts */}
      <View style={styles.shortcuts}>
        {shortcuts.map((s) => (
          <Pressable key={s.label} accessibilityRole="button" onPress={s.onPress} style={({ pressed }) => [styles.shortcut, pressed && { opacity: 0.8 }]}>
            <View style={styles.shortcutIcon}>
              <Icon name={s.icon} size={22} color={brand.accent} />
            </View>
            <Text style={styles.shortcutText} numberOfLines={2}>
              {s.label}
            </Text>
          </Pressable>
        ))}
      </View>

      {/* 3. Certificate */}
      <Pressable accessibilityRole="button" onPress={() => router.push('/certificates')} style={({ pressed }) => [styles.cert, pressed && { opacity: 0.9 }]}>
        <View style={[styles.certIcon, allDone && { backgroundColor: brand.okBg }]}>
          <Icon name={allDone ? 'trophy-outline' : 'ribbon-outline'} size={24} color={allDone ? brand.ok : brand.accent} />
        </View>
        <View style={{ flex: 1, gap: 6 }}>
          <View style={styles.certHead}>
            <Text style={styles.certTitle}>{T.certificate}</Text>
            <Text style={[styles.certCount, !allDone && { color: brand.muted }]}>{T.certCount(doneSteps, steps.length)}</Text>
          </View>
          <Bar pct={(doneSteps / Math.max(1, steps.length)) * 100} tone="good" thin />
          <Text style={styles.certNext} numberOfLines={2}>
            {nextStep ? nextStep.label : T.seeCert}
          </Text>
        </View>
        <Icon name="chevron-forward" size={18} color={brand.placeholder} />
      </Pressable>

      {/* 4. My details */}
      <Group title={T.details}>
        <DetailRow icon="person-outline" label={T.name} value={me?.name} />
        <DetailRow icon="logo-whatsapp" label={T.phone} value={me?.phone} verified={me?.phoneVerified} />
        <DetailRow icon="mail-outline" label={T.email} value={me?.email} verified={me?.emailVerified} />
        <DetailRow icon="location-outline" label={`${T.city}, ${T.state}`} value={place} />
        <DetailRow icon="people-outline" label={T.batch} value={batchName} />
        <LinkRow icon="create-outline" label={T.editDetails} onPress={edit} accent />
      </Group>
      <Text style={styles.note}>{T.changeHint}</Text>

      {/* Settings: language first (it changes every word), then the switched-on extras */}
      <Group title={T.settings}>
        <View style={styles.row}>
          <RowIcon icon="language-outline" />
          <Text style={[styles.rowLabel, { flex: 1 }]}>{T.language}</Text>
          <View style={styles.langSwitch} accessibilityRole="radiogroup">
            {(
              [
                ['en', 'English'],
                ['hi', 'हिंदी'],
              ] as const
            ).map(([l, label]) => {
              const on = lang === l;
              return (
                <Pressable key={l} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => setLang(l)} style={[styles.langBtn, on && styles.langOn]}>
                  {on && isGlass ? <GradFill /> : null}
                  <Text style={[styles.langText, on && { color: '#fff' }]}>{label}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
        <View style={styles.row}>
          <RowIcon icon={soundsOn ? 'volume-high' : 'volume-mute'} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.rowLabel}>{A.sounds}</Text>
            <Text style={styles.rowSmall} numberOfLines={2}>
              {A.soundsHint}
            </Text>
          </View>
          <Switch
            value={soundsOn}
            onValueChange={setSoundsOn}
            trackColor={{ true: brand.accent, false: 'rgba(80,40,30,0.15)' }}
            thumbColor="#fff"
            // The browser build colours the knob with these instead
            {...({ activeThumbColor: '#fff', activeTrackColor: brand.accent } as object)}
            accessibilityLabel={A.sounds}
          />
        </View>
        {FEATURES.fees ? <LinkRow icon="wallet-outline" label={t.nav.payments} detail={T.feesSub} onPress={() => router.push('/fees')} right={dueNow > 0 ? <Pill label={rupees(dueNow)} tone="warn" /> : undefined} /> : null}
        {FEATURES.live || FEATURES.fees ? <LinkRow icon="settings-outline" label={T.settings} detail={T.settingsSub} onPress={() => router.push('/settings')} /> : null}
      </Group>

      {/* Help and more */}
      <Group title={A.helpMore}>
        <LinkRow icon="notifications-outline" label={t.home.announcements} detail={T.noticesSub} onPress={() => router.push('/notices')} />
        <LinkRow icon="call-outline" label={t.shell.helpBtn} detail={SUPPORT_PHONE ? t.shell.helpBody : t.shell.helpBodyAsk} onPress={openHelp} />
        <LinkRow icon="chatbubbles-outline" label={t.nav.doubts} onPress={() => router.push('/doubts')} />
        <View style={[styles.row, { alignItems: 'flex-start', paddingVertical: 14 }]}>
          <RowIcon icon="share-social-outline" />
          <View style={{ flex: 1, gap: 10 }}>
            <Text style={[styles.rowLabel, { marginTop: 8 }]}>{T.followUs}</Text>
            <View style={styles.socials}>
              {SOCIALS.map((s) => (
                <Pressable key={s.id} accessibilityRole="link" accessibilityLabel={s.label} onPress={() => void Linking.openURL(s.url)} style={({ pressed }) => [styles.social, { backgroundColor: s.color }, pressed && { opacity: 0.8 }]}>
                  {s.gradient ? <LinearGradient colors={s.gradient} start={{ x: 0, y: 1 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} /> : null}
                  <Icon name={s.icon} size={18} color="#fff" />
                </Pressable>
              ))}
            </View>
          </View>
        </View>
        <LinkRow icon="shield-checkmark-outline" label={T.privacy} onPress={() => openSite('/privacy')} right={<Icon name="open-outline" size={17} color={brand.placeholder} />} />
        <LinkRow icon="document-text-outline" label={T.terms} onPress={() => openSite('/terms')} right={<Icon name="open-outline" size={17} color={brand.placeholder} />} />
      </Group>

      {/* 5. Log out, then who is signed in */}
      <Pressable accessibilityRole="button" onPress={logout} style={({ pressed }) => [styles.logout, pressed && { opacity: 0.8 }]}>
        <Icon name="log-out-outline" size={20} color={brand.bad} />
        <Text style={styles.logoutText}>{t.shell.logout}</Text>
      </Pressable>
      <Text style={styles.footer}>
        {T.signedInAs} {me?.email ?? me?.phone}
        {'\n'}
        {t.nav.appName} · {t.nav.appBy}
      </Text>
      {me?.role === 'student' ? (
        <Pressable accessibilityRole="button" onPress={removeAccount} disabled={deleting} style={({ pressed }) => [styles.delete, (pressed || deleting) && { opacity: 0.6 }]} hitSlop={6}>
          <Icon name="trash-outline" size={17} color={brand.muted} />
          <Text style={styles.deleteText}>{deleting ? T.deleting : T.deleteAccount}</Text>
        </Pressable>
      ) : null}
    </TabPage>
  );
}

/** A grouped list with a small title above it, like a phone's Settings app. Rows get a thin line between them. */
function Group({ title, children }: { title: string; children: ReactNode }) {
  const rows = (Array.isArray(children) ? children : [children]).flat().filter(Boolean);
  return (
    <View style={{ gap: 8 }}>
      <Text style={styles.groupTitle}>{title}</Text>
      <View style={styles.group}>
        {rows.map((r, i) => (
          <View key={i}>
            {/* The line starts after the icon, like a phone's Settings list */}
            {i > 0 ? <View style={styles.divider} /> : null}
            {r}
          </View>
        ))}
      </View>
    </View>
  );
}

function RowIcon({ icon }: { icon: IconName }) {
  return (
    <View style={styles.rowIcon}>
      <Icon name={icon} size={18} color={brand.accent} />
    </View>
  );
}

function DetailRow({ icon, label, value, verified }: { icon: IconName; label: string; value?: string | null; verified?: boolean }) {
  return (
    <View style={styles.row}>
      <RowIcon icon={icon} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={styles.rowSmall}>{label}</Text>
        <Text style={[styles.rowLabel, !value && { color: brand.placeholder }]} numberOfLines={1}>
          {value || '—'}
        </Text>
      </View>
      {verified ? <Icon name="shield-checkmark-outline" size={18} color={brand.ok} /> : null}
    </View>
  );
}

function LinkRow({ icon, label, detail, onPress, right, accent }: { icon: IconName; label: string; detail?: string; onPress: () => void; right?: ReactNode; accent?: boolean }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.row, pressed && { backgroundColor: softFill }]}>
      <RowIcon icon={icon} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={[styles.rowLabel, accent && { color: brand.accent }]}>{label}</Text>
        {detail ? (
          <Text style={styles.rowSmall} numberOfLines={2}>
            {detail}
          </Text>
        ) : null}
      </View>
      {right ?? <Icon name="chevron-forward" size={18} color={brand.placeholder} />}
    </Pressable>
  );
}

const tintBg = isGlass ? 'rgba(227,38,47,0.08)' : brand.tint;

const styles = StyleSheet.create({
  hero: { ...cardSurface, overflow: 'hidden', alignItems: 'center' },
  cover: { alignSelf: 'stretch', height: 92, overflow: 'hidden', backgroundColor: brand.accent },
  bubble: { position: 'absolute', borderRadius: 999, borderWidth: 1, borderColor: 'rgba(255,255,255,0.28)', backgroundColor: 'rgba(255,255,255,0.12)' },
  photoWrap: { marginTop: -50 },
  photoRing: { width: 100, height: 100, borderRadius: 50, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', boxShadow: '0px 10px 24px -10px rgba(90,30,20,0.35)' },
  camera: { position: 'absolute', right: 0, bottom: 2, width: 32, height: 32, borderRadius: 16, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: brand.accent, borderWidth: 2, borderColor: '#fff' },
  name: { marginTop: 10, paddingHorizontal: 20, fontFamily: font.heavy, fontSize: 22, lineHeight: 27, color: brand.ink, textAlign: 'center', letterSpacing: -0.3 },
  batch: { marginTop: 2, paddingHorizontal: 20, fontFamily: font.medium, fontSize: 14, color: brand.muted, textAlign: 'center' },
  activeRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12, flexWrap: 'wrap', justifyContent: 'center', paddingHorizontal: 12 },
  active: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 999, backgroundColor: brand.okBg, paddingHorizontal: 12, height: 36 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: brand.ok },
  activeText: { fontFamily: font.bold, fontSize: 13.5, color: brand.ok },
  editPill: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 36, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: isGlass ? glass.edge : brand.line, backgroundColor: isGlass ? 'rgba(255,255,255,0.8)' : brand.surface, boxShadow: isGlass ? glass.shadowSoft : undefined },
  editText: { fontFamily: font.bold, fontSize: 13.5, color: brand.ink },
  stats: { flexDirection: 'row', alignSelf: 'stretch', marginTop: 16, borderTopWidth: 1, borderTopColor: brand.line },
  stat: { flex: 1, alignItems: 'center', paddingVertical: 14, paddingHorizontal: 6, gap: 2 },
  statLine: { borderLeftWidth: 1, borderLeftColor: brand.line },
  statValue: { fontFamily: font.heavy, fontSize: 20, color: brand.ink },
  statLabel: { fontFamily: font.medium, fontSize: 12, color: brand.muted, textAlign: 'center' },

  shortcuts: { flexDirection: 'row', gap: 10 },
  shortcut: { ...cardSurface, flex: 1, alignItems: 'center', gap: 8, paddingVertical: 14, paddingHorizontal: 4, minHeight: 100 },
  shortcutIcon: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: tintBg },
  shortcutText: { fontFamily: font.bold, fontSize: 12.5, lineHeight: 16, color: brand.ink, textAlign: 'center' },

  cert: { ...cardSurface, flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16 },
  certIcon: { width: 52, height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: tintBg },
  certHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 },
  certTitle: { fontFamily: font.heavy, fontSize: 16.5, color: brand.ink },
  certCount: { fontFamily: font.bold, fontSize: 13, color: brand.ok },
  certNext: { fontFamily: font.medium, fontSize: 13.5, color: brand.muted },

  groupTitle: { fontFamily: font.bold, fontSize: 13, letterSpacing: 0.6, textTransform: 'uppercase', color: brand.muted, marginLeft: 6, marginTop: 4 },
  group: { ...cardSurface, overflow: 'hidden' },
  divider: { height: 1, backgroundColor: brand.line, marginLeft: 64 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingVertical: 10, paddingHorizontal: 14 },
  rowIcon: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: tintBg },
  rowLabel: { fontFamily: font.bold, fontSize: 15.5, color: brand.ink },
  rowSmall: { fontFamily: font.medium, fontSize: 12.5, color: brand.muted, marginBottom: 1 },
  note: { fontFamily: font.medium, fontSize: 12.5, lineHeight: 18, color: brand.muted, marginTop: -8, marginHorizontal: 6 },

  langSwitch: { flexDirection: 'row', padding: 3, borderRadius: 12, backgroundColor: isGlass ? 'rgba(80,40,30,0.06)' : brand.track },
  langBtn: { minHeight: 38, minWidth: 70, paddingHorizontal: 12, borderRadius: 10, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  langOn: { backgroundColor: brand.accent },
  langText: { fontFamily: font.bold, fontSize: 14, color: brand.ink },

  socials: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  social: { width: 40, height: 40, borderRadius: 20, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },

  logout: { ...cardSurface, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 56 },
  logoutText: { fontFamily: font.bold, fontSize: 16, color: brand.bad },
  footer: { fontFamily: font.medium, fontSize: 12.5, lineHeight: 19, color: brand.muted, textAlign: 'center', marginTop: -4 },
  delete: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, alignSelf: 'center', minHeight: 48, paddingHorizontal: 16 },
  deleteText: { fontFamily: font.bold, fontSize: 14.5, color: brand.muted },
});
