import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

import { SiteMenu } from "@/components/site-menu";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Shanzhy",
  description: "Selected works: Jarvis, Nexus, Rooted and Kepler.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${inter.variable} font-sans antialiased`}>
        {children}
        <SiteMenu />
      </body>
    </html>
  );
}
