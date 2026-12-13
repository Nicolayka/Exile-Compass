param([Parameter(Mandatory=$true)][string]$ConfigPath)
$ErrorActionPreference = 'Stop'
$watchMutex = [System.Threading.Mutex]::new($false, 'Local\MarketRitual.GameLauncher')
$watchOwned = $false
try {
    try { $watchOwned = $watchMutex.WaitOne(0) } catch [System.Threading.AbandonedMutexException] { $watchOwned = $true }
    if (-not $watchOwned) { exit }
    $sessionId = (Get-Process -Id $PID).SessionId
    $wasRunning = $false
    while ($true) {
        try { $config = Get-Content -LiteralPath $ConfigPath -Raw -Encoding UTF8 | ConvertFrom-Json } catch { break }
        if (-not $config.enabled) { break }
        $gameRunning = [bool](Get-Process -Name 'PathOfExile*' -ErrorAction SilentlyContinue | Where-Object { $_.SessionId -eq $sessionId -and $_.MainWindowTitle -eq 'Path of Exile 2' } | Select-Object -First 1)
        if ($gameRunning -and -not $wasRunning) {
            $appProcessName = if ($config.exePath) { [System.IO.Path]::GetFileNameWithoutExtension($config.exePath) } else { 'MarketRitual' }
            $appRunning = Get-Process -Name $appProcessName -ErrorAction SilentlyContinue | Where-Object { $_.SessionId -eq $sessionId }
            if (-not $appRunning -and $config.exePath -and (Test-Path -LiteralPath $config.exePath -PathType Leaf)) {
                try { Start-Process -FilePath $config.exePath -WorkingDirectory (Split-Path -LiteralPath $config.exePath) -WindowStyle Hidden | Out-Null } catch { }
            }
        }
        # Closing MarketRitual while the game stays open must not relaunch it.
        $wasRunning = $gameRunning
        Start-Sleep -Seconds 3
    }
} finally {
    if ($watchOwned) { $watchMutex.ReleaseMutex() }
    $watchMutex.Dispose()
}
