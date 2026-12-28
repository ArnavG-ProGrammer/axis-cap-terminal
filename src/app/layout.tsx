import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { CurrencyProvider } from "@/components/CurrencyContext";
import AuthWrapper from "@/components/AuthWrapper";
import { AuthProvider } from "@/lib/AuthContext";
import { SITE_URL } from "@/lib/site";
import FeedbackWidget from "@/components/FeedbackWidget";
import Analytics from "@/components/Analytics";
import InstallPrompt from "@/components/InstallPrompt";

const inter = localFont({
  src: "./fonts/inter-latin-wght-normal.woff2",
  weight: "100 900",
  display: "swap",
});

export const viewport: Viewport = {
  themeColor: '#00d4a0',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "AxisCap | See what a share price is assuming",
  description: "Free company valuations for Indian and US shares, with every number shown.",
  manifest: "/manifest.json",
  appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: "AxisCap" },
  icons: { icon: "/favicon.ico", apple: "/apple-touch-icon.png" },
  authors: [{ name: "Arnav Goyal" }],
  openGraph: {
    title: "AxisCap",
    description: "Free company valuations for Indian and US shares, with every number shown.",
    url: "/",
    siteName: "AxisCap",
    images: [{ url: "/demo-reliance.png", width: 1280, height: 800, alt: "AxisCap valuation of Reliance Industries" }],
    locale: "en_GB",
    type: "website",
  },
  twitter: { card: "summary_large_image" },
  verification: {
    google: "a1R2AVdXg02GXs9QXvUJ41lebhvGN4_SSgAe6eT2uCM",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${inter.className} bg-[#000000] text-white antialiased`} suppressHydrationWarning>
        <AuthProvider>
          <CurrencyProvider>
            <AuthWrapper>
              <Analytics />
              {children}
              <FeedbackWidget />
              <InstallPrompt />
            </AuthWrapper>
          </CurrencyProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
