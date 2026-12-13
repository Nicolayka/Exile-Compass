$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
function Get-RuntimeSha256([string]$FilePath) {
    $stream = [System.IO.File]::OpenRead($FilePath)
    $algorithm = [System.Security.Cryptography.SHA256]::Create()
    try { return [System.BitConverter]::ToString($algorithm.ComputeHash($stream)).Replace('-', '') }
    finally { $algorithm.Dispose(); $stream.Dispose() }
}
$repo = Split-Path -Parent $PSScriptRoot
$stage = Join-Path $repo '.privacy-work/windows-x86'
New-Item -ItemType Directory -Force $stage | Out-Null
$node = Join-Path $stage 'node-v22.24.0-win-x86/node.exe'
if (-not (Test-Path -LiteralPath $node)) {
    $zip = Join-Path $stage 'node-v22.24.0-win-x86.zip'
    Invoke-WebRequest 'https://nodejs.org/dist/v22.24.0/node-v22.24.0-win-x86.zip' -OutFile $zip
    if ((Get-RuntimeSha256 $zip) -ne '84d57b85e8e4feb8331359194863713979278f5d27e1c50a2cd9a83aacfb532d') { throw 'Node archive hash mismatch' }
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $archive = [System.IO.Compression.ZipFile]::OpenRead($zip)
    try {
        foreach ($name in @('node.exe', 'LICENSE')) {
            $entry = $archive.GetEntry("node-v22.24.0-win-x86/$name")
            if (-not $entry) { throw "Missing Node runtime file: $name" }
            $destination = Join-Path $stage "node-v22.24.0-win-x86/$name"
            New-Item -ItemType Directory -Force (Split-Path -Parent $destination) | Out-Null
            [System.IO.Compression.ZipFileExtensions]::ExtractToFile($entry, $destination, $true)
        }
    } finally { $archive.Dispose() }
}
if ((Get-RuntimeSha256 $node) -ne '028b5b7034737b404997f65a9f594100d8cd39e0f138e0aaa56f2c991d16909d') { throw 'Node executable hash mismatch' }
$addon = Join-Path $stage 'node_modules/uiohook-napi/build/Release/uiohook_napi.node'
if (-not (Test-Path -LiteralPath $addon)) {
    & npm install --prefix $stage --ignore-scripts --no-audit --no-fund --cpu=ia32 --os=win32 --save-exact koffi@3.5.0 uiohook-napi@1.5.5 node-gyp@12.1.0
    if ($LASTEXITCODE -ne 0) { throw 'x86 dependencies failed' }
    & node (Join-Path $stage 'node_modules/node-gyp/bin/node-gyp.js') rebuild --directory (Join-Path $stage 'node_modules/uiohook-napi') --arch=ia32 --target=22.24.0
    if ($LASTEXITCODE -ne 0) { throw 'x86 hook compilation failed' }
}
& $node -e "const assert = require('node:assert/strict'); assert.equal(process.arch, 'ia32'); assert.equal(process.version, 'v22.24.0'); require(process.argv[1]); const hook = require(process.argv[2]); assert.equal(typeof hook.start, 'function'); console.log('Node x86: native modules loaded; hooks not started');" (Join-Path $stage 'node_modules/koffi') $addon
if ($LASTEXITCODE -ne 0) { throw 'x86 native module loading failed' }
& rustup target add i686-pc-windows-msvc
if ($LASTEXITCODE -ne 0) { throw 'Rust x86 target installation failed' }
