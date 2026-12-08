import "server-only";
import { cookies, headers as requestHeaders } from "next/headers";

/**
 * Backend-for-frontend client. The Sanctum token lives in an httpOnly cookie and is only
 * ever attached server-side, so client JS can't read it.
 *
 * Set API_URL (e.g. http://localhost:8000/api/v1) to talk to Laravel; leave it unset to
 * run the portal on mock data.
 */
export const API_URL = process.env.API_URL?.replace(/\/$/, "") || null;
export const isMock = !API_URL;
export const SESSION_COOKIE = "rb_session";

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public fieldErrors?: Record<string, string[]>,
  ) {
    super(message);
  }
}

/**
 * Paths are often built from server-action arguments (`/admin/leads/${id}`), and those come from the
 * browser. fetch() folds "." and ".." segments (also when written %2e), so an id like "../students"
 * would send the call to another endpoint with the signed-in token. Refuse such paths.
 */
function assertSafePath(path: string) {
  let decoded = path.split(/[?#]/)[0];
  try {
    decoded = decodeURIComponent(decoded);
  } catch {
    throw new ApiError("Bad request.", 400);
  }
  if (!path.startsWith("/") || decoded.includes("\\") || decoded.split("/").some((seg) => seg === "." || seg === "..")) {
    throw new ApiError("Bad request.", 400);
  }
}

export async function getToken() {
  return (await cookies()).get(SESSION_COOKIE)?.value ?? null;
}

export async function apiFetch<T>(
  path: string,
  init: RequestInit & { auth?: boolean } = {},
): Promise<T> {
  if (!API_URL) throw new Error("apiFetch called in mock mode");
  assertSafePath(path);
  const { auth = true, headers, ...rest } = init;
  const token = auth ? await getToken() : null;
  // nginx puts the visitor's address in X-Real-IP. Pass it on so Laravel's per-IP login limits
  // count each visitor, not this server (Laravel believes it only from TRUSTED_PROXIES).
  const visitorIp = (await requestHeaders()).get("x-real-ip");

  const res = await fetch(`${API_URL}${path}`, {
    ...rest,
    headers: {
      Accept: "application/json",
      // FormData (photo uploads) sets its own multipart Content-Type with the boundary.
      ...(rest.body && !(rest.body instanceof FormData) ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(visitorIp ? { "X-Forwarded-For": visitorIp } : {}),
      ...headers,
    },
    cache: "no-store",
  });

  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as {
      message?: string;
      errors?: Record<string, string[]>;
    };
    throw new ApiError(body.message ?? `Request failed (${res.status})`, res.status, body.errors);
  }
  if (res.status === 204) return undefined as T;
  const json = (await res.json()) as { data?: T } & T;
  // Laravel API Resources wrap payloads in { data }. A present-but-null data (e.g. no billing profile yet) stays null.
  return ("data" in json ? json.data : json) as T;
}
