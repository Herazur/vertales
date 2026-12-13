# Yalnızca çağıranın Windows profili tarafından açılabilen yerel yükleme anahtarı.
$ErrorActionPreference='Stop'
$safe=Join-Path $env:LOCALAPPDATA 'Vertales\Signing'
if (!(Test-Path $safe)) {
  New-Item -ItemType Directory -Path $safe | Out-Null
  $sid=[System.Security.Principal.WindowsIdentity]::GetCurrent().User.Value
  icacls.exe $safe /inheritance:r /grant:r ("*" + $sid + ':(OI)(CI)F') | Out-Null
  if($LASTEXITCODE) { throw 'Anahtar klasörü korunamadı.' }
}
$env:VERTALES_UPLOAD_FILE=Join-Path $safe 'vertales-upload.p12'
$box=Join-Path $safe 'upload.dpapi'
if (!(Test-Path $box)) {
  if(Test-Path $env:VERTALES_UPLOAD_FILE) { throw 'Önce eski anahtarın parolasını kurtar.' }
  $bytes=[byte[]]::new(36)
  [Security.Cryptography.RandomNumberGenerator]::Fill($bytes)
  $protected=ConvertTo-SecureString -String ([Convert]::ToBase64String($bytes)) -AsPlainText -Force
  $protected | ConvertFrom-SecureString | Set-Content $box -NoNewline
}
$secret=ConvertTo-SecureString (Get-Content $box -Raw)
$env:VERTALES_UPLOAD_PASS=([PSCredential]::new('upload',$secret)).GetNetworkCredential().Password
if (!(Test-Path $env:VERTALES_UPLOAD_FILE)) {
  keytool.exe -genkeypair -alias vertales -keystore $env:VERTALES_UPLOAD_FILE -storetype PKCS12 -storepass:env VERTALES_UPLOAD_PASS -keyalg RSA -keysize 4096 -validity 11000 -dname 'CN=Vertales Upload, O=Vertales'
  if ($LASTEXITCODE) { throw 'Anahtar üretilemedi.' }
}
$cert=Join-Path $PSScriptRoot '..\build\vertales-upload.pem'
keytool.exe -exportcert -keystore $env:VERTALES_UPLOAD_FILE -storepass:env VERTALES_UPLOAD_PASS -alias vertales -rfc -file $cert
if ($LASTEXITCODE) { throw 'Sertifika okunamadı.' }

