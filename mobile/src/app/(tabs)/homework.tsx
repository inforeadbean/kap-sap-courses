import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { Heading, TabPage } from '@/components/kap';
import { Async, Button, Card, Empty, Pill, SectionTitle, text } from '@/components/ui';
import { brand, font } from '@/lib/brand';
import { dateTime } from '@/lib/format';
import type { Assignment } from '@/lib/types';
import { useApi } from '@/lib/use-api';

const DAY = 86_400_000;

/** Homework (Look 9): a navy summary of marks and tasks done, then one card per task with its status in plain words. */
export default function Homework() {
  const { data, error, loading, reload } = useApi<Assignment[]>('/my/assignments');
  const list = data ?? [];
  const todo = list.filter((a) => !a.submission);
  const sent = list.filter((a) => a.submission && a.submission.score === null);
  const checked = list.filter((a) => a.submission && a.submission.score !== null);
  const scored = checked.filter((a) => a.submission && a.maxScore > 0);
  const avg = scored.length ? scored.reduce((s, a) => s + ((a.submission?.score ?? 0) / a.maxScore) * 10, 0) / scored.length : null;

  const open = (a: Assignment) => router.push(`/assignment/${a.id}`);

  return (
    <TabPage onRefresh={reload}>
      <Heading>Homework</Heading>
      <Text style={styles.lead}>Small tasks after each topic. Your coach checks them and gives marks.</Text>
      <Async loading={loading} error={error} onRetry={reload}>
        {list.length ? (
          <Card dark style={styles.summary}>
            <View>
              <Text style={[text.small, text.onDarkMuted]}>Your average marks</Text>
              <Text style={styles.big}>
                {avg === null ? '–' : avg.toFixed(1)}
                <Text style={styles.bigSmall}> / 10</Text>
              </Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={[text.small, text.onDarkMuted]}>Done</Text>
              <Text style={styles.big}>
                {sent.length + checked.length}
                <Text style={styles.bigSmall}> / {list.length}</Text>
              </Text>
            </View>
          </Card>
        ) : (
          <Empty icon="document-text-outline" title="No homework yet" detail="New tasks will show here." />
        )}

        {todo.length ? <SectionTitle>To do</SectionTitle> : null}
        {todo.map((a) => {
          const left = Math.ceil((new Date(a.dueAt).getTime() - Date.now()) / DAY);
          const late = left < 0;
          return (
            // Tappable only when late: otherwise the Send answer button opens it (no button inside a button).
            <Card key={a.id} onPress={late ? () => open(a) : undefined}>
              <View style={styles.pills}>
                <Pill label={late ? 'Time is over' : 'To do'} tone={late ? 'bad' : 'neutral'} />
                {!late ? <Pill label={left <= 0 ? 'Due today' : left === 1 ? '1 day left' : `${left} days left`} tone="warn" /> : null}
              </View>
              <Text style={styles.title}>{a.title}</Text>
              <Text style={text.small}>
                {a.moduleTitle ? `${a.moduleTitle} · ` : ''}Last date {dateTime(a.dueAt)}
              </Text>
              {!late ? <Button label="Send answer" icon="send" onPress={() => open(a)} style={{ marginTop: 6 }} /> : null}
            </Card>
          );
        })}

        {sent.length ? <SectionTitle>Sent</SectionTitle> : null}
        {sent.map((a) => (
          <Card key={a.id} onPress={() => open(a)}>
            <Pill label="Sent · waiting for marks" tone="warn" />
            <Text style={styles.title}>{a.title}</Text>
            <Text style={text.small}>Sent {dateTime(a.submission!.submittedAt)}</Text>
          </Card>
        ))}

        {checked.length ? <SectionTitle>Marks given</SectionTitle> : null}
        {checked.map((a) => (
          <Card key={a.id} onPress={() => open(a)}>
            <Pill label={`✓ Marks ${a.submission!.score} / ${a.maxScore}`} tone="good" />
            <Text style={styles.title}>{a.title}</Text>
            {a.submission!.feedback ? (
              <View style={styles.note}>
                <Text style={styles.noteText}>
                  <Text style={{ fontFamily: font.bold, color: brand.ink }}>{a.submission!.reviewedBy ?? 'Coach'}: </Text>
                  {a.submission!.feedback}
                </Text>
              </View>
            ) : null}
          </Card>
        ))}
      </Async>
    </TabPage>
  );
}

const styles = StyleSheet.create({
  lead: { fontFamily: font.medium, fontSize: 13.5, lineHeight: 19, color: brand.muted, marginTop: -6 },
  summary: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', paddingVertical: 16 },
  big: { fontFamily: font.heavy, fontSize: 30, lineHeight: 36, color: '#fff' },
  bigSmall: { fontFamily: font.semi, fontSize: 16, color: brand.onDarkMuted },
  pills: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8 },
  title: { fontFamily: font.bold, fontSize: 17.5, lineHeight: 24, color: brand.ink },
  note: { backgroundColor: brand.track, borderRadius: 11, paddingHorizontal: 12, paddingVertical: 10, marginTop: 2 },
  noteText: { fontFamily: font.regular, fontSize: 15, lineHeight: 21, color: brand.muted },
});
