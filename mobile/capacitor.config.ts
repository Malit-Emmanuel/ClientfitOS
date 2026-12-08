import type { CapacitorConfig } from "@capacitor/cli";

/**
 * ClientFit OS store apps. The app is a thin native shell that opens the live
 * web app (Vercel), so every change pushed to main reaches the store apps too,
 * without a new store release. Android builds also go to Huawei AppGallery.
 *
 * appId is permanent once the app is uploaded to a store: change it only before
 * the first upload.
 */
const config: CapacitorConfig = {
  appId: "com.fuegogroup.clientfitos",
  appName: "ClientFit OS",
  webDir: "www",
  backgroundColor: "#0a0a0a",
  server: {
    url: "https://clientfit-os.vercel.app/coach",
    // Shown when the phone is offline or the site can't be reached.
    errorPath: "offline.html",
  },
  android: {
    backgroundColor: "#0a0a0a",
  },
  ios: {
    backgroundColor: "#0a0a0a",
    contentInset: "always",
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 800,
      backgroundColor: "#0a0a0a",
      showSpinner: false,
    },
    StatusBar: {
      style: "DARK",
      backgroundColor: "#0a0a0a",
      overlaysWebView: false,
    },
  },
};

export default config;
