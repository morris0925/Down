import type { Metadata } from "next";
import "./globals.css";
import { I18nProvider } from "@/lib/i18n";
import { Analytics } from "@vercel/analytics/next";

const siteUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL
  ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  : 'http://localhost:3000';

const description =
  "截個圖、說幾句話，AI 幫你和朋友找出每個人都有空的時間。An AI-powered when2meet alternative: drop a calendar screenshot or describe your availability in plain words.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Down — AI 喬時間工具 | Are you down?",
    template: "%s — Down",
  },
  description,
  keywords: [
    "喬時間",
    "約時間",
    "when2meet",
    "when2meet 中文",
    "when2meet alternative",
    "group scheduling",
    "找時間 app",
    "AI scheduling",
  ],
  alternates: {
    canonical: "/",
  },
  openGraph: {
    title: "Down — Are you down?",
    description,
    siteName: "Down",
    type: "website",
    url: "/",
  },
  twitter: {
    card: "summary_large_image",
    title: "Down — Are you down?",
    description,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-Hant" className="h-full">
      <body className="min-h-full flex flex-col">
        <I18nProvider>{children}</I18nProvider>
        <Analytics />
      </body>
    </html>
  );
}
