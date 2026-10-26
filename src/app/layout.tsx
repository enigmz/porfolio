import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import LiquidCursor from "@/components/LiquidCursor";
import SkipLink from "@/components/SkipLink";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "WebGPU / WebGL Portfolio",
  description:
    "Interactive real-time graphics portfolio built with Three.js and Babylon.js on WebGPU and WebGL.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <SkipLink />
        <LiquidCursor />
        {children}
      </body>
    </html>
  );
}
