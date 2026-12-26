import { NextResponse } from "next/server";
import { apiFetch, isMock } from "@/lib/api/client";

/** How many notifications are new. The bell asks here because the sign-in token sits in an httpOnly cookie. */
export async function GET() {
  if (isMock) return NextResponse.json({ count: 0 });
  const res = await apiFetch<{ count: number }>("/my/notices/unread").catch(() => ({ count: 0 }));
  return NextResponse.json(res, { headers: { "Cache-Control": "no-store" } });
}
