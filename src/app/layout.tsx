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
  title: "Israel Visedo — WebGPU / WebGL Portfolio",
  description:
    "Portfolio of Israel Visedo Pereira, senior frontend and WebGL engineer. Interactive real-time graphics with Three.js, Babylon.js and WebGPU.",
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
