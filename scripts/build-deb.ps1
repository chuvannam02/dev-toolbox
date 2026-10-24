$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
$outputDir = Join-Path $projectRoot 'artifacts'
New-Item -ItemType Directory -Force -Path $outputDir | Out-Null

Push-Location $projectRoot
try {
    docker build --platform linux/amd64 --progress plain -f scripts/linux/Dockerfile -t dev-toolbox-deb:local .
    if ($LASTEXITCODE -ne 0) { throw 'Linux build failed.' }

    docker run --rm --mount "type=bind,source=$outputDir,target=/output" dev-toolbox-deb:local
    if ($LASTEXITCODE -ne 0) { throw 'Could not export the .deb package.' }

    Get-ChildItem -LiteralPath $outputDir -Filter '*.deb'
} finally {
    Pop-Location
}
