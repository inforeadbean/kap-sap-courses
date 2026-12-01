import { Linking } from 'react-native';

import { rupees } from '@/lib/format';
import { confirm, notify } from '@/lib/notify';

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
  /** Whole rupees before GST; null = price on request. */
  price: number | null;
  mrp: number | null;
  gst: number;
  total: number | null;
  nextBatch: { name: string; startDate: string; seatsLeft: number } | null;
  owned: boolean;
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

/** "₹1,50,000 + GST" */
export function priceLine(c: Pick<FeaturedCourse, 'price'>): string {
  return c.price ? `${rupees(c.price)} + GST` : 'Price on request';
}

/** Opens a YouTube video in the YouTube app (or a new tab on the web). */
export function openVideo(url: string) {
  Linking.openURL(url).catch(() => notify('Could not open the video', 'Please check that YouTube is installed or try again.'));
}

/**
 * Buy now. Card payments are not in the app yet, so this asks once, tells the team (a lead) and says a secure
 * payment link will come on WhatsApp. When Razorpay checkout is built, it opens from here.
 */
export async function buyCourse(c: Pick<FeaturedCourse, 'slug' | 'title' | 'total'>, post: <T>(path: string, method: 'POST') => Promise<T>) {
  const ok = await confirm(
    `Buy ${c.title}?`,
    `${c.total ? `Total ${rupees(c.total)} including 18% GST. ` : ''}Our team will call you and send a secure payment link on WhatsApp.`,
    'Yes, buy now',
  );
  if (!ok) return;
  try {
    const r = await post<{ message: string }>(`/home/courses/${encodeURIComponent(c.slug)}/buy`, 'POST');
    notify('Request sent', r.message);
  } catch (e) {
    notify('Could not send', e instanceof Error ? e.message : 'Please try again.');
  }
}
