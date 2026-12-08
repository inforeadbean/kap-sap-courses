import { cn } from "@/lib/utils";

/**
 * Profile photo, or the Red Bean logo until the student adds one (Dec 8, same as the app; no initials, no white
 * circle behind it). `onDark` (the red profile card) puts the logo on a white circle, as the word "red" in the logo
 * would vanish on red. Plain <img>: photos come from the API host (or a data URL in mock mode).
 */
export function Avatar({ name, src, className, onDark }: { name: string; src?: string | null; className?: string; textClassName?: string; onDark?: boolean }) {
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt="" className={cn("shrink-0 rounded-full object-cover", className)} />;
  }
  return (
    <span aria-label={name} role="img" className={cn("grid shrink-0 place-items-center rounded-full", className, onDark ? "!bg-white" : "!border-0 !bg-transparent !shadow-none")}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/redbean-logo.png" alt="" className={cn("-translate-y-[6%] object-contain", onDark ? "size-[82%]" : "size-full")} />
    </span>
  );
}
