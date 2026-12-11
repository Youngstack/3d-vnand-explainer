# Run in Windows PowerShell after installing Node.js, Git, and GitHub CLI.
# Creates ONE PUBLIC repository, Youngstack/3d-vnand-explainer; never force-pushes.
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
foreach ($cmd in @('node', 'npm.cmd', 'git', 'gh')) {
    if (-not (Get-Command $cmd -ErrorAction SilentlyContinue)) {
        throw "Missing command: $cmd"
    }
}
$login = (gh api user --jq '.login').Trim()
if ($LASTEXITCODE -ne 0 -or $login -ne 'Youngstack') {
    throw "Expected GitHub login Youngstack, got: $login"
}
$repo = 'Youngstack/3d-vnand-explainer'
& gh repo view $repo 1>$null 2>$null
if ($LASTEXITCODE -eq 0) {
    throw "Repository $repo already exists. Refusing to replace it."
}
Write-Host "Will create PUBLIC GitHub repository: $repo" -ForegroundColor Yellow
Write-Host 'The uploaded files will be publicly visible.'
$confirmation = Read-Host 'Type exactly: PUBLISH Youngstack/3d-vnand-explainer PUBLIC'
if ($confirmation -cne 'PUBLISH Youngstack/3d-vnand-explainer PUBLIC') {
    throw 'Canceled. Nothing was published.'
}
& npm.cmd install
if ($LASTEXITCODE -ne 0) { throw 'npm install failed' }
& npm.cmd run build
if ($LASTEXITCODE -ne 0) { throw 'npm run build failed' }
& npm.cmd test
if ($LASTEXITCODE -ne 0) { throw 'npm test failed' }
if (-not (Test-Path -LiteralPath (Join-Path $PSScriptRoot '.git'))) {
    & git init -b main
    if ($LASTEXITCODE -ne 0) { throw 'git init failed' }
}
& git add .
if ($LASTEXITCODE -ne 0) { throw 'git add failed' }
& git diff --cached --quiet
if ($LASTEXITCODE -ne 0) {
    & git commit -m 'Initial commit: 3D V-NAND interactive explainer'
    if ($LASTEXITCODE -ne 0) { throw 'git commit failed. Set your git user.name and user.email.' }
}
& gh repo create $repo --public --source=. --remote=origin --push
if ($LASTEXITCODE -ne 0) { throw 'gh repo create or push failed. Inspect output before retrying.' }
Write-Host "Published https://github.com/$repo" -ForegroundColor Green
