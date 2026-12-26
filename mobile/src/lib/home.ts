import { Linking } from 'react-native';

import { confirm, notify } from '@/lib/notify';
import type { Dict } from './i18n';

/** The student's request for a locked course: waiting, approved, or not approved (with our team's reply). */
export type CourseAsk = { status: 'pending' | 'approved' | 'rejected' | 'revoked'; requestedAt: string; reply: string | null };

/** GET /home and GET /home/courses/{slug} (backend HomeController). */
export type FeaturedCourse = {
  slug: string;
  title: string;
  tagline: string | null;
  kind: 'program' | 'short';
  level: string | null;
  durationWeeks: number | null;
  coverUrl: string | null;
  lessons: number;
  modulesCount: number;
  /** Total video time of all lessons */
  durationSec: number;
  /** People learning it (batch students, or anyone who started a self-paced lesson) */
  learners: number;
  nextBatch: { name: string; startDate: string; seatsLeft: number } | null;
  /** The course is open for this student */
  owned: boolean;
  request: CourseAsk | null;
};

export type CourseDetails = FeaturedCourse & {
  description: string | null;
  learn: string[];
  includes: string[];
  audience: string[];
  modules: { title: string; lessons: number; weeks: string | null }[];
  coach: { name: string; title: string; photoUrl: string | null };
};

export type YouTubeVideo = { youtubeId: string; title: string; publishedAt: string; thumbnailUrl: string; url: string };
export type Testimonial = { name: string; line: string; youtubeId: string; length: string; thumbnailUrl: string; url: string };

export type HomeData = {
  featured: FeaturedCourse[];
  videos: YouTubeVideo[];
  testimonials: Testimonial[];
  story: { title: string; blurb: string; youtubeId: string | null; thumbnailUrl: string | null; url: string | null; photoUrl: string | null };
  channelUrl: string;
};

/** Where a course stands for this student: open, locked, waiting for our team, or not approved. */
export function accessOf(c: Pick<FeaturedCourse, 'owned' | 'request'>): 'open' | 'locked' | 'waiting' | 'refused' {
  if (c.owned) return 'open';
  return c.request?.status === 'pending' ? 'waiting' : c.request?.status === 'rejected' ? 'refused' : 'locked';
}

/** Opens a YouTube video in the YouTube app (or a new tab on the web). */
export function openVideo(url: string) {
  Linking.openURL(url).catch(() => notify('Could not open the video', 'Please check that YouTube is installed or try again.'));
}

/** Ask our team to open a locked course: one question, then the request goes to the admin panel. True when it was sent. */
export async function requestCourse(
  c: Pick<FeaturedCourse, 'slug' | 'title'>,
  post: <T>(path: string, method: 'POST', body?: unknown) => Promise<T>,
  words: Dict['courses'],
  note = '',
): Promise<boolean> {
  if (!(await confirm(words.askTitle(c.title), words.askBody, words.askYes, { no: words.cancel }))) return false;
  try {
    await post(`/home/courses/${encodeURIComponent(c.slug)}/request`, 'POST', { note: note.trim() || null });
    notify(words.requested, words.waitingBody);
    return true;
  } catch (e) {
    notify(words.askFailed, e instanceof Error ? e.message : '');
    return false;
  }
}
