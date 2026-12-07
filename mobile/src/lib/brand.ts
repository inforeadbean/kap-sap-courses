/**
 * App look. Set EXPO_PUBLIC_APP_LOOK in mobile/.env and restart `expo start`:
 * - "minimal" (default since Dec 7 2026, user: the app should match the student website): the website's
 *   "Minimal" portal look. Near-white page, white cards with one hairline border and no shadow, 12px corners,
 *   Inter, neutral grey icons, a white top bar and bottom menu; red only for the main button, progress bars and
 *   the active menu icon. Tokens match `.portal-easy` in web/src/app/globals.css.
 * - "kap" = Kitchen Auto Pilot red-black (Nov 28 2026 to Dec 7 2026): red-black gradient top bar, dark bottom menu.
 * - "royal" = Look 19 Royal Purple: purple and gold.
 * - "ocean" = Look 9 Ocean Blue: calm blue, plain tops, navy floating menu, Manrope.
 * The mockups for royal and ocean are in design/app-looks-22/index.html (look ids 19 and 9).
 */
export type AppLook = "minimal" | "kap" | "royal" | "ocean";
const raw = process.env.EXPO_PUBLIC_APP_LOOK;
export const APP_LOOK: AppLook = raw === "ocean" || raw === "royal" || raw === "kap" ? raw : "minimal";
export const isMinimal = APP_LOOK === "minimal";
/** Looks with a coloured band at the top of each page (kap and royal). Ocean and minimal have plain tops. */
export const isRoyal = APP_LOOK === "royal" || APP_LOOK === "kap";
export const isKap = APP_LOOK === "kap";

const OCEAN = {
  /** Main action, active state, links, progress bars */
  accent: '#2156d9',
  accentDark: '#163c9c',
  /** Light accent behind icons */
  tint: '#e6edfc',
  /** Watched part of a lesson bar */
  accentSoft: '#bcd0f6',
  /** Text, dark cards, tab bar */
  ink: '#0f1a2e',
  /** Page background */
  bg: '#f2f5fa',
  surface: '#ffffff',
  line: '#dfe5ef',
  lineStrong: '#c5cede',
  muted: '#5a6478',
  placeholder: '#98a1b3',
  /** Track behind bars, segmented controls, neutral pills */
  track: 'rgba(15,26,46,0.07)',
  ok: '#15803d',
  okBg: '#dcfce7',
  bad: '#b91c1c',
  badBg: '#fee2e2',
  warn: '#92400e',
  warnBg: '#fef3c7',
  /** Text on dark cards and the top band */
  onDark: '#ffffff',
  onDarkMuted: 'rgba(255,255,255,0.64)',
  /** Active tab pill and its icon */
  pill: '#2156d9',
  onPill: '#ffffff',
  /** Highlight word on the intro ("Auto Pilot") and soft highlight text */
  highlight: '#7ea4ff',
  highlightSoft: '#bcd0ff',
  /** Top band gradient (royal only uses it; ocean tops are plain) */
  band: ['#0f1a2e', '#13203a', '#163c9c'] as [string, string, string],
  /** "r,g,b" for see-through washes on the intro and welcome photos */
  rgb: { ink: '15,26,46', mid: '22,60,156', accent: '33,86,217' },
  /** Redbean logo red, only for the logo itself and the certificate paper */
  logoRed: '#e01426',
};

const ROYAL: typeof OCEAN = {
  accent: '#6d28d9',
  accentDark: '#4c1d95',
  tint: '#ede4fc',
  accentSoft: '#cdb6f5',
  ink: '#1c1430',
  bg: '#f6f3fb',
  surface: '#ffffff',
  line: '#e5def2',
  lineStrong: '#d3c8e6',
  muted: '#6c6384',
  placeholder: '#a39bb8',
  track: 'rgba(28,20,48,0.07)',
  ok: '#15803d',
  okBg: '#dcfce7',
  bad: '#b91c1c',
  badBg: '#fee2e2',
  warn: '#92400e',
  warnBg: '#fef3c7',
  onDark: '#f9f4e6',
  onDarkMuted: 'rgba(249,244,230,0.66)',
  pill: '#e8b84a',
  onPill: '#1c1430',
  highlight: '#e8b84a',
  highlightSoft: '#f3d89a',
  band: ['#2a1b52', '#1c1430', '#3d1c66'],
  rgb: { ink: '28,20,48', mid: '76,29,149', accent: '109,40,217' },
  logoRed: '#e01426',
};

