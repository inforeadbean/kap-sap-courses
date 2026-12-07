import { router, useLocalSearchParams } from 'expo-router';

import { CoursePage } from '@/components/course-page';
import { TabPage } from '@/components/kap';
import { Async, Button, Empty } from '@/components/ui';
import { summarize, useMyCourses } from '@/lib/courses';
import { useT } from '@/lib/i18n';

/** One of my courses as the website's watch page (components/course-page.tsx). */
export default function CourseScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { t } = useT();
  const mine = useMyCourses();
  const course = mine.courses.find((c) => c.slug === slug);

  return (
    <TabPage back onRefresh={mine.reload}>
      <Async loading={mine.loading} error={mine.error} onRetry={mine.reload}>
        {course ? (
          <CoursePage mine={summarize(course)} />
        ) : (
          <>
            {/* Not one of my courses (not bought, or no batch yet): its details page has the price and Buy now. */}
            <Empty icon="school-outline" title={t.learn.noCourses} />
            <Button label={t.courses.viewDetails} variant="quiet" onPress={() => router.replace(`/course-info/${slug}`)} />
          </>
        )}
      </Async>
    </TabPage>
  );
}
