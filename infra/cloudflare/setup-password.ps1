param([ValidatePattern('^[a-z0-9]{20}$')][string]$PublishableFor)
# Interactive only. DPAPI protects each file for the signed-in Windows user.
$ErrorActionPreference = 'Stop'
$file = if ($PublishableFor) { "$PublishableFor-publishable.xml" } else { 'database.xml' }
$path = Join-Path $env:LOCALAPPDATA "TeestaPreview/$file"
if (Test-Path -LiteralPath $path) { throw 'A saved setup credential already exists.' }
[void][System.IO.Directory]::CreateDirectory((Split-Path $path))
$label = if ($PublishableFor) { 'Supabase publishable key (sb_publishable_ only)' } else { 'New Supabase database password (at least 15 characters)' }
$secret = Read-Host -Prompt $label -AsSecureString
try {
    if ($secret.Length -lt 15) { throw 'Input too short. Nothing saved.' }
    if ($PublishableFor -and [System.Net.NetworkCredential]::new('', $secret).Password -cnotmatch '^sb_publishable_[a-zA-Z0-9_-]+$') {
        throw 'Use only the publishable key. Nothing saved.'
    }
    $secret | Export-Clixml -LiteralPath $path -NoClobber
    Write-Host 'Saved privately with Windows encryption.'
} finally {
    $secret.Dispose()
}