/** Kitchen Auto Pilot: mostly black and warm grey; red only for the main action and the active state (user, Nov 28: first "too red", then "red-black with a light red gradient"). */
const KAP: typeof OCEAN = {
  accent: "#e01426",
  accentDark: "#9b0e1d",
  tint: "#f6eeef",
  accentSoft: "#e9c9cc",
  ink: "#0b0b0f",
  bg: "#f5f3f1",
  surface: "#ffffff",
  line: "#ebe6e3",
  lineStrong: "#d9d2cd",
  muted: "#66615f",
  placeholder: "#a29c98",
  track: "rgba(11,11,15,0.07)",
  ok: "#15803d",
  okBg: "#dcfce7",
  bad: "#b91c1c",
  badBg: "#fee2e2",
  warn: "#92400e",
  warnBg: "#fef3c7",
  onDark: "#ffffff",
  onDarkMuted: "rgba(255,255,255,0.68)",
  pill: "#e01426",
  onPill: "#ffffff",
  highlight: "#ff5f6c",
  highlightSoft: "#ff9aa2",
  band: ["#0b0b0f", "#220b11", "#6a1220"],
  rgb: { ink: "11,11,15", mid: "34,11,17", accent: "106,18,32" },
  logoRed: "#e01426",
};

/** The website's Minimal student portal (web globals.css `.portal-easy`). */
const MINIMAL: typeof OCEAN = {
  accent: "#d1242a",
  accentDark: "#b01b21",
  /** Grey square behind icons (Minimal has no coloured icon chips) */
  tint: "#f4f4f5",
  accentSoft: "#fbcdc9",
  ink: "#111113",
  bg: "#fafafa",
  surface: "#ffffff",
  line: "#e7e7ea",
  lineStrong: "#d4d4d8",
  muted: "#63636b",
  placeholder: "#a1a1aa",
  track: "#efeff1",
  ok: "#047857",
  okBg: "#ecfdf5",
  bad: "#b91c1c",
  badBg: "#fef2f2",
  warn: "#92400e",
  warnBg: "#fffbeb",
  onDark: "#ffffff",
  onDarkMuted: "rgba(255,255,255,0.72)",
  /** Active row in the bottom menu: light grey, dark word, red icon */
  pill: "#f1f1f3",
  onPill: "#111113",
  highlight: "#ee6b62",
  highlightSoft: "#f6a39c",
  band: ["#111113", "#18181b", "#27272a"],
  rgb: { ink: "17,17,19", mid: "39,39,42", accent: "209,36,42" },
  logoRed: "#e01426",
};

export const brand = isMinimal ? MINIMAL : isKap ? KAP : isRoyal ? ROYAL : OCEAN;

/** Grey for icons in the Minimal look (the website's ink-600); the other looks colour icons with the accent. */
export const iconTone = isMinimal ? "#52525b" : brand.accent;

/**
 * Font names loaded in app/_layout.tsx. Android cannot mix custom fonts with fontWeight, so use these names.
 * Minimal uses Inter like the website, one step lighter than the other looks (bold = 600, heavy = 700).
 */
export const font = isMinimal
  ? { regular: 'Inter_400Regular', medium: 'Inter_500Medium', semi: 'Inter_600SemiBold', bold: 'Inter_600SemiBold', heavy: 'Inter_700Bold' }
  : isRoyal
    ? { regular: 'Urbanist_400Regular', medium: 'Urbanist_500Medium', semi: 'Urbanist_600SemiBold', bold: 'Urbanist_700Bold', heavy: 'Urbanist_800ExtraBold' }
    : { regular: 'Manrope_400Regular', medium: 'Manrope_500Medium', semi: 'Manrope_600SemiBold', bold: 'Manrope_700Bold', heavy: 'Manrope_800ExtraBold' };
