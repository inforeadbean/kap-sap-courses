import Link from "next/link";
import { cacheLife } from "next/cache";
import { Logo } from "@/components/ui/logo";
import { SocialLinks } from "@/components/marketing/social-links";
import { brand, nav } from "@/content/site";
import { SITE_ONLY } from "@/lib/site-only";

export function Footer() {
  return (
    <footer className="bg-ink-950 pt-14 text-white sm:pt-16">
      <div className="mx-auto grid max-w-7xl grid-cols-2 gap-x-6 gap-y-12 px-5 sm:px-8 md:grid-cols-[1.5fr_1fr_1fr]">
        <div className="col-span-2 md:col-span-1">
          <Logo dark imgClassName="h-20" />
          <p className="mt-5 max-w-sm text-sm leading-relaxed text-white/55">
            {brand.tagline}. A {brand.company} initiative led by {brand.coach}.
          </p>
          <h4 className="mt-7 text-xs font-medium uppercase tracking-[0.2em] text-white/40">Follow us</h4>
          <SocialLinks className="mt-3" />
        </div>
        <div>
          <h4 className="text-xs font-medium uppercase tracking-[0.2em] text-white/40">Explore</h4>
          <ul className="mt-4 space-y-2.5 text-sm">
            {nav.map((n) => (
              <li key={n.href}>
                <Link href={n.href} className="text-white/70 transition-colors hover:text-white">
                  {n.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h4 className="text-xs font-medium uppercase tracking-[0.2em] text-white/40">Academy</h4>
          <ul className="mt-4 space-y-2.5 text-sm">
            <li><Link href="/programs/cgr-mastery" className="text-white/70 hover:text-white">CGR Mastery Program</Link></li>
            <li><Link href="/apply" className="text-white/70 hover:text-white">Apply for workshop</Link></li>
            {!SITE_ONLY && <li><Link href="/login" className="text-white/70 hover:text-white">Student login</Link></li>}
            <li><a href={`mailto:${brand.email}`} className="break-all text-white/70 hover:text-white">{brand.email}</a></li>
          </ul>
        </div>
      </div>

      <div className="mt-14 border-t border-white/10 sm:mt-16">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-5 sm:px-8 py-6 text-xs text-white/40 sm:flex-row">
          <span>© <Year /> {brand.company}. All rights reserved.</span>
          <span className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1">
            <Link href="/app" className="hover:text-white">Get the app</Link>
            <Link href="/privacy" className="hover:text-white">Privacy Policy</Link>
            <Link href="/terms" className="hover:text-white">Terms of Service</Link>
            <Link href="/delete-account" className="hover:text-white">Delete account</Link>
            <span>Made in India</span>
          </span>
        </div>
      </div>
    </footer>
  );
}

async function Year() {
  "use cache";
  cacheLife("days");
  return <>{new Date().getFullYear()}</>;
}
