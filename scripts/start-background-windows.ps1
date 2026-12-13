param([switch]$Status)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$port = 8790
$mutex = New-Object System.Threading.Mutex($false, 'Local\ECOAGENT-Background-8790')
$owned = $false
try {
    try { $owned = $mutex.WaitOne(0) } catch [System.Threading.AbandonedMutexException] { $owned = $true }
    if (-not $owned) { Write-Output 'ECOAGENT: inicio en curso'; return }
    $listeners = @(Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue)
    if ($listeners.Count) {
        Write-Output 'Puerto 8790 ocupado; se conserva el proceso existente. Identidad no verificada.'
        return
    }
    if ($Status) { Write-Output 'Puerto 8790 sin escucha'; return }
    $node = Get-ChildItem (Join-Path $root 'tools') -Directory -Filter 'node-v22*-win-x64' -ErrorAction SilentlyContinue |
        Sort-Object Name -Descending | Select-Object -First 1
    if (-not $node) { throw 'Node portable no encontrado' }
    $exe = Join-Path $node.FullName 'node.exe'
    if (-not (Test-Path -LiteralPath $exe)) { throw 'node.exe no encontrado' }
    if (-not (Test-Path -LiteralPath (Join-Path $root 'node_modules\playwright'))) { throw 'Playwright no encontrado' }
    $logs = Join-Path $env:LOCALAPPDATA 'ECOAGENT\background-logs'
    New-Item -ItemType Directory -Path $logs -Force | Out-Null
    $env:PLAYWRIGHT_BROWSERS_PATH = Join-Path $root 'tools\browsers'
    $env:ECOAGENT_LOCAL_PORT = '8790'
    $env:ECOAGENT_HIDE_TOKENS = 'true'
    $stamp = Get-Date -Format 'yyyyMMdd-HHmmss-fff'
    $p = Start-Process -FilePath $exe -ArgumentList 'server.mjs' -WorkingDirectory $root -WindowStyle Hidden -RedirectStandardOutput (Join-Path $logs "$stamp.out.log") -RedirectStandardError (Join-Path $logs "$stamp.err.log") -PassThru
    for ($i=0; $i -lt 40; $i++) {
        $p.Refresh()
        if ($p.HasExited) { throw "ECOAGENT termino: consulte $logs" }
        $ownedListener = @(Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue | Where-Object OwningProcess -eq $p.Id)
        if ($ownedListener.Count) { Write-Output "ECOAGENT REST iniciado. PID $($p.Id). Sin abrir navegador."; return }
        Start-Sleep -Milliseconds 250
    }
    throw "Inicio no confirmado; no se reinicia automaticamente. Consulte $logs"
} finally {
    if ($owned) { $mutex.ReleaseMutex() }
    $mutex.Dispose()
}
