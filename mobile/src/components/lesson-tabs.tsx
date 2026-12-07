import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Icon, type IconName } from '@/components/icon';
import { Tabs } from '@/components/ui';
import { ApiError } from '@/lib/api';
import { brand, font } from '@/lib/brand';
import { useFmt, useT } from '@/lib/i18n';
import { lessonExtras, sizeLabel } from '@/lib/lesson-extras';
import { useLessonNotes } from '@/lib/lesson-notes';
import { notify } from '@/lib/notify';
import type { Lesson } from '@/lib/types';
import { useApi, useWrite } from '@/lib/use-api';

type Tab = 'overview' | 'notes' | 'qa' | 'resources';

/** GET /lessons/{id}/questions: the lesson's public Q&A ("Rohit S." for other students). */
type LessonQuestion = {
  id: number;
  subject: string;
  body: string;
  createdAt: string;
  status: 'open' | 'answered';
  answer: { body: string; by: string; at: string } | null;
  asker: string;
  mine: boolean;
};

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/**
 * The tabs under the lesson video, the same as the website: Overview · My notes · Questions · Files.
 * Notes carry the video time; tapping one goes there (through the player's no-skip gate).
 */
export function LessonTabs({ lesson, partLabel, lengthLabel, time, onSeek }: { lesson: Lesson; partLabel: string; lengthLabel: string; time: number; onSeek: (t: number) => void }) {
  const { t } = useT();
  const T = t.tabs;
  const extras = lessonExtras(lesson);
  const [tab, setTab] = useState<Tab>('overview');
  const questions = useApi<LessonQuestion[]>(lesson.locked ? null : `/lessons/${lesson.id}/questions`);
  const qCount = questions.data?.length ?? 0;

  return (
    <View style={styles.card}>
      <Tabs
        value={tab}
        onChange={setTab}
        options={[
          { value: 'overview', label: T.overview },
          { value: 'notes', label: T.notes },
          { value: 'qa', label: qCount ? `${T.qa} ${qCount}` : T.qa },
          { value: 'resources', label: extras.resources.length ? `${T.resources} ${extras.resources.length}` : T.resources },
        ]}
      />
      <View style={styles.body}>
        {tab === 'overview' ? (
          <View style={{ gap: 8 }}>
            <Text style={styles.muted}>{T.about(partLabel, lengthLabel)}</Text>
            <Text style={styles.h3}>{T.learn}</Text>
            {extras.overview.map((b) => (
              <View key={b} style={styles.bullet}>
                <Icon name="checkmark" size={16} color="#059669" />
                <Text style={styles.text}>{b}</Text>
              </View>
            ))}
          </View>
        ) : null}
        {tab === 'notes' ? <Notes lessonId={lesson.id} time={time} onSeek={onSeek} /> : null}
        {tab === 'qa' ? <QA lesson={lesson} questions={questions.data ?? []} loading={questions.loading} onAsked={questions.reload} /> : null}
        {tab === 'resources' ? <Files files={extras.resources} /> : null}
      </View>
    </View>
  );
}

