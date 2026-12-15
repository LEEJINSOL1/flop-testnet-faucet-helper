param(
  [string]$NodeVersion = 'v24.18.0'
)

$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$dist = Join-Path $root 'dist'
New-Item -ItemType Directory -Path $dist -Force | Out-Null
$work = Join-Path $dist ('build-' + [guid]::NewGuid().ToString('N'))
$stage = Join-Path $work 'FLOP-Faucet-Windows-x64'
New-Item -ItemType Directory -Path $stage -Force | Out-Null

$archiveName = "node-$NodeVersion-win-x64.zip"
$baseUrl = "https://nodejs.org/dist/$NodeVersion"
$archive = Join-Path $work $archiveName
$sums = (Invoke-WebRequest -Uri "$baseUrl/SHASUMS256.txt" -TimeoutSec 60).Content
$line = ($sums -split "`n" | Where-Object { $_.Trim() -match "^[a-fA-F0-9]{64}\s+$([regex]::Escape($archiveName))$" } | Select-Object -First 1)
if (-not $line) { throw 'Official Node.js checksum was not found.' }
$expected = ($line.Trim() -split '\s+')[0].ToUpperInvariant()
Invoke-WebRequest -Uri "$baseUrl/$archiveName" -OutFile $archive -TimeoutSec 300
$actual = (Get-FileHash -LiteralPath $archive -Algorithm SHA256).Hash
if ($actual -ne $expected) { throw 'Official Node.js checksum mismatch.' }

$unpacked = Join-Path $work 'node-unpacked'
Expand-Archive -LiteralPath $archive -DestinationPath $unpacked
$nodeRoot = Join-Path $unpacked "node-$NodeVersion-win-x64"
Copy-Item -LiteralPath (Join-Path $nodeRoot 'node.exe') -Destination (Join-Path $stage 'node.exe')
Copy-Item -LiteralPath (Join-Path $nodeRoot 'LICENSE') -Destination (Join-Path $stage 'NODE-LICENSE.txt')
Copy-Item -LiteralPath (Join-Path $root 'package.json') -Destination $stage
Copy-Item -LiteralPath (Join-Path $root 'package-lock.json') -Destination $stage
Copy-Item -LiteralPath (Join-Path $root 'README.md') -Destination $stage
Copy-Item -LiteralPath (Join-Path $root 'start-portable.bat') -Destination $stage
Copy-Item -LiteralPath (Join-Path $root 'start-portable.txt') -Destination $stage
Copy-Item -LiteralPath (Join-Path $root 'src') -Destination $stage -Recurse

Push-Location $stage
try {
  npm ci --omit=dev --no-audit --no-fund
  if ($LASTEXITCODE -ne 0) { throw 'npm ci failed.' }
  & (Join-Path $stage 'node.exe') --version
  if ($LASTEXITCODE -ne 0) { throw 'Bundled Node.js did not start.' }
} finally {
  Pop-Location
}

$output = Join-Path $dist 'FLOP-Faucet-Windows-x64.zip'
if (Test-Path -LiteralPath $output) { throw "Output already exists: $output" }
Compress-Archive -Path (Join-Path $stage '*') -DestinationPath $output -CompressionLevel Optimal
Write-Output "Created $output"
Get-FileHash -LiteralPath $output -Algorithm SHA256
