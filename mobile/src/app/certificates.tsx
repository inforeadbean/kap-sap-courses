import { Image } from 'expo-image';
import { Linking, Share, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/icon';
import { Async, Bar, Button, Card, Empty, Pill, RowGroup, Screen, SectionTitle, text } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { brand, font, isRoyal } from '@/lib/brand';
import { day } from '@/lib/format';
import { notify } from '@/lib/notify';
import type { CertificateEntry, CertificateStep } from '@/lib/types';
import { useApi } from '@/lib/use-api';

export default function Certificates() {
  const { session } = useAuth();
  const { data, error, loading, reload } = useApi<CertificateEntry[]>('/my/certificates');
  const list = data ?? [];
  const earned = list.filter((c) => c.status === 'earned');
  const pending = list.filter((c) => c.status !== 'earned');

  return (
    <Screen title="My certificate" subtitle="Finish a course to get a Kitchen Auto Pilot certificate. Anyone can check it with the QR code on it." back="More" onRefresh={reload}>
      <Async loading={loading} error={error} onRetry={reload}>
        {list.length === 0 ? <Empty icon="ribbon-outline" title="No courses yet" detail="Your certificates will show here." /> : null}

        {earned.length ? <SectionTitle>Your certificates</SectionTitle> : null}
        {earned.map((c) => (
          <EarnedCard key={c.course.slug} entry={c} />
        ))}

        {pending.length ? <SectionTitle>Still to finish</SectionTitle> : null}
        {pending.map((c) => (isRoyal ? <RoyalPending key={c.course.slug} entry={c} name={session?.user.name ?? ''} /> : <PendingCard key={c.course.slug} entry={c} />))}
      </Async>
    </Screen>
  );
}

/** A small picture of the real certificate, then Open and Share. */
function EarnedCard({ entry }: { entry: CertificateEntry }) {
  const cert = entry.certificate!;
  const open = () => Linking.openURL(cert.url).catch(() => notify('Cannot open', 'Please try again.'));
  const share = async () => {
    try {
      await Share.share({ message: `My Kitchen Auto Pilot certificate for ${cert.courseTitle}. Check it here: ${cert.url}`, url: cert.url });
    } catch {
      notify('Cannot share', 'Please try again.');
    }
  };

  return (
    <Card style={{ gap: 14 }}>
      <View style={styles.paper} accessibilityLabel={`Certificate for ${cert.courseTitle}`}>
        <View style={styles.frame}>
          <View style={styles.inner}>
            <Image source={require('../../assets/brand/redbean-logo.png')} contentFit="contain" style={styles.logo} />
            <Text style={styles.kicker}>CERTIFICATE OF COMPLETION</Text>
            <Text style={styles.name} numberOfLines={2}>
              {cert.studentName}
            </Text>
            <Text style={styles.course} numberOfLines={2}>
              {cert.courseTitle}
            </Text>
            <Text style={styles.small}>
              {entry.course.batchName ? `${entry.course.batchName} · ` : ''}Issued {day(cert.issuedAt)}
            </Text>
            <Text style={styles.code}>{cert.code}</Text>
          </View>
        </View>
      </View>
      <View style={styles.row}>
        <Pill label="Earned" tone="good" />
        <Text style={styles.meta}>Code {cert.code}</Text>
      </View>
      <Button label="Open and download" icon="open-outline" onPress={open} />
      <Button label="Share" icon="share-social-outline" variant="quiet" onPress={share} />
    </Card>
  );
}

/**
 * Royal Purple (Look 19 "preview"): a locked picture of the real certificate with how many steps are left,
 * Download and Share greyed out until it is earned, then the steps still to do.
 */
function RoyalPending({ entry, name }: { entry: CertificateEntry; name: string }) {
  const total = entry.steps.length;
  const left = total - entry.stepsDone;
  const current = entry.steps.findIndex((s) => !s.done);
  const pct = Math.round((entry.stepsDone / total) * 100);
  return (
    <>
      <View style={styles.paper} accessibilityLabel={`Certificate for ${entry.course.title}, locked, ${left} steps left`}>
        <View style={styles.frame}>
          <View style={styles.inner}>
            <Image source={require('../../assets/brand/redbean-logo.png')} contentFit="contain" style={styles.logo} />
            <Text style={styles.kicker}>CERTIFICATE OF COMPLETION</Text>
            <Text style={styles.name} numberOfLines={2}>
              {name}
            </Text>
            <Text style={styles.course} numberOfLines={2}>
              {entry.course.title}
            </Text>
          </View>
        </View>
        <View style={styles.lockWash} />
        <View style={styles.lockPill}>
          <Icon name="lock-closed-outline" size={13} color={brand.ink} />
          <Text style={styles.lockText}>{left === 1 ? '1 step left' : `${left} steps left`}</Text>
        </View>
      </View>
      <View style={styles.twoButtons}>
        <Button small variant="quiet" icon="open-outline" label="Download PDF" disabled onPress={() => {}} style={{ flex: 1 }} />
        <Button small variant="quiet" icon="share-social-outline" label="Share" disabled onPress={() => {}} style={{ flex: 1 }} />
      </View>
      <Text style={[text.small, { textAlign: 'center' }]}>Unlocks when every step is done. We also send it on WhatsApp.</Text>
      <Card>
        <View style={styles.between}>
          <Text style={text.title}>
            {entry.stepsDone} of {total} steps done
          </Text>
          <Text style={text.small}>{pct}%</Text>
        </View>
        <Bar pct={pct} />
        <View style={{ marginTop: 4 }}>
          {entry.steps.map((s, i) => (
            <View key={s.key} style={i > 0 ? { borderTopWidth: 1, borderTopColor: brand.line } : undefined}>
              <StepRow step={s} index={i} current={i === current} />
            </View>
          ))}
        </View>
      </Card>
    </>
  );
}

/** Look 9 steps view: a navy card with how many steps are done, then each step with a tick, its number or a lock. */
function PendingCard({ entry }: { entry: CertificateEntry }) {
  const total = entry.steps.length;
  const left = total - entry.stepsDone;
  const current = entry.steps.findIndex((s) => !s.done);
  return (
    <>
      <Card dark>
        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={[text.small, text.onDarkMuted]}>{entry.course.title}</Text>
            <Text style={styles.big}>
              {entry.stepsDone}
              <Text style={styles.bigSmall}>
                {' '}
                / {total} {total === 1 ? 'step' : 'steps'}
              </Text>
            </Text>
          </View>
          <View style={styles.award}>
            <Icon name="ribbon-outline" size={24} color="#fff" />
          </View>
        </View>
        <Bar pct={(entry.stepsDone / total) * 100} tone="light" />
        <Text style={[styles.note, text.onDarkMuted]}>
          {left === 1 ? '1 more step and your certificate is ready.' : `${left} more steps and your certificate is ready.`}
        </Text>
      </Card>
      <RowGroup>
        {entry.steps.map((s, i) => (
          <StepRow key={s.key} step={s} index={i} current={i === current} />
        ))}
      </RowGroup>
    </>
  );
}

function StepRow({ step: s, index, current }: { step: CertificateStep; index: number; current: boolean }) {
  const count = s.key === 'final' ? null : s.unit === '%' ? `Now ${s.current}%` : s.total > 0 ? `${s.current} of ${s.total} done` : null;
  const locked = !s.done && s.key === 'final';
  return (
    <View style={styles.step}>
      <View style={[styles.dot, s.done ? styles.dotDone : current ? styles.dotCur : styles.dotTodo]}>
        {s.done ? (
          <Icon name="checkmark" size={15} color={brand.ok} />
        ) : locked ? (
          <Icon name="lock-closed-outline" size={14} color={brand.muted} />
        ) : (
          <Text style={[styles.dotNum, current && { color: '#fff' }]}>{index + 1}</Text>
        )}
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[text.title, locked && { color: brand.muted }]}>{s.label}</Text>
        {count || s.hint ? <Text style={text.small}>{[count, !s.done ? s.hint : null].filter(Boolean).join(' · ')}</Text> : null}
        {current && s.total > 0 && s.unit !== '%' ? (
          <View style={{ marginTop: 5 }}>
            <Bar pct={(s.current / s.total) * 100} />
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // The paper copies the real certificate, which stays in Redbean red and gold.
  paper: { backgroundColor: '#fffdf6', borderRadius: 10, padding: 8, borderWidth: 1, borderColor: '#ece6da' },
  lockWash: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: 10, backgroundColor: 'rgba(255,253,246,0.45)' },
  lockPill: { position: 'absolute', top: 12, right: 12, flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: '#fff', borderRadius: 999, paddingHorizontal: 11, paddingVertical: 6, shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 3 },
  lockText: { fontFamily: font.bold, fontSize: 13.5, color: '#2a2117' },
  twoButtons: { flexDirection: 'row', gap: 10 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  frame: { borderWidth: 2, borderColor: brand.logoRed, padding: 4 },
  inner: { borderWidth: 1, borderColor: '#b8862f', alignItems: 'center', paddingVertical: 16, paddingHorizontal: 10, gap: 4 },
  logo: { width: 64, height: 64 },
  kicker: { fontFamily: font.bold, fontSize: 11, letterSpacing: 2, color: '#b8862f', marginTop: 4, textAlign: 'center' },
  name: { fontSize: 24, fontStyle: 'italic', fontWeight: '700', color: '#bc0c1d', textAlign: 'center', marginTop: 4, fontFamily: 'serif' },
  course: { fontFamily: font.bold, fontSize: 16, color: '#2a2117', textAlign: 'center' },
  small: { fontFamily: font.regular, fontSize: 13, color: '#6b5f52', textAlign: 'center' },
  code: { fontFamily: font.regular, fontSize: 12, letterSpacing: 1, color: '#6b5f52', marginTop: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  meta: { fontFamily: font.regular, fontSize: 14.5, color: brand.muted },
  big: { fontFamily: font.heavy, fontSize: 30, lineHeight: 36, color: '#fff' },
  bigSmall: { fontFamily: font.semi, fontSize: 16, color: brand.onDarkMuted },
  award: { width: 48, height: 48, borderRadius: 24, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center' },
  note: { fontFamily: font.medium, fontSize: 13.5 },
  step: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 12 },
  dot: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  dotDone: { backgroundColor: brand.okBg },
  dotCur: { backgroundColor: brand.accent },
  dotTodo: { backgroundColor: brand.track },
  dotNum: { fontFamily: font.bold, fontSize: 14, color: brand.ink },
});