function Notes({ lessonId, time, onSeek }: { lessonId: number; time: number; onSeek: (t: number) => void }) {
  const T = useT().t.tabs;
  const { notes, add, remove } = useLessonNotes(lessonId);
  const [text, setText] = useState('');
  const save = () => {
    if (!text.trim()) return;
    add(time, text);
    setText('');
    notify(T.noteSaved, '');
  };
  return (
    <View style={{ gap: 14 }}>
      <View style={{ gap: 8 }}>
        <View style={styles.noteHead}>
          <Text style={styles.stamp}>{mmss(time)}</Text>
          <Text style={styles.label}>{T.noteAt(mmss(time))}</Text>
        </View>
        <TextInput value={text} onChangeText={setText} placeholder={T.notePh} placeholderTextColor={brand.placeholder} multiline textAlignVertical="top" style={[styles.input, { minHeight: 92, paddingTop: 12 }]} />
        <SmallButton icon="create-outline" label={T.saveNote} onPress={save} disabled={!text.trim()} dark />
      </View>
      {notes.length === 0 ? (
        <Text style={styles.empty}>{T.notesEmpty}</Text>
      ) : (
        <View style={styles.list}>
          {notes.map((n, i) => (
            <View key={n.id} style={[styles.noteRow, i > 0 && styles.divider]}>
              <Pressable accessibilityRole="button" accessibilityLabel={T.goTo(mmss(n.t))} onPress={() => onSeek(n.t)} style={styles.stampBtn}>
                <Text style={styles.stampBtnText}>{mmss(n.t)}</Text>
              </Pressable>
              <Text style={[styles.text, { flex: 1 }]}>{n.text}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel={T.del} onPress={() => remove(n.id)} hitSlop={6} style={styles.iconBtn}>
                <Icon name="trash-outline" size={17} color={brand.muted} />
              </Pressable>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

function QA({ lesson, questions, loading, onAsked }: { lesson: Lesson; questions: LessonQuestion[]; loading: boolean; onAsked: () => Promise<void> }) {
  const { t } = useT();
  const T = t.tabs;
  const { fmtDate } = useFmt();
  const write = useWrite();
  const [subject, setSubject] = useState('');
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);
  const body = details.trim() || subject.trim();
  const canSend = subject.trim().length >= 5 && body.length >= 10;

  const send = async () => {
    if (!canSend || busy) return;
    setBusy(true);
    try {
      await write('/my/doubts', 'POST', { category: 'Course content', subject: subject.trim(), body, sessionTitle: lesson.title });
      setSubject('');
      setDetails('');
      notify(t.doubts.sent, '');
      await onAsked();
    } catch (e) {
      notify(e instanceof ApiError ? e.message : 'Could not send. Please try again.', '');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ gap: 18 }}>
      <View style={{ gap: 8 }}>
        <Text style={styles.h3}>{T.askHere}</Text>
        <TextInput value={subject} onChangeText={setSubject} placeholder={T.qSubject} placeholderTextColor={brand.placeholder} accessibilityLabel={T.qSubject} style={styles.input} />
        <TextInput value={details} onChangeText={setDetails} placeholder={T.qDetails} placeholderTextColor={brand.placeholder} accessibilityLabel={T.qDetails} multiline textAlignVertical="top" style={[styles.input, { minHeight: 76, paddingTop: 12 }]} />
        <SmallButton icon="send" label={T.send} onPress={send} disabled={!canSend} busy={busy} />
      </View>
      <View style={{ gap: 10 }}>
        <Text style={styles.muted}>{T.qaCount(questions.length)}</Text>
        {loading ? (
          <ActivityIndicator color={brand.accent} />
        ) : questions.length === 0 ? (
          <Text style={styles.empty}>{T.qaEmpty}</Text>
        ) : (
          questions.map((q) => (
            <View key={q.id} style={styles.question}>
              <View style={styles.qHead}>
                <Text style={styles.muted}>
                  <Text style={{ color: brand.ink, fontFamily: font.medium }}>{q.mine ? t.lobby.you : q.asker}</Text> · {fmtDate(q.createdAt)}
                </Text>
                <View style={[styles.status, q.status === 'answered' ? { backgroundColor: brand.okBg } : { backgroundColor: brand.warnBg }]}>
                  <Text style={[styles.statusText, { color: q.status === 'answered' ? brand.ok : brand.warn }]}>{q.status === 'answered' ? t.doubts.answered : t.doubts.waiting}</Text>
                </View>
              </View>
              <Text style={styles.qSubject}>{q.subject}</Text>
              {q.body !== q.subject ? <Text style={styles.muted}>{q.body}</Text> : null}
              {q.answer ? (
                <View style={styles.answer}>
                  <Text style={styles.answerBy}>{q.answer.by}</Text>
                  <Text style={styles.text}>{q.answer.body}</Text>
                </View>
              ) : null}
            </View>
          ))
        )}
      </View>
    </View>
  );
}

function Files({ files }: { files: ReturnType<typeof lessonExtras>['resources'] }) {
  const { t } = useT();
  if (!files.length) return <Text style={styles.empty}>{t.tabs.filesEmpty}</Text>;
  return (
    <View style={styles.list}>
      {files.map((f, i) => (
        <View key={f.name} style={[styles.fileRow, i > 0 && styles.divider]}>
          <View style={styles.fileIcon}>
            <Icon name="document-text-outline" size={20} color={brand.muted} />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.fileName} numberOfLines={1}>
              {f.name}
            </Text>
            <Text style={styles.muted}>
              {f.kind} · {sizeLabel(f.sizeKb)}
            </Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={t.tabs.download} onPress={() => notify(t.player.downloadSoon, '')} style={styles.iconBtnBorder}>
            <Icon name="download-outline" size={18} color={brand.ink} />
          </Pressable>
        </View>
      ))}
    </View>
  );
}

function SmallButton({ icon, label, onPress, disabled, busy, dark }: { icon: IconName; label: string; onPress: () => void; disabled?: boolean; busy?: boolean; dark?: boolean }) {
  return (
    <Pressable accessibilityRole="button" disabled={disabled || busy} onPress={onPress} style={({ pressed }) => [styles.btn, dark && { backgroundColor: brand.ink }, (disabled || busy) && { opacity: 0.4 }, pressed && { opacity: 0.85 }]}>
      {busy ? <ActivityIndicator color="#fff" size="small" /> : <Icon name={icon} size={16} color="#fff" />}
      <Text style={styles.btnText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: brand.surface, borderRadius: 12, borderWidth: 1, borderColor: brand.line, overflow: 'hidden' },
  body: { padding: 16 },
  muted: { fontFamily: font.regular, fontSize: 14, lineHeight: 20, color: brand.muted },
  h3: { fontFamily: font.bold, fontSize: 17, color: brand.ink },
  text: { fontFamily: font.regular, fontSize: 15.5, lineHeight: 22, color: brand.ink },
  label: { fontFamily: font.medium, fontSize: 15, color: brand.ink },
  bullet: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingRight: 8 },
  noteHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stamp: { fontFamily: font.medium, fontSize: 13, color: '#fff', backgroundColor: brand.ink, borderRadius: 6, paddingHorizontal: 7, paddingVertical: 2, overflow: 'hidden' },
  input: { fontFamily: font.regular, fontSize: 16, color: brand.ink, borderWidth: 1, borderColor: brand.lineStrong, borderRadius: 8, paddingHorizontal: 12, minHeight: 48, backgroundColor: brand.surface },
  empty: { fontFamily: font.regular, fontSize: 15, lineHeight: 21, color: brand.muted, backgroundColor: '#f4f4f5', borderRadius: 10, padding: 14 },
  list: { borderWidth: 1, borderColor: brand.line, borderRadius: 8 },
  divider: { borderTopWidth: 1, borderTopColor: brand.line },
  noteRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, padding: 12 },
  stampBtn: { backgroundColor: '#f4f4f5', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 4 },
  stampBtnText: { fontFamily: font.medium, fontSize: 13.5, color: brand.ink },
  iconBtn: { width: 34, height: 34, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  iconBtnBorder: { width: 42, height: 42, borderRadius: 8, borderWidth: 1, borderColor: brand.line, alignItems: 'center', justifyContent: 'center' },
  question: { borderWidth: 1, borderColor: brand.line, borderRadius: 8, padding: 14, gap: 4 },
  qHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' },
  status: { borderRadius: 6, paddingHorizontal: 8, paddingVertical: 2 },
  statusText: { fontFamily: font.bold, fontSize: 12 },
  qSubject: { fontFamily: font.bold, fontSize: 15.5, color: brand.ink, marginTop: 2 },
  answer: { marginTop: 8, padding: 12, borderRadius: 8, borderLeftWidth: 4, borderLeftColor: '#10b981', backgroundColor: 'rgba(236,253,245,0.7)', gap: 2 },
  answerBy: { fontFamily: font.medium, fontSize: 13.5, color: '#065f46' },
  fileRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 },
  fileIcon: { width: 40, height: 40, borderRadius: 8, borderWidth: 1, borderColor: brand.line, alignItems: 'center', justifyContent: 'center' },
  fileName: { fontFamily: font.medium, fontSize: 15.5, color: brand.ink },
  btn: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start', minHeight: 44, paddingHorizontal: 16, borderRadius: 8, backgroundColor: brand.accent },
  btnText: { fontFamily: font.bold, fontSize: 15, color: '#fff' },
});
