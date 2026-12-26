"use server";

import { z } from "zod";
import { ApiError, apiFetch, isMock } from "../api/client";
import { requireRole } from "../api/data";
import type { ActionResult, ProgramModule } from "../types";

/**
 * Admin → Course content: lessons and their videos (Laravel LessonAdminController). The video bytes go
 * through the route handler app/admin/upload/[id]/route.ts in 1 MB pieces; these actions start, finish and
 * cancel an upload and edit or remove a lesson. Every call answers with the course's module list.
 */

const STAFF = ["super_admin", "admin"] as const;
const LIVE_ONLY = "Video upload needs the live server (API_URL).";

async function call<T>(path: string, method: "POST" | "PATCH" | "DELETE", body?: unknown, fail = "Couldn't save. Please try again."): Promise<ActionResult<T>> {
  try {
    const data = await apiFetch<T>(path, { method, body: body === undefined ? undefined : JSON.stringify(body) });
    return { ok: true, data } as ActionResult<T>;
  } catch (e) {
    if (e instanceof ApiError && (e.status === 422 || e.status === 404)) {
      return { ok: false, error: Object.values(e.fieldErrors ?? {})[0]?.[0] ?? e.message };
    }
    return { ok: false, error: fail };
  }
}

const startSchema = z
  .object({
    lessonId: z.number().int().positive().optional(),
    moduleId: z.number().int().positive().optional(),
    title: z.string().trim().max(160).optional(),
    week: z.number().int().min(1).max(520).nullable().optional(),
    isPreview: z.boolean().optional(),
    fileName: z.string().trim().min(1).max(240),
    size: z.number().int().positive(),
    durationSec: z.number().int().min(1, "Couldn't read the video length. Is it an MP4 file?").max(86_400),
  })
  .refine((v) => v.lessonId || v.moduleId, "Choose a part of the course.")
  .refine((v) => v.lessonId || (v.title?.length ?? 0) >= 3, "Give the lesson a title (3+ letters).");

export async function startLessonUpload(input: z.input<typeof startSchema>): Promise<ActionResult<{ uploadId: string; chunkSize: number }>> {
  await requireRole([...STAFF]);
  const parsed = startSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Please check the form." };
  if (isMock) return { ok: false, error: LIVE_ONLY };
  return call("/admin/uploads", "POST", parsed.data, "Couldn't start the upload.");
}

const uploadId = z.string().regex(/^[A-Za-z0-9]{32}$/);

export async function finishLessonUpload(id: string): Promise<ActionResult<ProgramModule[]>> {
  await requireRole([...STAFF]);
  if (!uploadId.safeParse(id).success) return { ok: false, error: "Bad upload." };
  if (isMock) return { ok: false, error: LIVE_ONLY };
  return call(`/admin/uploads/${id}/finish`, "POST", undefined, "Couldn't save the video. Please try again.");
}

export async function cancelLessonUpload(id: string): Promise<ActionResult> {
  await requireRole([...STAFF]);
  if (!uploadId.safeParse(id).success || isMock) return { ok: true };
  await apiFetch(`/admin/uploads/${id}`, { method: "DELETE" }).catch(() => undefined);
  return { ok: true };
}

const editSchema = z.object({
  title: z.string().trim().min(3, "Give the lesson a title (3+ letters).").max(160),
  week: z.number().int().min(1).max(520).nullable(),
  isPreview: z.boolean(),
  moduleId: z.number().int().positive(),
});

export async function updateLessonDetails(id: number, input: z.input<typeof editSchema>): Promise<ActionResult<ProgramModule[]>> {
  await requireRole([...STAFF]);
  const parsed = editSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Please check the form." };
  if (!Number.isInteger(id) || id <= 0) return { ok: false, error: "Bad lesson." };
  if (isMock) return { ok: false, error: LIVE_ONLY };
  return call(`/admin/lessons/${id}`, "PATCH", parsed.data);
}

export async function deleteLesson(id: number): Promise<ActionResult<ProgramModule[]>> {
  await requireRole([...STAFF]);
  if (!Number.isInteger(id) || id <= 0) return { ok: false, error: "Bad lesson." };
  if (isMock) return { ok: false, error: LIVE_ONLY };
  return call(`/admin/lessons/${id}`, "DELETE", undefined, "Couldn't delete the lesson.");
}
