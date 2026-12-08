# ClientFit OS store apps

A thin native shell (Capacitor 9) around the live web app at
https://clientfit-os.vercel.app. Every change pushed to `main` shows up in the
apps straight away; a new store release is only needed when this folder changes.

| Platform | Project | Store |
| --- | --- | --- |
| Android (phones and tablets, Android 8+) | `android/` | Google Play |
| Huawei (EMUI / HarmonyOS with Android support) | same `android/` build | Huawei AppGallery |
| iPhone / iPad | `ios/` | Apple App Store |

- App ID: `com.fuegogroup.clientfitos` (permanent after the first store upload).
- Icons and splash screens: `assets/` → `npm run assets`.
- Offline screen: `www/offline.html`.

## Test on a phone now (free)
GitHub → Actions → **Mobile apps** → latest run → download
`clientfit-os-android-test-apk`, unzip, copy `app-debug.apk` to an Android or
Huawei phone and open it (allow "install unknown apps" when asked).

## When the store accounts exist
1. **Google Play** (US$25 once): create a release key, build `bundleRelease`
   (an .aab) and upload it in Play Console.
2. **Huawei AppGallery** (free, identity verification): upload the signed
   release APK/AAB in AppGallery Connect. No Google services are used, so no
   changes are needed for Huawei phones.
3. **Apple App Store** (US$99 a year): needs a Mac (or a cloud Mac build) with
   Xcode to sign and upload `ios/`. Apple reviews web-based apps strictly, so the
   listing should stress the coach tools that work like an app.
4. **HarmonyOS NEXT** (Huawei phones without Android support) needs a separate
   ArkTS app; not built yet.

Building locally needs Node 24+, JDK 21 and the Android SDK (Android), or Xcode (iOS).
