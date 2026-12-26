import { type NextRequest, NextResponse } from "next/server";
import { API_URL, SESSION_COOKIE } from "@/lib/api/client";

/**
 * One piece of a lesson video on its way to Laravel (PUT /admin/uploads/{id}?offset=N, see
 * LessonAdminController). It passes through here because the Sanctum token sits in an httpOnly cookie the
 * browser script can't read. Pieces stay under 1 MB so nginx's default body limit lets them through.
 * Laravel checks the role and that the upload belongs to this admin.
 */
export async function PUT(req: NextRequest, ctx: RouteContext<"/admin/upload/[id]">) {
  const { id } = await ctx.params;
  const offset = req.nextUrl.searchParams.get("offset") ?? "";
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  if (!API_URL) return NextResponse.json({ message: "Video upload needs the live server (API_URL)." }, { status: 503 });
  if (!token) return NextResponse.json({ message: "Please sign in again." }, { status: 401 });
  if (!/^[A-Za-z0-9]{32}$/.test(id) || !/^\d{1,12}$/.test(offset)) return NextResponse.json({ message: "Bad request." }, { status: 400 });
  // Only this site's own pages may send pieces.
  const origin = req.headers.get("origin");
  if (origin && origin !== req.nextUrl.origin) return NextResponse.json({ message: "Forbidden." }, { status: 403 });

  const body = await req.arrayBuffer();
  const visitorIp = req.headers.get("x-real-ip");
  const res = await fetch(`${API_URL}/admin/uploads/${id}?offset=${offset}`, {
    method: "PUT",
    body,
    headers: {
      Accept: "application/json",
      "Content-Type": "application/octet-stream",
      Authorization: `Bearer ${token}`,
      ...(visitorIp ? { "X-Forwarded-For": visitorIp } : {}),
    },
    cache: "no-store",
  });
  const json = await res.json().catch(() => ({ message: `Upload failed (${res.status}).` }));
  return NextResponse.json(json, { status: res.status });
}
