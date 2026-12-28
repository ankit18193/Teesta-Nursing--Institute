# Run from the checkout with Node 24, Docker Desktop (Linux x64) and Chrome.
[CmdletBinding()]
param()
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
if ($PSVersionTable.PSVersion -lt [version]'7.4') { throw 'Use PowerShell 7.4 or newer.' }
Push-Location (Join-Path $PSScriptRoot '..')
try {
    if ((docker context show) -notin @('desktop-linux','default') -or $env:DOCKER_HOST) {
        throw 'Use a local Docker engine for this build.'
    }
    docker compose --profile maintenance config --quiet
    npm test
    node node_modules/typescript/bin/tsc --noEmit --incremental false
    node node_modules/eslint/bin/eslint.js . --max-warnings 0
    docker compose build web migrate
    docker buildx build --platform linux/amd64 --provenance=false --sbom=false --load -t teesta-lambda:local docker/lambda
    node --env-file=.env tests/integration.mjs --docker --browser
    node --env-file=.env tests/integration.mjs --lambda --browser
    $fixture = (Resolve-Path tests/lambda-adapter.mjs).Path
    docker run --rm --init --network none --read-only --tmpfs /tmp:rw,size=512m --mount "type=bind,source=$fixture,target=/test.mjs,readonly" teesta-lambda:local node /test.mjs
    docker image inspect teesta-lambda:local --format '{{.Id}} {{.Os}}/{{.Architecture}} {{.Config.User}}'
} finally {
    Pop-Location
}
