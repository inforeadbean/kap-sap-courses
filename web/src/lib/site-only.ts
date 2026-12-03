/**
 * Website-only launch switch. With NEXT_PUBLIC_SITE_ONLY=true (set on the live server while the Laravel
 * backend is not deployed yet) the student portal and admin console are closed: /login, /register,
 * /student/* and /admin/* redirect to the home page and the "Student login" links are hidden. Without the
 * backend those pages would run on demo data with the fixed dev code, so they must never be public.
 * Inlined at build time, so it works in the proxy, server components and client components alike.
 */
export const SITE_ONLY = process.env.NEXT_PUBLIC_SITE_ONLY === "true";
