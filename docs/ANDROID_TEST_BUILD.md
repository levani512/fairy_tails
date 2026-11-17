# Android test APK

The Android app is named **FairyTails**, with package ID `com.bebi.fairytails`.
Its default launcher artwork is in `apps/client/assets/app-icon/`.

The test build embeds the frontend and connects to the public backend. It does
not require Metro or a computer on the same Wi-Fi network. An internet connection
is needed to load online stories and media.

## Local Windows build

Install the workspace dependencies first. Use JDK 17 and an Android SDK containing
platform 37, build tools 37.0.0, NDK 27.1.12297006 and CMake 3.31.6. Set `JAVA_HOME`
and `ANDROID_HOME` to their installation directories.

Run from the repository root in PowerShell:

```powershell
$env:EXPO_PUBLIC_API_URL = 'https://fairy-tails-txie.onrender.com/api/v1'
Push-Location apps/client
node node_modules/expo/bin/cli prebuild --platform android --no-install
Pop-Location
apps/client/android/gradlew.bat -p apps/client/android :app:assembleRelease --no-daemon --console=plain --max-workers=2 '-PreactNativeArchitectures=arm64-v8a,armeabi-v7a' '-Pandroid.cmakeVersion=3.31.6'
```

Use a short checkout path on Windows and enable Windows long-path support.
The current workstation's deep OneDrive checkout also uses the local Gradle init
script `.local/android-short-paths.gradle` to shorten native output directories;
add `-I (Resolve-Path '.local/android-short-paths.gradle').Path` to its build command.
See [Expo's Windows long-path guide](https://docs.expo.dev/troubleshooting/windows-long-paths/).

The generated APK is `apps/client/android/app/build/outputs/apk/release/app-release.apk`.
The generated Android project and APK artifacts are excluded from Git.

This build uses the generated development signing key for direct installation
and testing. A Play Store release needs a maintained release signing identity
and an Android App Bundle. Do not use this test signing setup for publication.

To install, copy the APK to an Android phone, open it, and allow installation from
the browser or file manager when Android prompts. The build targets ARM devices;
it does not include x86 emulator libraries.
