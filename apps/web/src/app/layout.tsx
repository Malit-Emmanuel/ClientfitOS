import type { Metadata, Viewport } from "next";
import "./globals.css";

// System font stack: no web-font download, which keeps pages light on slow mobile data.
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
    <html lang="en" className="h-full antialiased" style={{ colorScheme: "light" }}>
      <body className="min-h-full flex flex-col bg-white font-sans text-zinc-900">{children}</body>
    </html>
  );
}
