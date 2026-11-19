$ErrorActionPreference = 'Stop'
$repo = Split-Path $PSScriptRoot -Parent
Set-Location $repo
$env:EXPO_PUBLIC_API_URL = 'https://fairy-tails-txie.onrender.com/api/v1'
$env:EXPO_NO_DOTENV = '1'
$env:ANDROID_HOME = Join-Path $repo '.local/android-sdk'
$env:GRADLE_USER_HOME = Join-Path $repo '.local/gradle-home'
$env:FAIRYTAILS_TEST_KEYSTORE = Join-Path $repo 'apps/client/android/app/debug.keystore'
Push-Location apps/client
try {
    node node_modules/expo/bin/cli export --platform web --output-dir ../../.local/android-web-export
    if ($LASTEXITCODE -ne 0) { throw 'Web export failed' }
} finally { Pop-Location }
$stage = Join-Path $repo '.local/android-reader'
New-Item -ItemType Directory -Force $stage | Out-Null
Copy-Item apps/android-reader/* $stage -Recurse -Force
New-Item -ItemType Directory -Force "$stage/app/src/main/assets/web" | Out-Null
Copy-Item .local/android-web-export/* "$stage/app/src/main/assets/web" -Recurse -Force
New-Item -ItemType Directory -Force "$stage/app/src/main/res" | Out-Null
Copy-Item apps/client/android/app/src/main/res/mipmap-* "$stage/app/src/main/res" -Recurse -Force
New-Item -ItemType Directory -Force "$stage/app/src/main/res/values" | Out-Null
Set-Content "$stage/app/src/main/res/values/colors.xml" '<resources><color name="iconBackground">#FFF9EF</color></resources>'
& apps/client/android/gradlew.bat -p $stage :app:assembleRelease --no-daemon --console=plain --max-workers=2
if ($LASTEXITCODE -ne 0) { throw 'Android build failed' }
New-Item -ItemType Directory -Force artifacts | Out-Null
Copy-Item "$stage/app/build/outputs/apk/release/app-release.apk" artifacts/FairyTails-1.0.1-test.apk -Force
