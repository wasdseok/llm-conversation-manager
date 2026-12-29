param(
  [string]$NodePath = ""
)

$ErrorActionPreference = "Stop"

$projectDirectory = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot ".."))
$manifestPath = Join-Path $projectDirectory "manifest.json"
$manifest = Get-Content -Raw -LiteralPath $manifestPath | ConvertFrom-Json
$distDirectory = Join-Path $projectDirectory "dist"
$unpackedDirectory = Join-Path $distDirectory "unpacked"
$zipPath = Join-Path $distDirectory ("llm-conversation-manager-{0}-chrome.zip" -f $manifest.version)

if ($NodePath) {
  $resolvedNodePath = [System.IO.Path]::GetFullPath($NodePath)
  if (-not (Test-Path -LiteralPath $resolvedNodePath -PathType Leaf)) {
    throw "Node executable not found: $resolvedNodePath"
  }
} else {
  $nodeCommand = Get-Command node -ErrorAction SilentlyContinue
  if (-not $nodeCommand) {
    throw "Node.js was not found on PATH. Install Node.js or pass -NodePath <path-to-node.exe>."
  }
  $resolvedNodePath = $nodeCommand.Source
}

& $resolvedNodePath (Join-Path $PSScriptRoot "validate.mjs")
if ($LASTEXITCODE -ne 0) {
  throw "Validation failed; package was not created."
}

$resolvedProject = [System.IO.Path]::GetFullPath($projectDirectory)
$resolvedDist = [System.IO.Path]::GetFullPath($distDirectory)
if (-not $resolvedDist.StartsWith($resolvedProject + [System.IO.Path]::DirectorySeparatorChar)) {
  throw "Refusing to write outside the project directory."
}

if (Test-Path -LiteralPath $unpackedDirectory) {
  Remove-Item -Recurse -Force -LiteralPath $unpackedDirectory
}
if (Test-Path -LiteralPath $zipPath) {
  Remove-Item -Force -LiteralPath $zipPath
}
New-Item -ItemType Directory -Path $unpackedDirectory -Force | Out-Null

$files = @(
  "manifest.json",
  "background.js",
  "popup.html",
  "popup.css",
  "popup.js",
  "privacy.html",
  "privacy.css",
  "LICENSE"
)
$directories = @("src", "icons")

foreach ($file in $files) {
  Copy-Item -LiteralPath (Join-Path $projectDirectory $file) -Destination (Join-Path $unpackedDirectory $file)
}
foreach ($directory in $directories) {
  Copy-Item -Recurse -LiteralPath (Join-Path $projectDirectory $directory) -Destination (Join-Path $unpackedDirectory $directory)
}

Get-ChildItem -LiteralPath (Join-Path $unpackedDirectory "icons") -File |
  Where-Object { $_.Name -eq "icon-source.svg" } |
  Remove-Item -Force

Compress-Archive -Path (Join-Path $unpackedDirectory "*") -DestinationPath $zipPath -CompressionLevel Optimal
Write-Output $zipPath
