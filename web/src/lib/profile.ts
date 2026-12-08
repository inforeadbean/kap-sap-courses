import { z } from "zod";
import type { User } from "./types";

/** States and union territories a student can pick (same list as backend/config/profile.php and the app). */
export const STATES = [
  "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh", "Goa", "Gujarat", "Haryana",
  "Himachal Pradesh", "Jharkhand", "Karnataka", "Kerala", "Madhya Pradesh", "Maharashtra", "Manipur",
  "Meghalaya", "Mizoram", "Nagaland", "Odisha", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana",
  "Tripura", "Uttar Pradesh", "Uttarakhand", "West Bengal",
  "Andaman and Nicobar Islands", "Chandigarh", "Dadra and Nagar Haveli and Daman and Diu", "Delhi",
  "Jammu and Kashmir", "Ladakh", "Lakshadweep", "Puducherry",
  "Outside India",
] as const;

/** Indian mobile: 10 digits starting 6-9, with or without +91 / 0 / spaces. Returns the 10 digits or null. */
export function tenDigits(raw: string): string | null {
  const m = raw.replace(/[\s\-()]/g, "").match(/^(?:\+?91|0)?([6-9]\d{9})$/);
  return m ? m[1] : null;
}

/** Field errors are keys into the `setup` dictionary, so they show in the student's language. */
export const detailsSchema = z.object({
  name: z.string().trim().min(2, "errName").max(80, "errName"),
  phone: z.string().trim().refine((v) => tenDigits(v) !== null, "errPhone"),
  email: z.email("errEmail").trim().toLowerCase().max(120, "errEmail"),
  city: z.string().trim().min(2, "errCity").max(60, "errCity"),
  state: z.enum(STATES, "errState"),
  lang: z.enum(["en", "hi"], "errLang"),
});
export type Details = z.infer<typeof detailsSchema>;
export type DetailsErrors = Partial<Record<keyof Details, string>>;

/** Same rule as User::needsProfile() in Laravel: students only, every field filled (the photo is optional). */
export function computeNeedsProfile(u: User): boolean {
  if (u.role !== "student") return false;
  return [u.name, u.phone, u.email, u.city, u.state, u.lang].some((v) => !v || !String(v).trim());
}

/** Photos are shrunk in the browser to this many pixels (longest side) before upload. */
export const PHOTO_MAX_PX = 640;
/** Upper limit for the (already shrunk) photo a server action accepts. */
export const PHOTO_MAX_BYTES = 2 * 1024 * 1024;
