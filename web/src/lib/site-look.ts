/**
 * Which design the whole website uses. Set SITE_LOOK in web/.env.local and restart the server:
 * - "kap"     = Kitchen Auto Pilot red-black, the same look as the mobile app (default since Nov 30 2026):
 *               the classic shapes (dark red-black page band, dark menu with a red pill) with the app colours
 *               (ink #0b0b0f, page #f5f3f1, band #0b0b0f to #220b11) and the app font Urbanist
 * - "classic" = the earlier Redbean red and black design (Poppins + Inter)
 * - "ocean"   = Look 9 Ocean Blue (navy, blue accent, Manrope, plain page tops)
 * The CSS lives in app/globals.css (html[data-look] and the ocean: / classic: variants; kap uses classic shapes).
 */
export type SiteLook = "kap" | "classic" | "ocean";
const raw = process.env.SITE_LOOK;
export const SITE_LOOK: SiteLook = raw === "classic" || raw === "ocean" ? raw : "kap";
