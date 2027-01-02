param(
    [Parameter(Position=0, Mandatory=$true)]
    [ValidateSet("update", "query", "explain", "path")]
    [string]$Action,
    [Parameter(Position=1, ValueFromRemainingArguments=$true)]
    [string[]]$GraphArgs
)
$ErrorActionPreference = "Stop"
$repoRoot = (git rev-parse --show-toplevel).Trim()
if ($LASTEXITCODE -ne 0) { throw "Run from a PrTracker checkout." }
$commonDir = (git rev-parse --path-format=absolute --git-common-dir).Trim()
if ($LASTEXITCODE -ne 0) { throw "Cannot locate the shared Git directory." }
$sharedRoot = Split-Path -Parent $commonDir
$exe = Join-Path $sharedRoot ".graphify-venv\Scripts\graphify.exe"
if (-not (Test-Path -LiteralPath $exe)) {
    throw "Graphify is missing at $exe. See docs/graphify.md to set up the shared environment."
}
Push-Location $repoRoot
try {
    if ($Action -eq "update") {
        & $exe update .
    } else {
        & $exe $Action @GraphArgs
    }
    $result = $LASTEXITCODE
} finally {
    Pop-Location
}
exit $result
