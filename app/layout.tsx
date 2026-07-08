import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Down — Are you down?",
  description: "AI 幫你和朋友喬時間，你只需要說你什麼時候可以",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-TW" className="h-full">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
