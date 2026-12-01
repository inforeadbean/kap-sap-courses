/**
 * Thumbnail photos for class and lesson cards (photo on the left, details on the right).
 * Classes and lessons have no picture of their own yet, so each one gets a bundled photo picked from its id or
 * position: the same item always shows the same photo, and neighbours look different.
 * Mentorship is always MD Sir's portrait; webinars show him teaching a hall.
 */
import type { ClassSession } from '@/lib/types';

const MD = require('../../assets/photos/md-bobby-singh.webp');
const MD_TEACHING = require('../../assets/photos/md-training.webp');

/** Kitchen and business photos, in an order where neighbours differ. */
const PHOTOS = [
  require('../../assets/photos/course-kap.webp'),
  require('../../assets/photos/sector-hospitals.webp'),
  require('../../assets/photos/course-sap.webp'),
  require('../../assets/photos/sector-corporate.webp'),
  MD_TEACHING,
  require('../../assets/photos/sector-industries.webp'),
  require('../../assets/photos/canteens-collage.webp'),
  require('../../assets/photos/sector-institutions.webp'),
];

export function classPhoto(s: Pick<ClassSession, 'id' | 'type'>): number {
  if (s.type === 'mentorship') return MD;
  if (s.type === 'webinar') return MD_TEACHING;
  return PHOTOS[Math.abs(s.id) % PHOTOS.length]!;
}

/** `n` = the lesson's position in the whole course (0, 1, 2…). */
export function lessonPhoto(n: number): number {
  return PHOTOS[Math.abs(n) % PHOTOS.length]!;
}
