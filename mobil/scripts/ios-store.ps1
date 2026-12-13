$ErrorActionPreference='Stop'
Push-Location (Join-Path $PSScriptRoot '..')
$temp=$false
try {
  if(Test-Path credentials.json){throw 'Yerel credentials.json zaten var. Dosyanın üzerine yazılmadı.'}
  $safe=Join-Path $env:LOCALAPPDATA 'Vertales\Signing'
  $secret=ConvertTo-SecureString (Get-Content "$safe/apple.dpapi" -Raw)
  $p12=Join-Path $safe 'vertales-ios.p12'
  $profile=Join-Path $safe 'vertales-ios.mobileprovision'
  if(!(Test-Path $p12) -or !(Test-Path $profile)){throw 'İmzalama dosyaları eksik.'}
  $ios=@{provisioningProfilePath=$profile;distributionCertificate=@{path=$p12;password=([PSCredential]::new('ios',$secret)).GetNetworkCredential().Password}}
  $temp=$true
  @{ios=$ios} | ConvertTo-Json -Depth 5 | Set-Content credentials.json -Encoding utf8NoBOM
  $env:EXPO_NO_CAPABILITY_SYNC='1'
  npx.cmd --yes eas-cli@latest build --platform ios --profile production --non-interactive --no-wait
  if ($LASTEXITCODE) {throw 'EAS derleme isteği tamamlanamadı.'}
} finally {
  if($temp -and (Test-Path credentials.json)){Remove-Item -LiteralPath credentials.json}
  Pop-Location
}
