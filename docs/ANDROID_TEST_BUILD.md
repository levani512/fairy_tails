# Android WebView test build

The **FairyTails** test APK embeds the exported web interface and uses an HTTPS API. Metro and a computer on the same Wi-Fi network are unnecessary. New stories and media require connectivity. External HTTPS links open in the browser. Provider sign-in callbacks need native integration before a store release.

## Local Windows build

Install workspace dependencies with `pnpm install --frozen-lockfile`. Set `JAVA_HOME` to a JDK 17+ installation and `ANDROID_HOME` to the Android SDK, or pass `-JavaHome` and `-AndroidHome`. A local `.local/android-sdk` takes precedence over `ANDROID_HOME`. Install the SDK platform and build tools specified in [the app build](../apps/android-reader/app/build.gradle). The first build needs network access for Gradle dependencies.

Run the script from the repository root. For development, supply both addresses for your staging environment. Replace the example addresses with your own. The API must end in `/api/v1`, and the frontend origin must be a plain HTTPS origin. Use hosts without custom ports. Configure the staging server's `CLIENT_ORIGIN` to allow the frontend origin.

```powershell
./scripts/build-android-reader.ps1 -ApiUrl https://api.example.org/api/v1 -FrontendOrigin https://reader.example.org
```

Changing either address produces `artifacts/FairyTails-1.0.1-staging.apk` with application ID `com.bebi.fairytails.staging`. This keeps staging data separate from the usual reader. With no address arguments, the build connects to the public Render backend, uses the public frontend origin and produces `com.bebi.fairytails`.

```powershell
./scripts/build-android-reader.ps1
adb install -r artifacts/FairyTails-1.0.1-test.apk
```

The script runs Expo prebuild under `apps/client/.expo/reader-tools` to generate the Gradle wrapper and launcher resources using `apps/client/assets/app-icon`. It stages builds under `.local/android-reader-*`. No pre-existing native app folder is required.

The script reuses `.local/android-reader-test.keystore` or an existing `apps/client/android/app/debug.keystore`. If neither exists, it generates a local test key with the JDK. Keep the same test key for in-place updates. Uninstalling to change keys erases that installation's unsynced progress and downloads. Keep keys out of source control. These debug credentials are for testing only.

## Earlier native build (experimental)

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
