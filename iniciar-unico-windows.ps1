$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
$port = 8790
if ($env:ECOAGENT_LOCAL_PORT) {
    $port = 0
    if (-not [int]::TryParse($env:ECOAGENT_LOCAL_PORT, [ref]$port) -or $port -lt 1024 -or $port -gt 65535) { throw 'Puerto invalido' }
}
$mutex = New-Object System.Threading.Mutex($false, "Local\ECOAGENT-REST-$port")
$owned = $false
try {
    try { $owned = $mutex.WaitOne(0) } catch [System.Threading.AbandonedMutexException] { $owned = $true }
    if (-not $owned) { Write-Host 'ECOAGENT ya esta activo o iniciando.'; return }
    $listener = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue
    if ($listener) {
        Write-Host "Puerto $port ocupado. Se conserva la instancia existente; no se inicia ni se cierra otro proceso."
        return
    }
    & (Join-Path $PSScriptRoot 'iniciar.ps1')
    if ($LASTEXITCODE -ne 0) { throw "ECOAGENT termino con codigo $LASTEXITCODE" }
} finally {
    if ($owned) { $mutex.ReleaseMutex() }
    $mutex.Dispose()
}
