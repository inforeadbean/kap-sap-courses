import type { Metadata, Viewport } from "next";
import { Geist_Mono, Instrument_Serif, Inter, Manrope, Noto_Sans_Devanagari, Poppins, Urbanist } from "next/font/google";
import { Toaster } from "sonner";
import { MotionProvider } from "@/components/motion/motion-provider";
import { ContentGuard } from "@/components/security/content-guard";
import { ACCENT_BOOT_SCRIPT } from "@/components/theme/accents";
import { SITE_LOOK } from "@/lib/site-look";
import "./globals.css";

// KAP look (default, same as the mobile app): Urbanist for text and headings. Classic: Inter for text, Poppins for
// headings (it also has Hindi letters). Ocean: Manrope for both.
// Noto Sans Devanagari covers Hindi text in both.
const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const manrope = Manrope({ variable: "--font-manrope", subsets: ["latin"], weight: ["400", "500", "600", "700", "800"] });
const urbanist = Urbanist({ variable: "--font-urbanist", subsets: ["latin"], weight: ["400", "500", "600", "700", "800"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
const poppins = Poppins({ variable: "--font-poppins", subsets: ["latin", "devanagari"], weight: ["500", "600", "700", "800"] });
const deva = Noto_Sans_Devanagari({ variable: "--font-deva", subsets: ["devanagari"], weight: ["400", "500", "600", "700"] });
const instrument = Instrument_Serif({ variable: "--font-instrument", subsets: ["latin"], weight: "400", style: ["normal", "italic"] });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
  title: {
    default: "Kitchen Auto Pilot · Contract food business courses with Bobby Singh",
    template: "%s · Kitchen Auto Pilot",
  },
  description:
    "Learn to build a profitable contract food business with Bobby Singh. The 52-week CGR Mastery Program covers corporate, hospital, institutional and industrial catering.",
  openGraph: { type: "website", siteName: "Kitchen Auto Pilot", locale: "en_IN" },
  // iPhone "Add to Home Screen": opens full screen with this name (see app/manifest.ts and /app).
  appleWebApp: { capable: true, title: "KAP", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: SITE_LOOK === "ocean" ? "#f2f5fa" : SITE_LOOK === "kap" ? "#f5f3f1" : "#fdfbf8" },
    { media: "(prefers-color-scheme: dark)", color: SITE_LOOK === "ocean" ? "#0f1a2e" : SITE_LOOK === "kap" ? "#0b0b0f" : "#07070a" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning: the boot script may add data-accent to <html> before React hydrates.
    <html lang="en-IN" data-look={SITE_LOOK} suppressHydrationWarning className={`${inter.variable} ${manrope.variable} ${urbanist.variable} ${geistMono.variable} ${poppins.variable} ${instrument.variable} ${deva.variable} antialiased`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: ACCENT_BOOT_SCRIPT }} />
      </head>
      <body className="min-h-dvh">
        <MotionProvider>{children}</MotionProvider>
        <ContentGuard />
        <Toaster position="top-center" richColors closeButton />
      </body>
    </html>
  );
}
