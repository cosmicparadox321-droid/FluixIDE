import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Providers } from "@/components/providers";

const THEME_SCRIPT = `(function(){try{var raw=localStorage.getItem('fluixide:setting:editor');var theme='dark';if(raw){var parsed=JSON.parse(raw);if(parsed&&parsed.theme==='light')theme='light';}var root=document.documentElement;root.classList.toggle('dark',theme==='dark');root.style.colorScheme=theme;}catch(e){document.documentElement.classList.add('dark');}})();`;

export const metadata: Metadata = {
  title: {
    default: "Fluixide — AI-native cloud IDE",
    template: "%s · Fluixide",
  },
  description:
    "A mobile-first, AI-native cloud IDE. Write, edit, preview and ship code from your phone, tablet or desktop.",
  applicationName: "Fluixide",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "Fluixide",
    statusBarStyle: "black-translucent",
  },
  formatDetection: { telephone: false },
  icons: {
    icon: [
      { url: "/icons/icon.svg", type: "image/svg+xml" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  openGraph: {
    title: "Fluixide — AI-native cloud IDE",
    description: "Build and ship code smoothly on phones, tablets and desktops.",
    type: "website",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#090c10" },
    { media: "(prefers-color-scheme: light)", color: "#f7f8fa" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <meta name="mobile-web-app-capable" content="yes" />
      </head>
      <body>
        <div id="app-root">
          <Providers>{children}</Providers>
        </div>
      </body>
    </html>
  );
}
