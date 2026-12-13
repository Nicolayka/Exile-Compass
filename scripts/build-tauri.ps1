param([switch]$Check)
$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $PSScriptRoot
$localCargo = Join-Path $repo '.privacy-work/tauri-toolchain/cargo'
$localRustup = Join-Path $repo '.privacy-work/tauri-toolchain/rustup'
if (Test-Path -LiteralPath (Join-Path $localCargo 'bin/cargo.exe')) {
    $env:CARGO_HOME = $localCargo
    $env:RUSTUP_HOME = $localRustup
    $env:PATH = (Join-Path $localCargo 'bin') + ';' + $env:PATH
}
if (-not (Get-Command cargo -ErrorAction SilentlyContinue)) { throw 'Rust/Cargo is required.' }
if (-not $env:CARGO_BUILD_JOBS) { $env:CARGO_BUILD_JOBS = '2' }
$env:CARGO_TARGET_DIR = Join-Path $repo '.privacy-work/tauri-target'
Push-Location (Join-Path $repo 'src-tauri-prototype')
try {
    if ($Check) { & cargo test; if ($LASTEXITCODE -ne 0) { throw 'Rust tests failed' } }
    else {
        & (Join-Path $repo 'node_modules/.bin/tauri.cmd') build --no-bundle
        if ($LASTEXITCODE -ne 0) { throw 'Tauri build failed' }
        $output = Join-Path $repo 'release/tauri-prototype'
        New-Item -ItemType Directory -Force $output | Out-Null
        Copy-Item -LiteralPath (Join-Path $env:CARGO_TARGET_DIR 'release/marketritual-tauri-prototype.exe') -Destination (Join-Path $output 'MarketRitual-0.1.0-tauri-prototype.exe')
    }
} finally { Pop-Location }
