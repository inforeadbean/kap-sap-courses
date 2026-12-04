import Link from "next/link";
import type { ReactNode } from "react";
import { brand } from "@/content/site";

export type LegalSection = { id: string; title: string; body: ReactNode };

/**
 * Plain, readable layout for the Privacy Policy and Terms pages: paper background, a title block,
 * a contents list and numbered sections. No motion, so the text is there for crawlers and Google's review.
 */
export function LegalPage({ eyebrow, title, intro, updated, sections }: { eyebrow: string; title: string; intro: ReactNode; updated: string; sections: LegalSection[] }) {
  return (
    <article className="bg-cream-50 pb-20 pt-32 text-ink-900 sm:pb-24 sm:pt-40">
      <div className="mx-auto max-w-3xl px-5 sm:px-8">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-bean-700">{eyebrow}</p>
        <h1 className="font-display mt-3 text-4xl font-bold tracking-tight text-ink-950 sm:text-5xl">{title}</h1>
        <p className="mt-3 text-sm text-ink-500">Last updated: {updated}</p>
        <div className="mt-6 space-y-4 text-[17px] leading-relaxed text-ink-700">{intro}</div>

        <nav aria-label="Contents" className="mt-10 rounded-2xl border border-ink-950/10 bg-white p-5 sm:p-6">
          <h2 className="text-sm font-semibold uppercase tracking-[0.15em] text-ink-500">Contents</h2>
          <ol className="mt-3 grid gap-x-6 gap-y-1.5 text-[15px] sm:grid-cols-2">
            {sections.map((s, i) => (
              <li key={s.id}>
                <a href={`#${s.id}`} className="text-ink-800 underline-offset-4 hover:text-bean-700 hover:underline">
                  {i + 1}. {s.title}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <div className="mt-12 space-y-12">
          {sections.map((s, i) => (
            <section key={s.id} id={s.id} className="scroll-mt-28">
              <h2 className="font-display text-2xl font-bold tracking-tight text-ink-950">
                <span className="text-bean-700">{i + 1}.</span> {s.title}
              </h2>
              <div className="legal-body mt-4 space-y-4 text-[17px] leading-relaxed text-ink-700 [&_a]:font-medium [&_a]:text-bean-700 [&_a]:underline [&_a]:underline-offset-4 [&_li]:pl-1 [&_strong]:text-ink-900 [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-6">
                {s.body}
              </div>
            </section>
          ))}
        </div>

        <div className="mt-14 flex flex-col gap-3 border-t border-ink-950/10 pt-8 text-[15px] text-ink-600 sm:flex-row sm:items-center sm:justify-between">
          <span>
            Questions? Write to <a href={`mailto:${brand.email}`} className="font-medium text-bean-700 underline underline-offset-4">{brand.email}</a>
          </span>
          <span className="flex gap-5">
            <Link href="/privacy" className="hover:text-bean-700">Privacy Policy</Link>
            <Link href="/terms" className="hover:text-bean-700">Terms of Service</Link>
          </span>
        </div>
      </div>
    </article>
  );
}
