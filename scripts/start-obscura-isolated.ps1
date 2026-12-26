# Experimental dedicated instance. Does not replace the existing watchdog.
param([string]$Executable = 'C:\ECOBrowser\Obscura\obscura.exe')
$ErrorActionPreference = 'Stop'
if (-not (Test-Path -LiteralPath $Executable -PathType Leaf)) { throw 'Obscura executable missing' }
if (Get-NetTCPConnection -LocalPort 8795 -State Listen -ErrorAction SilentlyContinue) { throw 'Port 8795 already occupied; do not reuse an existing session' }
$state = Join-Path $env:LOCALAPPDATA ('ECOBrowser\isolated-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $state | Out-Null
Remove-Item Env:OBSCURA_ALLOW_PRIVATE_NETWORK -ErrorAction SilentlyContinue
# Global storage option precedes the MCP subcommand.
$argsList = @('--storage-dir', ('"' + $state + '"'), 'mcp', '--http', '--host', '127.0.0.1', '--port', '8795')
$p = Start-Process -FilePath $Executable -ArgumentList $argsList -PassThru -WindowStyle Hidden
Start-Sleep -Seconds 5
$listeners = @(Get-NetTCPConnection -LocalPort 8795 -State Listen -ErrorAction SilentlyContinue)
if ($listeners.Count -ne 1 -or $listeners[0].LocalAddress -ne '127.0.0.1' -or $listeners[0].OwningProcess -ne $p.Id) {
    Stop-Process -Id $p.Id -ErrorAction SilentlyContinue
    throw 'Dedicated loopback listener not verified'
}
[pscustomobject]@{ ProcessId=$p.Id; StorageDirectory=$state; Endpoint='http://127.0.0.1:8795/mcp'; NetworkIsolationVerified=$false }
