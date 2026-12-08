import type { Metadata, Viewport } from "next";
import { Anton } from "next/font/google";
import "./globals.css";

// Body text uses the system font stack, which keeps pages light on slow mobile data.
// Only the headline font (Anton, one weight, Latin only) is downloaded, and next/font self-hosts it.
const anton = Anton({ weight: "400", subsets: ["latin"], variable: "--font-anton", display: "swap" });

export const metadata: Metadata = {
  title: "ClientFit OS · FUEGO Group of Companies",
  applicationName: "ClientFit OS",
  description: "Evidence-grounded fitness and wellness coaching records",
};

export const viewport: Viewport = {
  colorScheme: "light",
  themeColor: "#0a0a0a",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${anton.variable} h-full antialiased`} style={{ colorScheme: "light" }}>
      <body className="min-h-full flex flex-col bg-white font-sans text-zinc-900">{children}</body>
    </html>
  );
}
