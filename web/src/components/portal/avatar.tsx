import { cn, initials } from "@/lib/utils";

/**
 * Profile photo, or the initials when there is none. Plain <img>: photos come from the API host
 * (or a data URL in mock mode), which next/image is not set up for.
 */
export function Avatar({ name, src, className, textClassName }: { name: string; src?: string | null; className?: string; textClassName?: string }) {
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt="" className={cn("shrink-0 rounded-full object-cover", className)} />;
  }
  return <span className={cn("grid shrink-0 place-items-center rounded-full font-semibold", className, textClassName)}>{initials(name)}</span>;
}
