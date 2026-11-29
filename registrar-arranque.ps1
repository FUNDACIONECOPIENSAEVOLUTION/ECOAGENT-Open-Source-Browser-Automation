[CmdletBinding()]
param([switch]$EnableLegacyRest,[switch]$DisableLegacyRest,[switch]$StopLegacyRest)
$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
if ($root -ne 'D:\ECOAGENT') { throw 'Registrar desde D:\ECOAGENT únicamente' }
$taskName = 'ECOAGENT Local'
if ($EnableLegacyRest -and $DisableLegacyRest) { throw 'Choose EnableLegacyRest or DisableLegacyRest' }
if ($StopLegacyRest -and !$DisableLegacyRest) { throw 'StopLegacyRest requires DisableLegacyRest' }
$task = Get-ScheduledTask -TaskName $taskName -TaskPath '\' -ErrorAction SilentlyContinue
# Never disable/stop a task that has been repurposed or belongs to another component.
if ($task) {
    $actions = @($task.Actions)
    if ($actions.Count -ne 1 -or $actions[0].Execute -notmatch '(?i)(^|[\\/])powershell(?:\.exe)?$' -or $actions[0].Arguments -notmatch '(?i)-File\s+"?D:\\ECOAGENT\\arrancar-ecoagent\.ps1(?:"|\s|$)') {
        throw 'ECOAGENT Local task action differs from the legacy REST launcher; review manually.'
    }
}
if ($DisableLegacyRest) {
    if (!$task) { Write-Host 'Legacy REST startup task not installed.'; return }
    Disable-ScheduledTask -TaskName $taskName -TaskPath '\' | Out-Null
    if ($StopLegacyRest) { Stop-ScheduledTask -TaskName $taskName -TaskPath '\' }
    Write-Host 'Legacy REST automatic startup disabled. Native MCP tunnel and watchdog unchanged.'
    return
}
if (!$EnableLegacyRest) {
    Write-Host 'Native MCP does not require the legacy REST server on port 8790.'
    Write-Host 'Use -DisableLegacyRest to disable the existing legacy startup or -EnableLegacyRest to explicitly register it.'
    return
}
$exe = Join-Path $root 'arrancar-ecoagent.ps1'
if (-not (Test-Path $exe)) { throw 'Falta arrancar-ecoagent.ps1' }
$action = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument ('-NoProfile -WindowStyle Minimized -ExecutionPolicy RemoteSigned -File "'+$exe+'" -NoBrowser') -WorkingDirectory $root
$user = [System.Security.Principal.WindowsIdentity]::GetCurrent().Name
$trigger = New-ScheduledTaskTrigger -AtLogOn -User $user
$principal = New-ScheduledTaskPrincipal -UserId $user -LogonType Interactive -RunLevel Limited
$settings = New-ScheduledTaskSettingsSet -MultipleInstances IgnoreNew -ExecutionTimeLimit ([TimeSpan]::Zero)
Register-ScheduledTask -TaskName $taskName -TaskPath '\' -Action $action -Trigger $trigger -Principal $principal -Settings $settings -Force | Out-Null
Write-Host 'Legacy REST automatic startup enabled explicitly. Native MCP watchdog unchanged.'
