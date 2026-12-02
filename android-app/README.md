# ZUNO Native Android App (`com.zuno.app`)

Native Kotlin + Jetpack Compose + Material 3 Android app connected to ZUNO's existing Firebase project (`sonorous-boulevard-2q7xb`) and named Firestore database (`ai-studio-zuno-91f484ff-15c7-4e46-996a-2f7ed8b6929d`).

---

## 1. One-Time Firebase Setup (Required Before Release/Login)
1. Open **Firebase Console** -> Project `sonorous-boulevard-2q7xb` -> **Project Settings**.
2. Under **Your apps**, click **Add app -> Android**:
   - Android package name: `com.zuno.app`
   - Add your Debug / Release **SHA-1** and **SHA-256** fingerprints (needed for Google Sign-In & Phone OTP).
3. Download `google-services.json` and save it at:
   - `android-app/app/google-services.json`
4. In **Firebase Console -> Authentication -> Sign-in method**, make sure **Email/Password**, **Phone**, **Google**, and optionally **Facebook** are enabled.
5. In **Firebase Console -> Storage -> Rules**, publish the rules from `android-app/firebase/storage.rules`.
6. *(Optional for Facebook Login)* Replace `REPLACE_FACEBOOK_APP_ID` and `REPLACE_FACEBOOK_CLIENT_TOKEN` in `android-app/app/src/main/res/values/strings.xml`.

---

## 2. How to Build Installable Debug APK in GitHub Actions (No PC / Android Studio Needed!)
Because GitHub Actions runs free Ubuntu runners with Android SDK + Java 17:
1. Push this repository to **GitHub**.
2. *(Optional recommended)* In GitHub Repo -> **Settings -> Secrets and variables -> Actions -> New repository secret**:
   - Name: `GOOGLE_SERVICES_JSON`
   - Value: Paste the entire contents of your `google-services.json` file.
3. Open **GitHub -> Actions -> Build ZUNO Android APK -> Run workflow**.
4. Once finished (~3–5 minutes), download the **`zuno-android-debug-apk`** artifact (`app-debug.apk`).

---

## 3. How to Install `app-debug.apk` on Your Android Phone
1. Transfer or download `app-debug.apk` onto your Android phone.
2. Tap the APK file in **Files / Downloads**.
3. If Android asks *"Allow from this source"*, toggle **Allow** for your browser/file manager.
4. Tap **Install**, then open **ZUNO**.

---

## 4. Building Signed Release APK / Play Store `.aab` (Local Android Studio / CLI)
```bash
cd android-app
./gradlew testDebugUnitTest
./gradlew assembleRelease   # Output: app/build/outputs/apk/release/app-release.apk
./gradlew bundleRelease     # Output: app/build/outputs/bundle/release/app-release.aab
```
Configure `signingConfigs.release` in `android-app/app/build.gradle.kts` with your `.jks` keystore before publishing to Google Play.
