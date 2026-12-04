"use server";

import { appendFile, mkdir } from "node:fs/promises";
import { dirname } from "node:path";
import { z } from "zod";
import { ApiError, apiFetch, isMock } from "../api/client";
import type { ActionResult, LeadInput } from "../types";
import { parseIdentifier } from "../utils";
import { leadSchema } from "../schemas";

export async function submitLead(input: LeadInput): Promise<ActionResult> {
  const parsed = leadSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Please fix the highlighted fields.", fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }

  if (isMock) {
    // No backend yet (website-only launch): keep every lead as one JSON line in LEADS_FILE on the server,
    // so nothing is lost; import them into Laravel when the backend goes live.
    const file = process.env.LEADS_FILE;
    if (file) {
      try {
        await mkdir(dirname(file), { recursive: true });
        await appendFile(file, JSON.stringify({ at: new Date().toISOString(), ...parsed.data, phone: parseIdentifier(parsed.data.phone)?.value ?? parsed.data.phone }) + "\n", "utf8");
      } catch (e) {
        console.error("[lead] could not save", e);
        return { ok: false, error: "Something went wrong. Please try again or WhatsApp us." };
      }
    }
    console.info("[lead] received", parsed.data.name);
    return { ok: true };
  }

  try {
    await apiFetch("/leads", {
      method: "POST",
      auth: false,
      body: JSON.stringify({
        name: parsed.data.name,
        email: parsed.data.email,
        phone: parseIdentifier(parsed.data.phone)!.value,
        business_goals: parsed.data.businessGoals,
        source: parsed.data.source ?? "website",
      }),
    });
    return { ok: true };
  } catch (e) {
    if (e instanceof ApiError && e.fieldErrors) return { ok: false, error: e.message, fieldErrors: e.fieldErrors };
    return { ok: false, error: "Something went wrong. Please try again or WhatsApp us." };
  }
}
