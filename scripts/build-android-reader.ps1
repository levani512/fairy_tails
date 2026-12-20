param(
    [string]$ApiUrl = 'https://fairy-tails-txie.onrender.com/api/v1',
    [string]$FrontendOrigin = 'https://fairy-tails-1.onrender.com',
    [string]$AndroidHome,
    [string]$JavaHome = $env:JAVA_HOME
)
$ErrorActionPreference = 'Stop'
$repo = Split-Path $PSScriptRoot -Parent
$ApiUrl = $ApiUrl.TrimEnd('/')
$FrontendOrigin = $FrontendOrigin.TrimEnd('/')
if ($ApiUrl -notmatch '^https://[A-Za-z0-9.-]+/api/v1$' -or $FrontendOrigin -notmatch '^https://[A-Za-z0-9.-]+$') {
    throw 'Use an HTTPS API URL ending in /api/v1 and an HTTPS frontend origin without a path or port.'
}
$staging = $ApiUrl -ne 'https://fairy-tails-txie.onrender.com/api/v1' -or $FrontendOrigin -ne 'https://fairy-tails-1.onrender.com'
$variant = if ($staging) { 'staging' } else { 'test' }
if (!$AndroidHome) {
    $AndroidHome = if (Test-Path "$repo/.local/android-sdk") { "$repo/.local/android-sdk" } else { $env:ANDROID_HOME }
}
if (!$AndroidHome -or !(Test-Path -LiteralPath "$AndroidHome/platforms")) { throw 'Supply -AndroidHome with a configured Android SDK.' }
if (!$JavaHome -or !(Test-Path -LiteralPath "$JavaHome/bin/keytool.exe")) { throw 'Supply -JavaHome with a JDK 17+ installation.' }

# Run Expo prebuild only in an ignored scratch project. This keeps native
# development files, package.json and the existing developer key intact.
$client = Join-Path $repo 'apps/client'
$tools = Join-Path $client '.expo/reader-tools'
$native = Join-Path $tools 'android'
$stage = Join-Path $repo ".local/android-reader-$variant"
$web = Join-Path $stage 'app/src/main/assets/web'
$original = @{}
$settings = @{
    EXPO_PUBLIC_API_URL = $ApiUrl
    EXPO_NO_DOTENV = '1'
    ANDROID_HOME = $AndroidHome
    JAVA_HOME = $JavaHome
    GRADLE_USER_HOME = Join-Path $repo '.local/gradle-home'
    FAIRYTAILS_TEST_KEYSTORE = Join-Path $repo '.local/android-reader-test.keystore'
    FAIRYTAILS_READER_HOST = ([uri]$FrontendOrigin).Host
    FAIRYTAILS_STAGING = $staging.ToString().ToLowerInvariant()
}
$existing = Join-Path $client 'android/app/debug.keystore'
if ((Test-Path -LiteralPath $existing) -and !(Test-Path -LiteralPath $settings.FAIRYTAILS_TEST_KEYSTORE)) {
    $settings.FAIRYTAILS_TEST_KEYSTORE = $existing
}
Push-Location $client
try {
    foreach ($key in $settings.Keys) {
        $original[$key] = [Environment]::GetEnvironmentVariable($key)
        [Environment]::SetEnvironmentVariable($key, $settings[$key])
    }
    New-Item -ItemType Directory -Force "$tools/assets" | Out-Null
    Copy-Item -LiteralPath 'package.json','app.json' -Destination $tools -Force
    Copy-Item -LiteralPath 'assets/app-icon' -Destination "$tools/assets" -Recurse -Force
    node node_modules/expo/bin/cli prebuild $tools --platform android --no-install
    if ($LASTEXITCODE -ne 0 -or !(Test-Path "$native/gradlew.bat") -or !(Test-Path "$native/app/src/main/res/mipmap-mdpi")) { throw 'Android wrapper or launcher resources missing.' }

    New-Item -ItemType Directory -Force $stage | Out-Null
    if (!(Test-Path -LiteralPath $env:FAIRYTAILS_TEST_KEYSTORE)) {
        & "$JavaHome/bin/keytool.exe" -genkeypair -keystore $env:FAIRYTAILS_TEST_KEYSTORE -storepass android -keypass android -alias androiddebugkey -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=FairyTails Local Test"
        if ($LASTEXITCODE -ne 0) { throw 'Test signing key creation failed.' }
    }
    Copy-Item "$repo/apps/android-reader/*" -Destination $stage -Recurse -Force
    node node_modules/expo/bin/cli export --platform web --output-dir $web
    if ($LASTEXITCODE -ne 0 -or !(Test-Path "$web/index.html")) { throw 'Web export failed.' }
    $res = Join-Path $stage 'app/src/main/res'
    New-Item -ItemType Directory -Force "$res/values" | Out-Null
    Copy-Item "$native/app/src/main/res/mipmap-*" -Destination $res -Recurse -Force
    Set-Content "$res/values/colors.xml" '<resources><color name="iconBackground">#FFF9EF</color></resources>'
    & "$native/gradlew.bat" -p $stage :app:assembleRelease --no-daemon --console=plain --max-workers=2
    if ($LASTEXITCODE -ne 0) { throw 'Android build failed.' }
    New-Item -ItemType Directory -Force "$repo/artifacts" | Out-Null
    Copy-Item -LiteralPath "$stage/app/build/outputs/apk/release/app-release.apk" -Destination "$repo/artifacts/FairyTails-1.0.1-$variant.apk" -Force
} finally {
    foreach ($key in $original.Keys) { [Environment]::SetEnvironmentVariable($key, $original[$key]) }
    Pop-Location
}
