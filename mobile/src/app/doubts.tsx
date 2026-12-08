import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { GradFill } from '@/components/glass';
import { Icon, type IconName } from '@/components/icon';
import { TabPage, UserBadge } from '@/components/kap';
import { Async, Button, Field, PageTitle, Pill, SearchBox, Segmented, ShowMore } from '@/components/ui';
import { ApiError } from '@/lib/api';
import { brand, font, cardSurface, glass, isGlass } from '@/lib/brand';
import { matches } from '@/lib/courses';
import { FEATURES } from '@/lib/features';
import { useFmt, useT } from '@/lib/i18n';
import { notify } from '@/lib/notify';
import type { Doubt, DoubtCategory } from '@/lib/types';
import { useApi, useWrite } from '@/lib/use-api';

type Filter = 'all' | 'open' | 'answered';
const STEP = 5;

/** Categories of switched-off parts (lib/features.ts) are left out, like on the website. */
/** A small picture for each topic, so the choice reads at a glance. */
const CAT_ICON: Record<string, IconName> = { Business: 'briefcase-outline', 'Live class': 'videocam-outline', 'Course content': 'play-circle-outline', Payments: 'wallet-outline', Technical: 'phone-portrait-outline' };

const CATEGORIES: DoubtCategory[] = ['Business', ...(FEATURES.live ? (['Live class'] as const) : []), 'Course content', ...(FEATURES.fees ? (['Payments'] as const) : []), 'Technical'];

/**
 * Ask a question, the same as the website: the form (topic, one line, a little more) and My questions with
 * Waiting / Answered filters, a search box and 5 at a time. Long answers fold with "Read the full answer".
 */
export default function Doubts() {
  const { t } = useT();
  const D = t.doubts;
  const { fmtDate } = useFmt();
  const { data, error, loading, reload } = useApi<Doubt[]>('/my/doubts');
  const write = useWrite();
  const [category, setCategory] = useState<DoubtCategory>('Business');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>('all');
  const [q, setQ] = useState('');
  const [limit, setLimit] = useState(STEP);

  const all = data ?? [];
  const count = (f: Filter) => (f === 'all' ? all.length : all.filter((d) => (f === 'answered' ? d.status === 'answered' : d.status !== 'answered')).length);
  const listed = all.filter((d) => (filter === 'all' || (filter === 'answered' ? d.status === 'answered' : d.status !== 'answered')) && matches(q, d.subject, d.body, d.answer?.body));
  const ready = subject.trim().length >= 5 && body.trim().length >= 10;

  async function send() {
    if (!ready) return setFormError(D.sendHint);
    setFormError(null);
    setBusy(true);
    try {
      await write('/my/doubts', 'POST', { category, subject: subject.trim(), body: body.trim(), sessionTitle: null });
      setSubject('');
      setBody('');
      await reload();
      notify(D.sent, '');
    } catch (e) {
      setFormError(e instanceof ApiError ? e.message : t.app.cannotOpen);
    } finally {
      setBusy(false);
    }
  }

  return (
    <TabPage back onRefresh={reload}>
      <PageTitle title={D.title} sub={D.sub} />
      <View style={styles.card}>
        {/* Who answers, and how soon: MD Sir's team, usually within a day */}
        <View style={styles.who}>
          <UserBadge size={40} />
          <Text style={[styles.small, { flex: 1 }]}>{D.usually}</Text>
          <View style={styles.clock}>
            <Icon name="time-outline" size={16} color={brand.accent} />
          </View>
        </View>
        <Text style={styles.label}>{D.topic}</Text>
        <View style={styles.chips}>
          {CATEGORIES.map((c) => {
            const on = c === category;
            return (
              <Pressable key={c} accessibilityRole="radio" accessibilityState={{ selected: on }} onPress={() => setCategory(c)} style={[styles.chip, on && styles.chipOn]}>
                {on && isGlass ? <GradFill /> : null}
                <Icon name={CAT_ICON[c] ?? 'help-circle-outline'} size={17} color={on ? '#fff' : brand.accent} />
                <Text style={[styles.chipText, on && { color: '#fff' }]}>{D.cats[c] ?? c}</Text>
              </Pressable>
            );
          })}
        </View>
        <Field label={D.subject} value={subject} onChangeText={setSubject} maxLength={140} />
        <Field label={D.details} value={body} onChangeText={setBody} multiline placeholder={D.detailsPh} />
        {formError ? <Text style={styles.formError}>{formError}</Text> : null}
        <Button label={D.send} icon="send" busy={busy} onPress={send} />
      </View>

      <Text style={styles.section}>{D.mine}</Text>
      <Async loading={loading} error={error} onRetry={reload}>
        {all.length > 3 ? (
          <Segmented
            value={filter}
            onChange={(f) => {
              setFilter(f);
              setLimit(STEP);
            }}
            options={[
              { value: 'all', label: D.filters.all, count: count('all') },
              { value: 'open', label: D.filters.open, count: count('open') },
              { value: 'answered', label: D.filters.answered, count: count('answered') },
            ]}
          />
        ) : null}
        {all.length > 5 ? (
          <SearchBox
            value={q}
            onChange={(v) => {
              setQ(v);
              setLimit(STEP);
            }}
            placeholder={D.searchPh}
          />
        ) : null}
        {all.length === 0 ? (
          <View style={styles.empty}>
            <View style={styles.emptyIcon}>
              <Icon name="chatbubbles-outline" size={26} color={brand.accent} />
            </View>
            <Text style={styles.none}>{D.none}</Text>
          </View>
        ) : null}
        {all.length > 0 && listed.length === 0 ? <Text style={styles.none}>{t.common.noMatch}</Text> : null}
        {listed.slice(0, limit).map((d) => (
          <QuestionCard key={d.id} d={d} when={fmtDate(d.createdAt)} />
        ))}
        <ShowMore shown={limit} total={listed.length} step={STEP} onChange={setLimit} moreLabel={t.common.showMore} lessLabel={t.common.showLess} />
      </Async>
    </TabPage>
  );
}

