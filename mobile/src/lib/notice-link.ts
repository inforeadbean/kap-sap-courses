import type { Href } from 'expo-router';

import type { IconName } from '@/components/icon';

/** Where a notification leads (`link` from Laravel App\Services\Notices), or null when there is nothing to open. */
export function noticeHref(link: string | null | undefined): Href | null {
  const [kind, id] = (link ?? '').split(':');
  if (kind === 'course' && id) return { pathname: '/course/[slug]', params: { slug: id } };
  if (kind === 'course-info' && id) return { pathname: '/course-info/[slug]', params: { slug: id } };
  if (kind === 'lesson' && id) return { pathname: '/lesson/[id]', params: { id } };
  if (kind === 'classes') return '/classes';
  if (kind === 'doubts') return '/doubts';
  return null; // the team's own notices (admin-…) are handled on the website
}

export function noticeIcon(link: string | null | undefined): IconName {
  const kind = (link ?? '').split(':')[0];
  if (kind === 'course') return 'lock-open-outline';
  if (kind === 'course-info') return 'lock-closed-outline';
  if (kind === 'lesson') return 'play-circle-outline';
  if (kind === 'classes') return 'videocam-outline';
  if (kind === 'doubts' || kind === 'admin-doubts') return 'chatbubble-ellipses-outline';
  return 'megaphone-outline';
}
