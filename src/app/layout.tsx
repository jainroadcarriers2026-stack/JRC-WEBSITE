import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "@fontsource-variable/manrope/index.css";
import "@fontsource-variable/inter/index.css";
import "./globals.css";
import { FloatingWhatsApp, Footer, Header, Motion } from "@/components/Chrome";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: "Jain Road Carriers | Road transport and warehousing", template: "%s | Jain Road Carriers" },
  description: "Road transportation and warehousing for metals, paper, defence, railways, hospitality and paints. Request a logistics or warehousing quote from JRC.",
  openGraph: { siteName: site.name, type: "website", locale: "en_IN", images: ["/posters/og.jpg"] },
};
export const viewport: Viewport = { themeColor: "#0b1f3a", width: "device-width", initialScale: 1 };

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-IN">
      <body>
        <a className="skip" href="#main">Skip to content</a>
        <Motion>
          <Header />
          <main id="main" tabIndex={-1}>{children}</main>
          <Footer />
          <FloatingWhatsApp />
        </Motion>
      </body>
    </html>
  );
}
