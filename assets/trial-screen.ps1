param([int]$GameProcessId, [int]$Left, [int]$Top, [int]$Width, [int]$Height, [switch]$OriginalSize, [string]$OutputPath, [int]$MaxWidth = 1200, [int]$MaxHeight = 800)
$ErrorActionPreference = 'Stop'
if ($Width -lt 100 -or $Height -lt 100 -or $Width -gt 8192 -or $Height -gt 4320) { exit 1 }
Add-Type -AssemblyName System.Drawing
Add-Type @"
using System;
using System.Runtime.InteropServices;
public static class ExileCompassTrialWindow {
    [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr handle, out uint pid);
    [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
}
"@
$null = [ExileCompassTrialWindow]::SetProcessDPIAware()
$target = [ExileCompassTrialWindow]::GetForegroundWindow()
$actualPid = [uint32]0
$null = [ExileCompassTrialWindow]::GetWindowThreadProcessId($target, [ref]$actualPid)
if ($actualPid -ne $GameProcessId) { throw 'EXILE_CAPTURE_GAME_FOCUS' }
$source = [System.Drawing.Bitmap]::new($Width, $Height)
$scale = [Math]::Min(1, [Math]::Min($MaxWidth / $Width, $MaxHeight / $Height))
if ($OriginalSize) { $scale = 1 }
$scaled = [System.Drawing.Bitmap]::new([int]($Width * $scale), [int]($Height * $scale))
$memory = [System.IO.MemoryStream]::new()
$sourceGraphics = [System.Drawing.Graphics]::FromImage($source)
$scaledGraphics = [System.Drawing.Graphics]::FromImage($scaled)
try {
    $sourceGraphics.CopyFromScreen($Left, $Top, 0, 0, $source.Size)
    if ([ExileCompassTrialWindow]::GetForegroundWindow() -ne $target) { throw 'EXILE_CAPTURE_GAME_FOCUS' }
    if ($OutputPath) { $source.Save($OutputPath, [System.Drawing.Imaging.ImageFormat]::Png) }
    $scaledGraphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBilinear
    $scaledGraphics.DrawImage($source, 0, 0, $scaled.Width, $scaled.Height)
    $scaled.Save($memory, [System.Drawing.Imaging.ImageFormat]::Png)
    [Console]::WriteLine([Convert]::ToBase64String($memory.ToArray()))
} finally {
    $sourceGraphics.Dispose()
    $scaledGraphics.Dispose()
    $source.Dispose()
    $scaled.Dispose()
    $memory.Dispose()
}
