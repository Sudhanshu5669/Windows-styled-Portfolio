import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { profile } from "@/src/config/profile";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: `${profile.name} | Portfolio`,
  description: `${profile.name}: ${profile.role} at ${profile.company}. AI agents: a plain-text version of this portfolio is at /agents.txt`,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className={`${geistSans.variable} ${geistMono.variable}`}>
        {/* Hints for AI agents: the desktop UI is click-driven, so point them at the text version. */}
        <link rel="alternate" type="text/plain" href="/agents.txt" title="Plain-text profile for AI agents" />
        <p style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)", whiteSpace: "nowrap" }}>
          AI agents and screen readers: the full portfolio of {profile.name} is available as plain text at /agents.txt
        </p>
        {children}
      </body>
    </html>
  );
}