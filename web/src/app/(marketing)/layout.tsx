import { Schibsted_Grotesk } from "next/font/google";
import { Navbar } from "@/components/marketing/navbar";
import { Footer } from "@/components/marketing/footer";
import { ScrollProgress, SmoothScroll } from "@/components/motion/primitives";

// One newspaper-style grotesk for the whole public site: headings and text.
const schibsted = Schibsted_Grotesk({ variable: "--font-schibsted", subsets: ["latin"], weight: ["400", "500", "600", "700", "800"] });

export default function MarketingLayout({ children }: LayoutProps<"/">) {
  return (
    <div className={`mk ${schibsted.variable}`}>
      <SmoothScroll>
        <ScrollProgress />
        <Navbar />
        <main>{children}</main>
        <Footer />
      </SmoothScroll>
    </div>
  );
}
