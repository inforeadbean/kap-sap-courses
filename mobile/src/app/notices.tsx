import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { TabPage } from '@/components/kap';
import { Async, PageTitle, Pill, ShowMore } from '@/components/ui';
import { brand, font } from '@/lib/brand';
import { useFmt, useT } from '@/lib/i18n';
import type { Announcement } from '@/lib/types';
import { useApi } from '@/lib/use-api';

const STEP = 4;

/** Notices from the team (the bell in the top bar), important ones first, 4 at a time like the website's Home. */
export default function Notices() {
  const { t } = useT();
  const { fmtDate } = useFmt();
  const news = useApi<Announcement[]>('/my/announcements');
  const [limit, setLimit] = useState(STEP);
  const list = [...(news.data ?? [])].sort((a, b) => Number(b.pinned) - Number(a.pinned));
  return (
    <TabPage back onRefresh={news.reload}>
      <PageTitle title={t.home.announcements} sub={t.profile.noticesSub} />
      <Async loading={news.loading} error={news.error} onRetry={news.reload}>
        {list.length === 0 ? <Text style={styles.none}>{t.home.noNotices}</Text> : null}
        {list.slice(0, limit).map((a) => (
          <View key={a.id} style={[styles.card, a.pinned && styles.pinned]}>
            {a.pinned ? <Pill label={t.home.pinned} tone="warn" /> : null}
            <Text style={styles.title}>{a.title}</Text>
            <Text style={styles.body}>{a.body}</Text>
            <Text style={styles.date}>{fmtDate(a.createdAt)}</Text>
          </View>
        ))}
        <ShowMore shown={limit} total={list.length} step={STEP} onChange={setLimit} moreLabel={t.common.showMore} lessLabel={t.common.showLess} />
      </Async>
    </TabPage>
  );
}

const styles = StyleSheet.create({
  none: { fontFamily: font.regular, fontSize: 16, color: brand.muted, textAlign: 'center', padding: 28, borderWidth: 1, borderStyle: 'dashed', borderColor: brand.lineStrong, borderRadius: 12 },
  card: { backgroundColor: brand.surface, borderRadius: 12, borderWidth: 1, borderColor: brand.line, padding: 16, gap: 6 },
  pinned: { borderColor: brand.lineStrong, borderLeftWidth: 3, borderLeftColor: brand.accent },
  title: { fontFamily: font.bold, fontSize: 17, color: brand.ink },
  body: { fontFamily: font.regular, fontSize: 15.5, lineHeight: 22, color: brand.muted },
  date: { fontFamily: font.regular, fontSize: 13, color: brand.placeholder },
});
