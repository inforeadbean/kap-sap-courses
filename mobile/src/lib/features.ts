/**
 * Feature switches. The app currently sells courses only, so the parts below are switched off.
 * Nothing was deleted: set a flag to `true` and that part comes back (tab, tiles, panes).
 * Keep this file in step with web/src/lib/features.ts and backend/config/features.php.
 */
export const FEATURES = {
  /** Live classes on Zoom: the raised Live classes tab, the LIVE Session pane in Courses, "My classes". */
  live: false,
  /** Homework: the Homework tab and screens. */
  homework: false,
  /** Attendance: the Attendance screen. */
  attendance: false,
  /** Fees: the Fees screen and the "due" badge. */
  fees: false,
} as const;
