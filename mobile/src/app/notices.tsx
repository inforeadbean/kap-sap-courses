import { StyleSheet, Text } from 'react-native';

import { Async, Card, Empty, Pill, Screen } from '@/components/ui';
import { brand, font } from '@/lib/brand';
import { day } from '@/lib/format';
import type { Announcement } from '@/lib/types';
import { useApi } from '@/lib/use-api';

/** Notices from the team (the bell in the top bar). */
export default function Notices() {
  const news = useApi<Announcement[]>('/my/announcements');
  return (
    <Screen title="Notices" subtitle="Updates from our team about classes and the program." back onRefresh={news.reload}>
      <Async loading={news.loading} error={news.error} onRetry={news.reload}>
        {(news.data ?? []).length === 0 ? <Empty icon="notifications-outline" title="No notices" detail="Updates from the team will show here." /> : null}
        {(news.data ?? []).map((a) => (
          <Card key={a.id} style={a.pinned ? styles.pinned : undefined}>
            {a.pinned ? <Pill label="Important" tone="warn" /> : null}
            <Text style={styles.title}>{a.title}</Text>
            <Text style={styles.body}>{a.body}</Text>
            <Text style={styles.date}>{day(a.createdAt)}</Text>
          </Card>
        ))}
      </Async>
    </Screen>
  );
}

const styles = StyleSheet.create({
  pinned: { borderWidth: 1.5, borderColor: brand.accent },
  title: { fontFamily: font.bold, fontSize: 17, color: brand.ink },
  body: { fontFamily: font.medium, fontSize: 15.5, lineHeight: 22, color: brand.muted },
  date: { fontFamily: font.medium, fontSize: 12.5, color: brand.placeholder },
});
