/** Where a notification leads on the website (`link` from Laravel App\Services\Notices), or null. */
export function noticeHref(link: string | null | undefined): string | null {
  const [kind, id] = (link ?? "").split(":");
  const e = id ? encodeURIComponent(id) : "";
  if (kind === "course" && e) return `/student/learn?course=${e}`;
  if (kind === "course-info" && e) return `/student/courses/${e}`;
  if (kind === "lesson" && e) return `/student/learn/${e}`;
  if (kind === "classes") return "/student/schedule";
  if (kind === "doubts") return "/student/doubts";
  if (kind === "admin-requests") return "/admin/requests";
  if (kind === "admin-doubts") return "/admin/doubts";
  return null;
}
