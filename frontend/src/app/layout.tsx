import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono, Noto_Sans_Devanagari } from "next/font/google";
import localFont from "next/font/local";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { SiteToaster } from "@/components/layout/SiteToaster";
import { SkipLink } from "@/components/layout/SkipLink";
import { siteUrl } from "@/components/layout/siteUrl";
import { I18nProvider } from "@/i18n";
import { initialThemeScript } from "@/lib/theme";
import "./globals.css";
import "./motion.css";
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

const base = siteUrl();
const description =
  "RTSLR is a research platform for Indian Sign Language (ISL): a camera-based recognition studio that runs in your browser, an ISL learning area and open R&D notes.";
/* The card shown when a link is shared: the same for every page. The picture
   is our own mark, and is named only when the address of the site is known,
   because a card needs a full address for it. */
const card = {
  title: "RTSLR",
  description,
  ...(base ? { images: [{ url: "/apple-icon.png", width: 180, height: 180, alt: "RTSLR" }] } : {}),
};

export const metadata: Metadata = {
  // Set only when the address of the site is known (NEXT_PUBLIC_SITE_URL).
  metadataBase: base,
  title: {
    template: "%s — RTSLR",
    default: "RTSLR — Real-time Indian Sign Language recognition",
  },
  description,
  applicationName: "RTSLR",
  openGraph: { type: "website", siteName: "RTSLR", locale: "en_IN", ...card },
  twitter: { card: "summary", ...card },
};

export const viewport: Viewport = {
  colorScheme: "light dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      suppressHydrationWarning
      className={`${outfit.variable} ${devanagari.variable} ${plexMono.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: initialThemeScript }} />
      </head>
      {/* Browser extensions can add body attributes before React hydrates. */}
      <body suppressHydrationWarning className="flex min-h-full flex-col bg-background text-ink">
        <I18nProvider>
          <SkipLink />
          <SiteHeader />
          <main id="main" tabIndex={-1} className="flex flex-1 flex-col outline-none">
            {children}
          </main>
          <SiteFooter />
          <SiteToaster />
        </I18nProvider>
      </body>
    </html>
  );
}
