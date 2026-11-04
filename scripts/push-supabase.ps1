$ErrorActionPreference = 'Stop'

$repositoryRoot = Split-Path -Parent $PSScriptRoot
$projectRef = 'diwzoyvzyduigoinukun'
Set-Location $repositoryRoot

function Invoke-SupabaseCli {
    param([Parameter(Mandatory = $true)][string[]]$Arguments)

    & npx --yes supabase @Arguments
    if ($LASTEXITCODE -ne 0) {
        throw "Supabase CLI failed: supabase $($Arguments -join ' ')"
    }
}

$accessToken = $null
$tokenPointer = [IntPtr]::Zero
$previousAccessToken = $env:SUPABASE_ACCESS_TOKEN

try {
    & npx --yes supabase projects list *> $null
    $authExitCode = $LASTEXITCODE

    if ($authExitCode -ne 0 -and -not $previousAccessToken) {
        $secureToken = Read-Host 'Supabase personal access token (input is hidden)' -AsSecureString
        $tokenPointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secureToken)
        $accessToken = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($tokenPointer)
        if ([string]::IsNullOrWhiteSpace($accessToken)) {
            throw 'A Supabase personal access token is required.'
        }
        $env:SUPABASE_ACCESS_TOKEN = $accessToken
    }

    Write-Output 'Checking Supabase CLI access...'
    Invoke-SupabaseCli -Arguments @('projects', 'list')

    $linkedProjectRefFile = Join-Path $repositoryRoot 'supabase\.temp\project-ref'
    $linkedProjectRef = if (Test-Path -LiteralPath $linkedProjectRefFile) {
        (Get-Content -LiteralPath $linkedProjectRefFile -Raw).Trim()
    } else {
        ''
    }

    if ($linkedProjectRef -ne $projectRef) {
        Write-Output "Linking this repo to Supabase project $projectRef..."
        Invoke-SupabaseCli -Arguments @('link', '--project-ref', $projectRef)
    } else {
        Write-Output "Repo is already linked to Supabase project $projectRef."
    }

    Write-Output 'Pushing the reviewed database migrations...'
    $localEnvironmentFile = Join-Path $repositoryRoot '.env.local'
    $databasePassword = $null
    if (Test-Path -LiteralPath $localEnvironmentFile) {
        $databasePassword = & node "--env-file=$localEnvironmentFile" --input-type=module -e 'const value = process.env.DATABASE_URL; if (value) process.stdout.write(decodeURIComponent(new URL(value).password));'
        if ($LASTEXITCODE -ne 0) {
            throw 'Could not read the database password from .env.local.'
        }
    }

    if ([string]::IsNullOrWhiteSpace($databasePassword)) {
        Invoke-SupabaseCli -Arguments @('db', 'push', '--remote', '--yes')
    } else {
        Invoke-SupabaseCli -Arguments @('db', 'push', '--remote', '--yes', '--password', $databasePassword)
    }
    $databasePassword = $null

    Write-Output 'Verifying remote migration history...'
    Invoke-SupabaseCli -Arguments @('migration', 'list', '--remote')

    Write-Output 'Supabase schema deployment completed.'
} finally {
    if ($tokenPointer -ne [IntPtr]::Zero) {
        [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($tokenPointer)
    }
    if ($null -ne $accessToken) {
        $accessToken = $null
    }
    if ($previousAccessToken) {
        $env:SUPABASE_ACCESS_TOKEN = $previousAccessToken
    } else {
        Remove-Item Env:\SUPABASE_ACCESS_TOKEN -ErrorAction SilentlyContinue
    }
}
