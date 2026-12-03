import Link from "next/link";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/**
 * Public-site button: a 10px-radius rectangle, no glow, no sheen (see the Dec 3 art direction in CLAUDE.md).
 * primary = solid red · outline = ink outline on paper · outlineLight = white outline on dark · light = white on dark.
 */
const VARIANTS = {
  primary: "bg-bean-600 text-white hover:bg-bean-700 focus-visible:ring-bean-600",
  outline: "border border-ink-950/80 text-ink-950 hover:bg-ink-950 hover:text-cream-50 focus-visible:ring-ink-950",
  outlineLight: "border border-white/40 text-white hover:bg-white hover:text-ink-950 focus-visible:ring-white",
  light: "bg-white text-ink-950 hover:bg-cream-100 focus-visible:ring-white",
} as const;

const SIZES = {
  md: "h-11 gap-2 px-5 text-[15px]",
  lg: "h-14 gap-3 px-6 text-base",
} as const;

export function mkButtonClass(variant: keyof typeof VARIANTS = "primary", size: keyof typeof SIZES = "lg", className?: string) {
  return cn(
    "group inline-flex items-center justify-center whitespace-nowrap rounded-[10px] font-semibold transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-transparent [&_svg]:size-5 [&_svg]:shrink-0",
    VARIANTS[variant],
    SIZES[size],
    className,
  );
}

export function MkButton({
  variant = "primary",
  size = "lg",
  className,
  ...props
}: ComponentProps<typeof Link> & { variant?: keyof typeof VARIANTS; size?: keyof typeof SIZES }) {
  return <Link className={mkButtonClass(variant, size, className)} {...props} />;
}
