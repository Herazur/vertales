$ErrorActionPreference="Stop"
$source=(Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$target=Join-Path (Split-Path $source -Parent) ('qa-ads-'+[guid]::NewGuid().ToString('N').Substring(0,6))
New-Item -ItemType Directory -Path $target|Out-Null
foreach($item in @('src','scripts','assets','app.json','package.json','package-lock.json','tsconfig.json')){
 Copy-Item -LiteralPath (Join-Path $source $item) -Destination $target -Recurse
}
Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'RewardTest.tsx.example') -Destination (Join-Path $target 'src/RewardTest.tsx')
Push-Location $target
try {
 $config=Get-Content app.json -Raw|ConvertFrom-Json
 $config.expo.name='Vertales Ads QA'
 $config.expo.slug='vertales-ads-qa'
 $config.expo.scheme='vertales-ads-qa'
 $config.expo.android.package='com.vertales.adsqa'
 $config.expo.ios.bundleIdentifier='com.vertales.adsqa'
 $config.expo.extra=@{}
 $config.expo.android.blockedPermissions=@($config.expo.android.blockedPermissions|Where-Object {$_ -ne 'com.google.android.gms.permission.AD_ID'})
 $config.expo.android.intentFilters=@()
 $config.expo.ios.associatedDomains=@()
 $config.expo.plugins=@($config.expo.plugins|Where-Object {$_ -ne './scripts/signing.js'})
 $config.expo.plugins+=,@('react-native-google-mobile-ads',@{androidAppId='ca-app-pub-3940256099942544~3347511713';iosAppId='ca-app-pub-3940256099942544~1458002511'})
 $config|ConvertTo-Json -Depth 32|Set-Content app.json -Encoding utf8
 npm.cmd ci --prefer-offline --no-audit --no-fund
 if($LASTEXITCODE){throw 'Bağımlılıklar kurulamadı'}
 & ./node_modules/.bin/expo.cmd install react-native-google-mobile-ads@17.6.0 --npm
 if($LASTEXITCODE){throw 'Reklam test SDK kurulumu başarısız'}
 npm.cmd run typecheck
 if($LASTEXITCODE){throw 'Tip kontrolü başarısız'}
 Write-Output $target
}finally{Pop-Location}
