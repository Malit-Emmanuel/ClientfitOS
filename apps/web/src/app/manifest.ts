import type { MetadataRoute } from "next";

/**
 * Web app manifest: lets the app be added to the home screen and open full-screen,
 * like an installed app, on Android (Chrome, Samsung Internet), iPhone/iPad (Safari)
 * and Huawei phones (Huawei Browser / Petal, HarmonyOS).
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "ClientFit OS",
    short_name: "ClientFit",
    description: "Evidence-based coaching records: clients, sessions, programmes and progress.",
    start_url: "/coach",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#0a0a0a",
    theme_color: "#0a0a0a",
    lang: "en",
    categories: ["health", "fitness", "productivity"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
