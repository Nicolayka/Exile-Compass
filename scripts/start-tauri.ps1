$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $PSScriptRoot
$localCargo = Join-Path $repo '.privacy-work/tauri-toolchain/cargo'
if (Test-Path -LiteralPath (Join-Path $localCargo 'bin/cargo.exe')) {
    $env:CARGO_HOME = $localCargo
    $env:RUSTUP_HOME = Join-Path $repo '.privacy-work/tauri-toolchain/rustup'
    $env:PATH = (Join-Path $localCargo 'bin') + ';' + $env:PATH
}
if (-not (Get-Command cargo -ErrorAction SilentlyContinue)) { throw 'Rust/Cargo is required.' }
$env:CARGO_TARGET_DIR = Join-Path $repo '.privacy-work/tauri-target'
$env:CARGO_BUILD_JOBS = '2'
$env:MR_SERVICE_ROOT = Join-Path $repo 'dist/tauri-service'
$env:MR_APP_ROOT = $repo
$env:MR_NODE_EXE = (Get-Command node).Source
Push-Location (Join-Path $repo 'src-tauri')
try { & (Join-Path $repo 'node_modules/.bin/tauri.cmd') dev; if ($LASTEXITCODE -ne 0) { throw 'Tauri dev failed' } }
finally { Pop-Location }
