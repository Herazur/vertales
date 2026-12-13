param([switch]$Upload)
# Upload seçildiğinde imzayı kullanıcı profilindeki anahtarla oluştur.
$ErrorActionPreference = 'Stop'
Push-Location -LiteralPath (Join-Path $PSScriptRoot '..')
$oldCxx = $env:VERTALES_CXX_ROOT
$oldNode = $env:NODE_ENV
$oldApi = $env:EXPO_PUBLIC_API_URL
$drive = $null
try {
  $folder = (New-Item -ItemType Directory -Force -Path 'build/cxx').FullName
  foreach ($letter in 'V:', 'W:', 'X:', 'Y:') {
    if (Test-Path ($letter + '\')) { continue }
    subst.exe $letter $folder
    if ($LASTEXITCODE -eq 0) { $drive = $letter; break }
  }
  if (!$drive) { throw 'Kısa bir geçici sürücü oluşturulamadı.' }
  $env:VERTALES_CXX_ROOT = $drive + '\'
  $env:NODE_ENV = 'production'
  $env:EXPO_PUBLIC_API_URL = 'https://vertales.com'
  if ($Upload) {
    if (!(Test-Path 'google-services.json')) { throw 'Firebase Android yapılandırması eksik.' }
    . (Join-Path $PSScriptRoot 'upload-key.ps1')
  }
  $version=(Get-Content -LiteralPath app.json -Raw | ConvertFrom-Json).expo.version
  if ($version -notmatch '^\d+\.\d+\.\d+$' -or $version -eq '1.0.0') { throw 'Sürüm numarası geçersiz' }
  & .\node_modules\.bin\expo.cmd prebuild --platform android --no-install
    if ($LASTEXITCODE) { throw 'Android projesi oluşturulamadı.' }
  Push-Location android
  try {
    & .\gradlew.bat :app:assembleRelease :app:bundleRelease '-PreactNativeArchitectures=arm64-v8a,x86_64' '-Pandroid.enableMinifyInReleaseBuilds=false' --max-workers=6
    if ($LASTEXITCODE) { throw 'Android derlemesi tamamlanamadı.' }
  } finally { Pop-Location }
  $target=if($Upload){"Vertales-$version"}else{"Vertales-test-$version"}
  if ($Upload) {
    $info=keytool.exe -printcert -jarfile android/app/build/outputs/bundle/release/app-release.aab | Out-String
    $cert=keytool.exe -printcert -file build/vertales-upload.pem | Out-String
    $hash=[regex]::Match($cert,'([0-9A-F]{2}:){31}[0-9A-F]{2}').Value
    if (!$hash -or !$info.Contains($hash)) { throw 'AAB imzası yükleme anahtarıyla eşleşmiyor.' }
  }
  Copy-Item -LiteralPath android/app/build/outputs/apk/release/app-release.apk -Destination "build/$target.apk"
  Copy-Item -LiteralPath android/app/build/outputs/bundle/release/app-release.aab -Destination "build/$target.aab"
} finally {
  if ($drive -and ((subst.exe) -contains ($drive + '\: => ' + $folder))) { subst.exe $drive /D }
  if ($Upload) {
    Remove-Item Env:VERTALES_UPLOAD_PASS,Env:VERTALES_UPLOAD_FILE -ErrorAction SilentlyContinue
  }
  $env:VERTALES_CXX_ROOT = $oldCxx
  $env:NODE_ENV = $oldNode
  $env:EXPO_PUBLIC_API_URL = $oldApi
  Pop-Location
}