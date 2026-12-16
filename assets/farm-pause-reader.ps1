param([switch]$Check, [switch]$ReadAtlas, [switch]$ReadTrialMap)
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null = [Windows.Storage.Streams.InMemoryRandomAccessStream, Windows.Storage.Streams, ContentType=WindowsRuntime]
$null = [Windows.Storage.Streams.DataWriter, Windows.Storage.Streams, ContentType=WindowsRuntime]
$null = [Windows.Graphics.Imaging.BitmapDecoder, Windows.Graphics.Imaging, ContentType=WindowsRuntime]
$null = [Windows.Graphics.Imaging.SoftwareBitmap, Windows.Graphics.Imaging, ContentType=WindowsRuntime]
$null = [Windows.Media.Ocr.OcrEngine, Windows.Media.Ocr, ContentType=WindowsRuntime]
$null = [Windows.Media.Ocr.OcrResult, Windows.Media.Ocr, ContentType=WindowsRuntime]
$null = [Windows.Globalization.Language, Windows.Globalization, ContentType=WindowsRuntime]

$asTask = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
    $_.Name -eq 'AsTask' -and $_.IsGenericMethodDefinition -and $_.GetParameters().Length -eq 1 -and
    $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'
} | Select-Object -First 1

function Await-Result($operation, [type]$resultType) {
    $task = $asTask.MakeGenericMethod($resultType).Invoke($null, @($operation))
    return $task.GetAwaiter().GetResult()
}

$engines = @()
foreach ($tag in @('en-US', 'ru-RU')) {
    $language = [Windows.Globalization.Language]::new($tag)
    if ([Windows.Media.Ocr.OcrEngine]::IsLanguageSupported($language)) {
        $engines += [Windows.Media.Ocr.OcrEngine]::TryCreateFromLanguage($language)
    }
}
if (!$engines.Count) { [Console]::WriteLine('unavailable'); exit 0 }

function Read-GameText([System.Drawing.Bitmap]$bitmap) {
    $memory = [System.IO.MemoryStream]::new()
    $stream = [Windows.Storage.Streams.InMemoryRandomAccessStream]::new()
    $writer = [Windows.Storage.Streams.DataWriter]::new($stream)
    try {
        $bitmap.Save($memory, [System.Drawing.Imaging.ImageFormat]::Bmp)
        $writer.WriteBytes($memory.ToArray())
        $null = Await-Result ($writer.StoreAsync()) ([uint32])
        $null = $writer.DetachStream()
        $stream.Seek(0)
        $decoder = Await-Result ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($stream)) ([Windows.Graphics.Imaging.BitmapDecoder])
        $pixels = Await-Result ($decoder.GetSoftwareBitmapAsync([Windows.Graphics.Imaging.BitmapPixelFormat]::Bgra8, [Windows.Graphics.Imaging.BitmapAlphaMode]::Ignore)) ([Windows.Graphics.Imaging.SoftwareBitmap])
        try {
            foreach ($engine in $engines) {
                $result = Await-Result ($engine.RecognizeAsync($pixels)) ([Windows.Media.Ocr.OcrResult])
                foreach ($line in $result.Lines) { $line.Text }
            }
        } finally { $pixels.Dispose() }
    } finally { $writer.Dispose(); $stream.Dispose(); $memory.Dispose() }
}

function Test-PauseBanner([System.Drawing.Bitmap]$bitmap) {
    foreach ($line in (Read-GameText $bitmap)) {
        $banner = $line -replace '[^\p{L}]', ''
        if ($banner -match '^(gamepaused|gameispaused|играприостановлена|игранапаузе|играпоставленанапаузу)$') { return $true }
    }
    return $false
}

if ($Check) {
    $sample = [System.Drawing.Bitmap]::new(700, 160)
    $graphics = [System.Drawing.Graphics]::FromImage($sample)
    $font = [System.Drawing.Font]::new('Arial', 36)
    try {
        $graphics.Clear([System.Drawing.Color]::Black)
        $graphics.DrawString('GAME PAUSED', $font, [System.Drawing.Brushes]::White, 100, 40)
        if (!(Test-PauseBanner $sample)) { throw 'Synthetic pause banner was not recognised' }
        $graphics.Clear([System.Drawing.Color]::Black)
        $graphics.DrawString('GAME RUNNING', $font, [System.Drawing.Brushes]::White, 100, 40)
        if (Test-PauseBanner $sample) { throw 'Unexpected pause result' }
        [Console]::WriteLine('ok')
    } finally { $font.Dispose(); $graphics.Dispose(); $sample.Dispose() }
    exit 0
}

Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public static class MarketRitualPauseWindow {
    [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr handle, out uint pid);
    [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
}
'@
$null = [MarketRitualPauseWindow]::SetProcessDPIAware()
while ($null -ne ($request = [Console]::ReadLine())) {
    try {
        $region = ConvertFrom-Json -InputObject $request
        $target = [MarketRitualPauseWindow]::GetForegroundWindow()
        $processId = [uint32]0
        $null = [MarketRitualPauseWindow]::GetWindowThreadProcessId($target, [ref]$processId)
        if (!$target.ToInt64() -or $processId -ne $region.pid) { [Console]::WriteLine('unknown'); continue }
        $bitmap = [System.Drawing.Bitmap]::new([int]$region.width, [int]$region.height)
        $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
        try {
            $graphics.CopyFromScreen([int]$region.x, [int]$region.y, 0, 0, $bitmap.Size)
            if ([MarketRitualPauseWindow]::GetForegroundWindow() -ne $target) { [Console]::WriteLine('unknown'); continue }
            if ($ReadAtlas -or $ReadTrialMap) {
                $lines = @(Read-GameText $bitmap)
                if ([MarketRitualPauseWindow]::GetForegroundWindow() -ne $target) { [Console]::WriteLine('[]'); continue }
                [Console]::WriteLine((ConvertTo-Json -InputObject $lines -Compress))
            } elseif (Test-PauseBanner $bitmap) { [Console]::WriteLine('paused') }
            else { [Console]::WriteLine('running') }
        } finally { $graphics.Dispose(); $bitmap.Dispose() }
    } catch { [Console]::WriteLine('unknown') }
}
