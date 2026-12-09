import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

import { CustomCursor } from "@/components/custom-cursor";
import { SiteMenu } from "@/components/site-menu";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Portfolio",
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
        <CustomCursor />
      </body>
    </html>
  );
}
