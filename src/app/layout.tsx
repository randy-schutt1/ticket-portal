import type { Metadata } from "next";
import { Archivo, Public_Sans, IBM_Plex_Mono } from "next/font/google";
import "./globals.css";

const archivo = Archivo({ subsets: ["latin"], weight: ["600", "700", "800"], variable: "--f-display" });
const publicSans = Public_Sans({ subsets: ["latin"], weight: ["400", "600"], variable: "--f-body" });
const plexMono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "600"], variable: "--f-mono" });

export const metadata: Metadata = {
  title: "Frontdesk — a tracker your users don't need training to use",
  description:
    "A public demo of a request intake portal: fourteen raw tracker statuses collapsed into five plain-language labels, a guided submission flow, a team work queue with claiming, and a seven-panel analytics suite. All data is synthetic.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${archivo.variable} ${publicSans.variable} ${plexMono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
