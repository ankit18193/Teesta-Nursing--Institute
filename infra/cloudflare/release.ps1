param(
    [Parameter(Mandatory)][ValidateSet('init','gateway','api','check','deploy','verify','copy-admin')][string]$Action,
    [Parameter(Mandatory)][ValidatePattern('^[a-z0-9]{20}$')][string]$Project,
    [Parameter(Mandatory)][ValidatePattern('^aws-[0-9]+-ap-south-1\.pooler\.supabase\.com$')][string]$Pooler
)
$ErrorActionPreference = 'Stop'
$base = Join-Path $env:LOCALAPPDATA 'TeestaPreview'
function Read-PreviewSecret([string]$name) {
    $file = Join-Path $base "$name.xml"
    if (!(Test-Path -LiteralPath $file) -and $Action -eq 'init' -and $name -ne 'database') {
        $random = [Convert]::ToHexString([Security.Cryptography.RandomNumberGenerator]::GetBytes(32))
        ConvertTo-SecureString -String $random -AsPlainText -Force | Export-Clixml -LiteralPath $file -NoClobber
    }
    $encrypted = Import-Clixml -LiteralPath $file
    try { return [System.Net.NetworkCredential]::new('', $encrypted).Password }
    finally { $encrypted.Dispose() }
}
if ($Action -eq 'copy-admin') {
    Set-Clipboard -Value (Read-PreviewSecret "$Project-admin")
    Write-Host 'Initial admin password copied. Clear the clipboard after use.'
    return
}
try {
    if ($Action -in @('deploy','verify','api')) { $env:TEESTA_PUBLISHABLE = Read-PreviewSecret "$Project-publishable" }
    if ($Action -in @('init','gateway')) { $env:TEESTA_OWNER = Read-PreviewSecret 'database' }
    if ($Action -in @('init','verify')) { $env:TEESTA_ADMIN = Read-PreviewSecret "$Project-admin" }
    if ($Action -eq 'deploy') { $env:TEESTA_JWT = Read-PreviewSecret "$Project-session" }
    if ($Action -eq 'init') { [void](Read-PreviewSecret "$Project-session") }
    $env:TEESTA_WORKER = Read-PreviewSecret "$Project-worker"
    node (Join-Path $PSScriptRoot 'release.mjs') $Action $Project $Pooler
    if ($LASTEXITCODE -ne 0) { throw 'Preview release check failed.' }
} finally {
    $env:TEESTA_PUBLISHABLE = $null
    $env:TEESTA_OWNER = $null
    $env:TEESTA_WORKER = $null
    $env:TEESTA_ADMIN = $null
    $env:TEESTA_JWT = $null
}
