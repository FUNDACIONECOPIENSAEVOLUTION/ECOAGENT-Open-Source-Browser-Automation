[CmdletBinding()]
param([switch]$Register,[switch]$Remove,[switch]$EnableApprovalUI,[switch]$EnableVisibleBrowser)
$ErrorActionPreference='Stop'
$root='D:\ECOAGENT'
$task='ECOAGENT Native Tunnel Watchdog'
$script=Join-Path $root 'scripts\watch-native-tunnel.ps1'
if($Register -and $Remove){throw 'Choose Register or Remove'}
if($Remove){
 if(Get-ScheduledTask -TaskName $task -ErrorAction SilentlyContinue){Unregister-ScheduledTask -TaskName $task -Confirm:$false}
 Write-Host 'Watchdog removed; tunnel left unchanged.'
 return
}
if($Register){
 if(!(Test-Path -LiteralPath $script -PathType Leaf)){throw 'Install reviewed script in D:\ECOAGENT\scripts first'}
 $user=[Security.Principal.WindowsIdentity]::GetCurrent().Name
 $args='-NoProfile -NonInteractive -WindowStyle Minimized -ExecutionPolicy RemoteSigned -File "'+$script+'"'
 if($EnableApprovalUI){$args+=' -EnableApprovalUI'}
 if($EnableVisibleBrowser){$args+=' -EnableVisibleBrowser'}
 $action=New-ScheduledTaskAction -Execute 'powershell.exe' -Argument $args -WorkingDirectory $root
 $logon=New-ScheduledTaskTrigger -AtLogOn -User $user
 $repeat=New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(2) -RepetitionInterval (New-TimeSpan -Minutes 5)
 $principal=New-ScheduledTaskPrincipal -UserId $user -LogonType Interactive -RunLevel Limited
 $settings=New-ScheduledTaskSettingsSet -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Minutes 3) -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries
 Register-ScheduledTask -TaskName $task -Action $action -Trigger @($logon,$repeat) -Principal $principal -Settings $settings -Force|Out-Null
 Write-Host 'Watchdog registered for current signed-in user; checks every five minutes indefinitely plus logon.'
 return
}
$tunnel=Join-Path $root 'tools\tunnel-client\tunnel-client.exe'
$profile=Join-Path $root 'local-config\tunnel-profiles'
$node=Join-Path $root 'tools\node-v22.23.5-win-x64\node.exe'
$desktop=Join-Path $root 'connector\desktop.mjs'
$policy=Join-Path $root 'scripts\native-watchdog-policy.mjs'
$state=Join-Path $root 'local-config'
foreach($p in @($tunnel,$node,$desktop,$policy,(Join-Path $root '.env.local'),$state)){
 if(!(Test-Path -LiteralPath $p)){throw 'Required existing ECOAGENT component missing'}
}
# Share the installer lock so maintenance and watchdog never run concurrently.
try{$guard=[IO.File]::Open((Join-Path $state 'maintenance.lock'),[IO.FileMode]::OpenOrCreate,[IO.FileAccess]::ReadWrite,[IO.FileShare]::None)}
catch [IO.IOException]{Write-Host 'Maintenance or watchdog active; skipping.';return}
$oldKey=[Environment]::GetEnvironmentVariable('CONTROL_PLANE_API_KEY','Process')
$oldUI=[Environment]::GetEnvironmentVariable('ECOAGENT_ENABLE_APPROVAL_UI','Process')
$oldVisible=$env:ECOAGENT_VISIBLE_BROWSER
$statePath=Join-Path $state 'native-watchdog-status.json'
$decision=$null
function Get-Policy([string]$Operation,[string]$Output,[int]$ExitCode,$Prior){
 # Logs are passed through stdin only, never exposed in command-line arguments.
 # Unexpected or huge output is not sufficient evidence for automatic reconnect.
 if($Output.Length -gt 262144){$Output='unrecognized oversized output';$ExitCode=1}
 $request=[ordered]@{operation=$Operation;output=$Output;exitCode=$ExitCode;prior=$Prior}
 $result=($request|ConvertTo-Json -Depth 6 -Compress | & $node $policy 2>$null | Out-String)
 if($LASTEXITCODE -ne 0){throw 'Watchdog policy unavailable'}
 return ($result|ConvertFrom-Json)
}
function Record([string]$status,[bool]$block=$false){
 if($null -eq $decision){$decision=[pscustomobject]@{attempts=2;blocked=$true;lastAttemptUtc=$null}}
 $obj=[ordered]@{utc=[DateTime]::UtcNow.ToString('o');status=$status;attempts=$decision.attempts;blocked=([bool]($block -or $decision.blocked));lastAttemptUtc=$decision.lastAttemptUtc}
 # Persist the reserved attempt before any connect. A terminated task must not
 # accidentally gain a fresh retry budget. Atomic replacement under the lock.
 $temp=Join-Path $state ('native-watchdog-status.'+[Guid]::NewGuid().ToString('N')+'.tmp')
 try{
  $obj|ConvertTo-Json -Compress|Set-Content -LiteralPath $temp -Encoding UTF8
  if(Test-Path -LiteralPath $statePath){
   if((Get-Item -LiteralPath $statePath).Attributes -band [IO.FileAttributes]::ReparsePoint){throw 'Refuse linked watchdog state'}
   [IO.File]::Replace($temp,$statePath,$null)
  }
  else{[IO.File]::Move($temp,$statePath)}
 }finally{if(Test-Path -LiteralPath $temp){Remove-Item -LiteralPath $temp -Force}}
 Write-Host $status
}
try{
 $prior=$null
 if(Test-Path -LiteralPath $statePath){
  try{
   $item=Get-Item -LiteralPath $statePath
   if($item.Length -gt 4096 -or ($item.Attributes -band [IO.FileAttributes]::ReparsePoint)){throw 'Invalid watchdog state'}
   $prior=Get-Content -LiteralPath $statePath -Raw|ConvertFrom-Json
   if($null -eq $prior){throw 'Empty watchdog state'}
  }catch{$prior=[pscustomobject]@{invalid=$true}}
 }
 $status=(& $tunnel runtimes status ecoagent 2>&1|Out-String)
 $exit=$LASTEXITCODE
 $decision=Get-Policy 'decide' $status $exit $prior
 if($decision.action -ne 'connect'){Record $decision.status;return}
 $list=(& $tunnel runtimes list 2>&1|Out-String)
 if($LASTEXITCODE -ne 0 -or $list -notmatch '(?m)^ecoagent[ \t]+(tunnel_[a-zA-Z0-9]+)[ \t]*\r?$'){Record 'existing_alias_unavailable' $true;return}
 $id=$Matches[1]
 # No stopping or process killing. A positively identified stopped/disconnected
 # runtime and a persisted budget are required before official reconnect.
 $line=Get-Content -LiteralPath (Join-Path $root '.env.local')|Where-Object {$_ -match '^\s*CONTROL_PLANE_API_KEY\s*='}|Select-Object -First 1
 if(!$line){Record 'credential_missing' $true;return}
 $env:CONTROL_PLANE_API_KEY=($line -split '=',2)[1].Trim().Trim('"').Trim("'")
 if(!$env:CONTROL_PLANE_API_KEY){Record 'credential_empty' $true;return}
 if($EnableApprovalUI){$env:ECOAGENT_ENABLE_APPROVAL_UI='1'}
 if($EnableVisibleBrowser){$env:ECOAGENT_VISIBLE_BROWSER='1'}
 Record 'attempt_started'
 $connectOutput=(& $tunnel runtimes connect --alias ecoagent --tunnel-id $id --profile ecoagent --profile-dir $profile --runtime-api-key 'env:CONTROL_PLANE_API_KEY' --mcp-command 'D:/ECOAGENT/tools/node-v22.23.5-win-x64/node.exe --use-system-ca D:/ECOAGENT/connector/desktop.mjs' 2>&1|Out-String)
 $connectExit=$LASTEXITCODE
 $classified=(Get-Policy 'classify' $connectOutput $connectExit $null).status
 if($classified -in @('rate_limited','quota','authorization','session_review')){Record $classified $true;return}
 if($connectExit -ne 0){Record 'connect_failed';return}
 for($i=0;$i -lt 15;$i++){
  $s=(& $tunnel runtimes status ecoagent 2>&1|Out-String)
  $rc=$LASTEXITCODE
  $classified=(Get-Policy 'classify' $s $rc $null).status
  if($classified -eq 'ready'){
   $decision=Get-Policy 'decide' $s $rc $null
   Record 'reconnected';return
  }
  if($classified -in @('rate_limited','quota','authorization','session_review')){Record $classified $true;return}
  Start-Sleep -Seconds 2
 }
 Record 'connection_not_ready'
}catch{Record 'watchdog_error' $true;throw 'ECOAGENT watchdog failed; no credentials printed.'}
finally{
 [Environment]::SetEnvironmentVariable('CONTROL_PLANE_API_KEY',$oldKey,'Process')
 [Environment]::SetEnvironmentVariable('ECOAGENT_ENABLE_APPROVAL_UI',$oldUI,'Process')
 [Environment]::SetEnvironmentVariable('ECOAGENT_VISIBLE_BROWSER',$oldVisible,'Process')
 $guard.Dispose()
}
