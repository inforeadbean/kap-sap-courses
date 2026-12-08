"use server";

import { z } from "zod";
import { ApiError, apiFetch, isMock } from "../api/client";
import { getCurrentUser } from "../api/data";
import { store } from "../api/mock-store";
import { detailsSchema, PHOTO_MAX_BYTES, tenDigits, type Details, type DetailsErrors } from "../profile";
import type { User } from "../types";

/**
 * "Complete your profile". Errors come back as keys of the `setup` dictionary (errName, errPhone…) or, for
 * messages from Laravel (number already used, sign-in can't change), as the server's own sentence.
 */
type SaveResult = { ok: true; user: User } | { ok: false; error: string; fields?: DetailsErrors };

const FIELDS = ["name", "phone", "email", "city", "state", "lang"] as const;

export async function saveDetails(input: Details): Promise<SaveResult> {
  const me = await getCurrentUser();
  if (!me) return { ok: false, error: "errSignedOut" };

  // A proven number / email is the sign-in: the form shows it read-only and we keep the stored value.
  const lockedPhone = me.phoneVerified && me.phone ? me.phone : null;
  const lockedEmail = me.emailVerified && me.email ? me.email : null;
  const schema = detailsSchema.extend({
    phone: lockedPhone ? z.string() : detailsSchema.shape.phone,
    email: lockedEmail ? z.string() : detailsSchema.shape.email,
  });
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    const fields: DetailsErrors = {};
    for (const issue of parsed.error.issues) {
      const k = issue.path[0] as keyof Details;
      fields[k] ??= issue.message;
    }
    return { ok: false, error: "errCheck", fields };
  }
  const d = { ...parsed.data, phone: lockedPhone ?? `+91${tenDigits(parsed.data.phone)}`, email: lockedEmail ?? parsed.data.email };

  let user: User;
  if (isMock) {
    store.profiles.set(me.id, { ...store.profiles.get(me.id), ...d });
    user = { ...me, ...store.profiles.get(me.id), needsProfile: false };
  } else {
    try {
      user = await apiFetch<User>("/my/details", { method: "PUT", body: JSON.stringify(d) });
    } catch (e) {
      if (e instanceof ApiError && e.status === 422 && e.fieldErrors) {
        const fields: DetailsErrors = {};
        for (const k of FIELDS) if (e.fieldErrors[k]?.[0]) fields[k] = e.fieldErrors[k][0];
        return { ok: false, error: "errCheck", fields };
      }
      return { ok: false, error: "errSave" };
    }
  }

  // The page switches the language cookie itself (LangProvider.setLang); setting it here would refresh the
  // page mid-flow.
  return { ok: true, user };
}

/** The photo arrives already shrunk in the browser (PHOTO_MAX_PX), as a JPEG/PNG/WebP file in field "photo". */
export async function uploadPhoto(form: FormData): Promise<SaveResult> {
  const me = await getCurrentUser();
  if (!me) return { ok: false, error: "errSignedOut" };
  const file = form.get("photo");
  if (!(file instanceof File) || !["image/jpeg", "image/png", "image/webp"].includes(file.type)) return { ok: false, error: "errPhotoType" };
  if (file.size > PHOTO_MAX_BYTES) return { ok: false, error: "errPhotoSize" };

  if (isMock) {
    const avatar = `data:${file.type};base64,${Buffer.from(await file.arrayBuffer()).toString("base64")}`;
    store.profiles.set(me.id, { ...store.profiles.get(me.id), avatar });
    return { ok: true, user: { ...me, avatar } };
  }
  try {
    const body = new FormData();
    body.set("photo", file, file.name || "photo.jpg");
    return { ok: true, user: await apiFetch<User>("/my/photo", { method: "POST", body }) };
  } catch (e) {
    if (e instanceof ApiError && e.status === 422) return { ok: false, error: e.fieldErrors?.photo?.[0] ?? "errPhotoType" };
    if (e instanceof ApiError && e.status === 429) return { ok: false, error: "errTooMany" };
    return { ok: false, error: "errSave" };
  }
}

export async function removePhoto(): Promise<SaveResult> {
  const me = await getCurrentUser();
  if (!me) return { ok: false, error: "errSignedOut" };
  if (isMock) {
    store.profiles.set(me.id, { ...store.profiles.get(me.id), avatar: null });
    return { ok: true, user: { ...me, avatar: null } };
  }
  try {
    return { ok: true, user: await apiFetch<User>("/my/photo", { method: "DELETE" }) };
  } catch {
    return { ok: false, error: "errSave" };
  }
}
