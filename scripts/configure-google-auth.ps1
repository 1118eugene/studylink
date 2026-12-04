param(
  [string]$WebOrigin = 'http://localhost:5173',
  [string]$WebClientId,
  [string]$AndroidClientId,
  [string]$IosClientId,
  [switch]$OpenGoogleConsole
)

$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$googleConsoleUrl = 'https://console.cloud.google.com/auth/clients'

if ($OpenGoogleConsole) {
  Start-Process $googleConsoleUrl
}

Write-Host 'Create OAuth client IDs in Google Cloud Console, then enter the public IDs below.'
Write-Host 'IDs are not secrets. Do not enter a client secret; this app uses Google ID tokens.'
Write-Host "Add this authorized JavaScript origin to the Web client: $WebOrigin"
Write-Host 'For Android, use package name com.studylink.app and the SHA-1 fingerprint printed below.'

if (-not $WebClientId) { $WebClientId = Read-Host 'Google OAuth Web client ID' }
if (-not $AndroidClientId) { $AndroidClientId = Read-Host 'Google OAuth Android client ID' }
if ($null -eq $IosClientId) { $IosClientId = Read-Host 'Google OAuth iOS client ID (press Enter to skip)' }

$clientIds = @($webClientId, $androidClientId, $iosClientId) |
  ForEach-Object { $_.Trim() } |
  Where-Object { $_ }

foreach ($clientId in $clientIds) {
  if ($clientId -notmatch '^[A-Za-z0-9._-]+\.apps\.googleusercontent\.com$') {
    throw "Invalid Google OAuth client ID format: $clientId"
  }
}

if (-not $webClientId.Trim() -or -not $androidClientId.Trim()) {
  throw 'A Web client ID and an Android client ID are required.'
}

function Set-DotEnvValues {
  param(
    [Parameter(Mandatory = $true)][string]$Path,
    [Parameter(Mandatory = $true)][hashtable]$Values
  )

  $lines = [System.Collections.Generic.List[string]]::new()
  if (Test-Path -LiteralPath $Path) {
    foreach ($line in [System.IO.File]::ReadAllLines($Path)) { $lines.Add($line) }
  }

  foreach ($key in $Values.Keys) {
    $pattern = '^\s*' + [regex]::Escape($key) + '\s*='
    $replacement = "$key=$($Values[$key])"
    $index = -1
    for ($i = 0; $i -lt $lines.Count; $i++) {
      if ($lines[$i] -match $pattern) {
        $index = $i
        break
      }
    }

    if ($index -ge 0) { $lines[$index] = $replacement }
    else { $lines.Add($replacement) }
  }

  $encoding = [System.Text.UTF8Encoding]::new($false)
  [System.IO.File]::WriteAllLines($Path, $lines, $encoding)
}

$webClientId = $webClientId.Trim()
$androidClientId = $androidClientId.Trim()
$iosClientId = $iosClientId.Trim()
$allowedClientIds = @($webClientId, $androidClientId, $iosClientId) |
  Where-Object { $_ } |
  Select-Object -Unique

$rootEnv = @{
  GOOGLE_CLIENT_ID = $webClientId
  GOOGLE_CLIENT_IDS = $allowedClientIds -join ','
  VITE_GOOGLE_CLIENT_ID = $webClientId
}
$mobileEnv = @{
  EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID = $webClientId
  EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID = $androidClientId
  EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID = $iosClientId
}

Set-DotEnvValues -Path (Join-Path $root '.env.local') -Values $rootEnv
Set-DotEnvValues -Path (Join-Path $root 'apps\mobile\.env') -Values $mobileEnv

$keytool = Join-Path $env:ProgramFiles 'Android\Android Studio\jbr\bin\keytool.exe'
$keystore = Join-Path $root 'apps\mobile\android\app\debug.keystore'
if ((Test-Path -LiteralPath $keytool) -and (Test-Path -LiteralPath $keystore)) {
  $certificate = & $keytool -list -v -keystore $keystore -storepass android -alias androiddebugkey 2>$null
  $sha1Line = $certificate | Where-Object { $_ -match '^\s*SHA1:' } | Select-Object -First 1
  if ($sha1Line) { Write-Host "Android debug signing certificate: $($sha1Line.Trim())" }
  else { Write-Warning 'Could not read the Android debug certificate fingerprint.' }
} else {
  Write-Warning 'Android Studio keytool or the local debug keystore was not found; retrieve the app signing SHA-1 before creating the Android OAuth client.'
}

Write-Host ''
Write-Host 'Local OAuth client IDs are configured in ignored environment files.'
Write-Host 'Restart the API and web dev servers. Rebuild the Android app to include its client IDs.'
Write-Host 'Production still requires VITE_GOOGLE_CLIENT_ID on Vercel and GOOGLE_CLIENT_ID / GOOGLE_CLIENT_IDS on the API host.'
Write-Host 'For Android Google sign-in, register the SHA-1 belonging to the exact key used to sign that build.'
