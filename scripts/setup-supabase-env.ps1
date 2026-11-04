$ErrorActionPreference = 'Stop'

$repositoryRoot = Split-Path -Parent $PSScriptRoot
$environmentFile = Join-Path $repositoryRoot '.env.local'

if (Test-Path -LiteralPath $environmentFile) {
    $overwrite = Read-Host '.env.local already exists. Replace it? Type Y to overwrite'
    if ($overwrite -ne 'Y') {
        Write-Output 'Existing .env.local was left unchanged.'
        exit 0
    }
}

$secureDatabaseUrl = Read-Host 'Supabase PostgreSQL connection string' -AsSecureString
$databaseUrlPointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secureDatabaseUrl)
try {
    $databaseUrl = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($databaseUrlPointer)
} finally {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($databaseUrlPointer)
}

if ($databaseUrl -notmatch '^postgres(?:ql)?://') {
    throw 'The connection string must start with postgres:// or postgresql://.'
}

$secretBytes = New-Object byte[] 48
$randomGenerator = [Security.Cryptography.RandomNumberGenerator]::Create()
try {
    $randomGenerator.GetBytes($secretBytes)
} finally {
    $randomGenerator.Dispose()
}
$authSecret = [Convert]::ToBase64String($secretBytes)

$databaseValue = ConvertTo-Json -InputObject $databaseUrl -Compress
$authValue = ConvertTo-Json -InputObject $authSecret -Compress
$contents = @(
    "DATABASE_URL=$databaseValue"
    'PGSSLMODE=require'
    "AUTH_SECRET=$authValue"
    ''
) -join "`n"

[IO.File]::WriteAllText($environmentFile, $contents, [Text.UTF8Encoding]::new($false))
Write-Output "Wrote private local configuration to $environmentFile"
Write-Output 'The generated AUTH_SECRET is stored locally and was not displayed.'
