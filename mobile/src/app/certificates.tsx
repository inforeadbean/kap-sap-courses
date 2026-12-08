import * as Clipboard from 'expo-clipboard';
import { BtnFill } from '@/components/glass';
import { Linking, Pressable, Share, StyleSheet, Text, View } from 'react-native';

import { CertificateSheet } from '@/components/certificate-sheet';
import { Icon } from '@/components/icon';
import { TabPage } from '@/components/kap';
import { Async, Bar, PageTitle, Pill } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { brand, font, iconTone, cardSurface, glassBtn, softFill } from '@/lib/brand';
import { useFmt, useT } from '@/lib/i18n';
import { notify } from '@/lib/notify';
import type { CertificateEntry, CertificateStep } from '@/lib/types';
import { useApi } from '@/lib/use-api';

/**
 * My certificates, the same as the website: each earned certificate is a card with the real design on a grey stage
 * (QR code, seal, signature), the code and date, then Open (the Laravel page downloads or prints it) and Share.
 * Courses not finished yet are compact cards with their steps.
 */
export default function Certificates() {
  const { t } = useT();
  const C = t.certificates;
  const { data, error, loading, reload } = useApi<CertificateEntry[]>('/my/certificates');
  const list = data ?? [];
  const earned = list.filter((c) => c.status === 'earned' && c.certificate);
  const pending = list.filter((c) => c.status !== 'earned' || !c.certificate);

  return (
    <TabPage back onRefresh={reload}>
      <PageTitle title={C.title} sub={C.sub} />
      <Async loading={loading} error={error} onRetry={reload}>
        {list.length === 0 ? <Text style={styles.none}>{C.empty}</Text> : null}

        {earned.length ? <Text style={styles.section}>{C.earned}</Text> : null}
        {earned.map((c) => (
          <EarnedCard key={c.course.slug} entry={c} />
        ))}

        {pending.length ? <Text style={styles.section}>{C.pending}</Text> : null}
        {pending.map((c) => (
          <PendingCard key={c.course.slug} entry={c} />
        ))}
      </Async>
    </TabPage>
  );
}

function EarnedCard({ entry }: { entry: CertificateEntry }) {
  const { t } = useT();
  const C = t.certificates;
  const { fmtDate } = useFmt();
  const { session } = useAuth();
  const cert = entry.certificate!;
  const open = () => Linking.openURL(cert.url).catch(() => notify(t.app.cannotOpen, ''));
  const share = async () => {
    try {
      await Share.share({ message: t.app.shareText(cert.courseTitle, cert.url), url: cert.url });
    } catch {
      notify(t.app.cannotOpen, '');
    }
  };
  const copyCode = async () => {
    await Clipboard.setStringAsync(cert.code);
    notify(C.codeCopied, '');
  };

  return (
    <View style={styles.card}>
      <View style={styles.stage}>
        <View style={styles.shadow}>
          <CertificateSheet name={cert.studentName || session?.user.name || ''} course={cert.courseTitle} batch={entry.course.batchName} issuedAt={cert.issuedAt} code={cert.code} verifyUrl={cert.url} />
        </View>
      </View>
      <View style={styles.body}>
        <View style={styles.titleRow}>
          <Text style={styles.title}>{cert.courseTitle}</Text>
          <Pill label={C.earnedPill} tone="good" />
        </View>
        <View style={styles.facts}>
          <View style={styles.fact}>
            <Text style={styles.label}>{C.code}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel={C.copyCode} onPress={() => void copyCode()} style={styles.codeRow}>
              <Text style={styles.code} numberOfLines={1} adjustsFontSizeToFit>
                {cert.code}
              </Text>
              <Icon name="copy-outline" size={15} color={brand.muted} />
            </Pressable>
          </View>
          <View style={styles.fact}>
            <Text style={styles.label}>{C.issuedOn}</Text>
            <Text style={styles.value}>{fmtDate(cert.issuedAt)}</Text>
          </View>
        </View>
        <Pressable accessibilityRole="button" onPress={() => void open()} style={({ pressed }) => [styles.primary, pressed && { backgroundColor: brand.accentDark }]}>
          <BtnFill />
          <Icon name="download-outline" size={18} color="#fff" />
          <Text style={styles.primaryText}>{t.app.openPdf}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={() => void share()} style={({ pressed }) => [styles.secondary, pressed && { backgroundColor: softFill }]}>
          <Icon name="share-social-outline" size={18} color={iconTone} />
          <Text style={styles.secondaryText}>{t.app.share}</Text>
        </Pressable>
        <View style={styles.hint}>
          <Icon name="qr-code-outline" size={16} color={brand.muted} />
          <Text style={[styles.small, { flex: 1 }]}>{C.verifyHint}</Text>
        </View>
      </View>
    </View>
  );
}

