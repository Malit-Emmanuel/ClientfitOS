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
  // Home-screen app on iPhone/iPad: full screen, black status bar, short name under the icon.
  appleWebApp: { capable: true, title: "ClientFit", statusBarStyle: "black" },
  formatDetection: { telephone: false },
};

// Runs before the page paints, so there is no flash of the wrong theme.
// "light" or "dark" saved on the device wins; otherwise follow the device setting.
const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem("theme");var d=t?t==="dark":matchMedia("(prefers-color-scheme: dark)").matches;document.documentElement.classList.toggle("dark",d)}catch(e){}})()`;

export const viewport: Viewport = {
  colorScheme: "light dark",
  themeColor: "#0a0a0a",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning: the theme script below adds the "dark" class before React loads.
    <html lang="en" className={`${anton.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col bg-white font-sans text-zinc-900">{children}</body>
    </html>
  );
}