function QuestionCard({ d, when }: { d: Doubt; when: string }) {
  const { t } = useT();
  const D = t.doubts;
  const [open, setOpen] = useState(false);
  const long = (d.answer?.body.length ?? 0) > 280;
  return (
    <View style={[styles.card, { gap: 8 }]}>
      <View style={styles.topRow}>
        <Pill label={d.status === 'answered' ? D.answered : D.waiting} tone={d.status === 'answered' ? 'good' : 'warn'} />
        <Text style={styles.small}>
          {D.cats[d.category] ?? d.category} · {when}
        </Text>
      </View>
      <Text style={styles.title}>{d.subject}</Text>
      <Text style={styles.body}>{d.body}</Text>
      {d.answer ? (
        <View style={styles.answer}>
          <Text style={styles.answerBy}>
            {D.answerFrom} {d.answer.by}
          </Text>
          <Text style={styles.body} numberOfLines={long && !open ? 5 : undefined}>
            {d.answer.body}
          </Text>
          {long ? (
            <Pressable accessibilityRole="button" onPress={() => setOpen((o) => !o)} style={{ minHeight: 36, justifyContent: 'center' }}>
              <Text style={styles.more}>{open ? D.readLess : D.readFull}</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { ...cardSurface, padding: 16, gap: 14 },
  section: { fontFamily: font.bold, fontSize: 17, color: brand.ink, marginTop: 4 },
  label: { fontFamily: font.medium, fontSize: 15, color: brand.ink },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: 44, flexDirection: 'row', gap: 7, paddingHorizontal: 14, borderRadius: isGlass ? 999 : 8, borderWidth: 1, borderColor: isGlass ? glass.edge : brand.lineStrong, backgroundColor: isGlass ? 'rgba(255,255,255,0.85)' : '#fff', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', boxShadow: isGlass ? glass.shadowSoft : undefined },
  chipOn: isGlass ? { borderColor: 'transparent', backgroundColor: brand.accent, boxShadow: glass.glow } : { backgroundColor: brand.ink, borderColor: brand.ink },
  who: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderRadius: 14, backgroundColor: isGlass ? 'rgba(227,38,47,0.06)' : brand.tint },
  clock: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.8)' },
  empty: { ...cardSurface, alignItems: 'center', gap: 10, paddingVertical: 26, paddingHorizontal: 20 },
  emptyIcon: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', backgroundColor: isGlass ? 'rgba(227,38,47,0.08)' : brand.tint },
  chipText: { fontFamily: font.medium, fontSize: 15, color: brand.ink },
  formError: { fontFamily: font.regular, color: brand.bad, fontSize: 14.5 },
  small: { fontFamily: font.regular, fontSize: 13.5, color: brand.muted },
  none: { fontFamily: font.medium, fontSize: 15.5, color: brand.muted, textAlign: 'center' },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  title: { fontFamily: font.bold, fontSize: 17, lineHeight: 23, color: brand.ink },
  body: { fontFamily: font.regular, fontSize: 15.5, lineHeight: 23, color: brand.ink },
  answer: { marginTop: 4, padding: 12, borderRadius: 8, backgroundColor: brand.okBg, gap: 4 },
  answerBy: { fontFamily: font.bold, fontSize: 14, color: brand.ok },
  more: { fontFamily: font.bold, fontSize: 14.5, color: brand.ink, textDecorationLine: 'underline' },
});