function PendingCard({ entry }: { entry: CertificateEntry }) {
  const { t } = useT();
  const C = t.certificates;
  const total = entry.steps.length;
  const current = entry.steps.findIndex((s) => !s.done);
  return (
    <View style={styles.card}>
      <View style={[styles.body, { gap: 8 }]}>
        <View style={styles.titleRow}>
          <Icon name="ribbon-outline" size={20} color={iconTone} />
          <Text style={[styles.title, { flex: 1 }]}>{entry.course.title}</Text>
        </View>
        <Text style={styles.small}>{C.stepsDone(entry.stepsDone, total)}</Text>
        <Bar pct={(entry.stepsDone / Math.max(1, total)) * 100} tone="good" />
      </View>
      {entry.steps.map((s, i) => (
        <StepRow key={s.key} step={s} index={i} current={i === current} />
      ))}
    </View>
  );
}

function StepRow({ step: s, index, current }: { step: CertificateStep; index: number; current: boolean }) {
  const { t } = useT();
  const C = t.certificates;
  const count = s.key === 'final' ? (s.done ? null : C.finalHint) : s.unit === '%' ? C.now(s.current) : s.total > 0 ? C.of(s.current, s.total) : null;
  return (
    <View style={styles.step}>
      <View style={[styles.dot, s.done ? styles.dotDone : current ? styles.dotCur : null]}>
        {s.done ? <Icon name="checkmark" size={13} color="#fff" /> : <Text style={[styles.dotNum, current && { color: brand.ink }]}>{index + 1}</Text>}
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[styles.stepText, s.done && styles.stepDone]}>{C.steps[s.key] ?? s.label}</Text>
        {count ? <Text style={styles.small}>{count}</Text> : null}
        {current && s.total > 0 && s.unit !== '%' ? (
          <View style={{ marginTop: 4 }}>
            <Bar pct={(s.current / s.total) * 100} thin />
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  none: { fontFamily: font.regular, fontSize: 16, color: brand.muted, textAlign: 'center', padding: 28, borderWidth: 1, borderStyle: 'dashed', borderColor: brand.lineStrong, borderRadius: 12 },
  section: { fontFamily: font.bold, fontSize: 17, color: brand.ink, marginTop: 4 },
  card: { ...cardSurface, overflow: 'hidden' },
  stage: { backgroundColor: softFill, padding: 14, borderBottomWidth: 1, borderBottomColor: brand.line },
  shadow: { shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 3, backgroundColor: '#fbf8f2' },
  body: { padding: 16, gap: 12 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  title: { fontFamily: font.bold, fontSize: 17.5, lineHeight: 23, color: brand.ink, flexShrink: 1 },
  facts: { flexDirection: 'row', borderWidth: 1, borderColor: brand.line, borderRadius: 8 },
  fact: { flex: 1, padding: 12, gap: 2 },
  label: { fontFamily: font.medium, fontSize: 12.5, color: brand.muted },
  value: { fontFamily: font.medium, fontSize: 15, color: brand.ink },
  codeRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  code: { fontFamily: font.bold, fontSize: 15, color: brand.ink, flexShrink: 1 },
  primary: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 48, borderRadius: 8, backgroundColor: brand.accent, ...glassBtn },
  primaryText: { fontFamily: font.bold, fontSize: 16, color: '#fff' },
  secondary: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 48, borderRadius: 8, borderWidth: 1, borderColor: brand.lineStrong },
  secondaryText: { fontFamily: font.bold, fontSize: 16, color: brand.ink },
  hint: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  small: { fontFamily: font.regular, fontSize: 13.5, lineHeight: 19, color: brand.muted },
  step: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingHorizontal: 16, paddingVertical: 12, borderTopWidth: 1, borderTopColor: brand.line },
  dot: { width: 24, height: 24, borderRadius: 12, borderWidth: 1, borderColor: brand.lineStrong, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  dotDone: { backgroundColor: '#059669', borderColor: '#059669' },
  dotCur: { borderColor: brand.ink, borderWidth: 1.5 },
  dotNum: { fontFamily: font.medium, fontSize: 12, color: brand.muted },
  stepText: { fontFamily: font.regular, fontSize: 15, lineHeight: 21, color: brand.ink },
  stepDone: { color: brand.muted, textDecorationLine: 'line-through' },
});
