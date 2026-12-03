import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono, Noto_Sans_Devanagari } from "next/font/google";
import localFont from "next/font/local";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { PageWarnings } from "@/components/layout/PageWarnings";
import { I18nProvider } from "@/i18n";
import { initialThemeScript } from "@/lib/theme";
import "./globals.css";
import "./astryx.css";
import "./dark.css";

/* Fonts are self-hosted by next/font: no request leaves the site at runtime. */
const outfit = localFont({
  variable: "--font-outfit",
  src: [
    { path: "./fonts/astryx/outfit-latin-400-normal.woff2", weight: "400" },
    { path: "./fonts/astryx/outfit-latin-500-normal.woff2", weight: "500" },
    { path: "./fonts/astryx/outfit-latin-600-normal.woff2", weight: "600" },
    { path: "./fonts/astryx/outfit-latin-700-normal.woff2", weight: "700" },
  ],
  display: "swap",
});

const devanagari = Noto_Sans_Devanagari({
  variable: "--font-devanagari",
  subsets: ["devanagari"],
  display: "swap",
  // Only needed once the interface is switched to Hindi.
  preload: false,
});

const plexMono = IBM_Plex_Mono({
  variable: "--font-plex-mono",
  subsets: ["latin"],
  weight: ["400", "500"],
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
  title: {
    template: "%s — RTSLR",
    default: "RTSLR — Real-time Indian Sign Language recognition",
  },
  description:
    "RTSLR is a research platform for Indian Sign Language (ISL): a camera-based recognition studio that runs in your browser, an ISL learning area and open R&D notes.",
  applicationName: "RTSLR",
};

export const viewport: Viewport = {
  colorScheme: "light dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${outfit.variable} ${devanagari.variable} ${plexMono.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: initialThemeScript }} />
      </head>
      {/* Browser extensions can add body attributes before React hydrates. */}
      <body suppressHydrationWarning className="flex min-h-full flex-col bg-background text-ink">
        {/* <Reveal> content must stay visible when scripts do not run. */}
        <noscript>
          <style>{`[data-reveal]{opacity:1!important;transform:none!important}`}</style>
        </noscript>
        <a
          href="#main"
          className="sr-only focus-visible:not-sr-only focus-visible:fixed focus-visible:top-3 focus-visible:left-3 focus-visible:z-50 focus-visible:rounded-control focus-visible:bg-ink focus-visible:px-5 focus-visible:py-3 focus-visible:text-small focus-visible:font-semibold focus-visible:text-on-ink"
        >
          Skip to main content
        </a>
        <I18nProvider>
          <SiteHeader />
          <main id="main" tabIndex={-1} className="flex flex-1 flex-col outline-none">
            <PageWarnings>{children}</PageWarnings>
          </main>
          <SiteFooter />
        </I18nProvider>
      </body>
    </html>
  );
}
