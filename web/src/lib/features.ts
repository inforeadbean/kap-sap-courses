/**
 * Feature switches. The app currently sells courses only, so the parts below are switched off.
 * Nothing was deleted: set a flag to `true` and that part comes back (menu entry, page, cards).
 * Keep this file in step with mobile/src/lib/features.ts and backend/config/features.php.
 */
export const FEATURES = {
  /** Live classes on Zoom: schedule, class lobby, recordings, "Classes (Zoom)" in admin. On since Dec 8 (the team pastes the Zoom link). */
  live: true,
  /** Homework: student Assignments page and the admin Assignments page. */
  homework: false,
  /** Attendance: the student Attendance page and the attendance numbers. */
  attendance: false,
  /** Fees: student Payments page, instalments, admin Payments and the money numbers. */
  fees: false,
} as const;

export type FeatureKey = keyof typeof FEATURES;

/** Pages call this first: a switched-off feature answers 404 like a page that does not exist. */
export const isOn = (k: FeatureKey | undefined) => !k || FEATURES[k];
