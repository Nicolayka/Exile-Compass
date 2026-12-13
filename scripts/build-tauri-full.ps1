param([switch]$Check, [ValidateSet('x64', 'x86')][string]$Arch = 'x64')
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
$env:MR_BUILD_ARCH = $Arch
$target = if ($Arch -eq 'x86') { 'i686-pc-windows-msvc' } else { 'x86_64-pc-windows-msvc' }
if (-not $Check -and $Arch -eq 'x86') {
    & (Join-Path $PSScriptRoot 'prepare-tauri-x86.ps1')
}
Push-Location (Join-Path $repo 'src-tauri')
try {
    if ($Check) { & cargo test; if ($LASTEXITCODE -ne 0) { throw 'Rust tests failed' } }
    else {
        $arguments = @('build', '--no-bundle')
        if ($Arch -eq 'x86') { $arguments += @('--target', $target) }
        & (Join-Path $repo 'node_modules/.bin/tauri.cmd') @arguments
        if ($LASTEXITCODE -ne 0) { throw 'Tauri build failed' }
        $output = Join-Path $repo 'release/tauri'
        New-Item -ItemType Directory -Force $output | Out-Null
        $version = (Get-Content (Join-Path $repo 'package.json') -Raw | ConvertFrom-Json).version
        $binary = if ($Arch -eq 'x86') { "$target/release/MarketRitual.exe" } else { 'release/MarketRitual.exe' }
        Copy-Item -LiteralPath (Join-Path $env:CARGO_TARGET_DIR $binary) -Destination (Join-Path $output "MarketRitual-$version-tauri-win-$Arch.exe")
        & node (Join-Path $PSScriptRoot 'audit-tauri.mjs') $Arch --load-native
        if ($LASTEXITCODE -ne 0) { throw 'Runtime audit failed' }
    }
} finally { Pop-Location }
