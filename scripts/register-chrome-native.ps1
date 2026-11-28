param(
 [Parameter(Mandatory=$true)][ValidatePattern('^[a-p]{32}$')][string]$ExtensionId,
 [Parameter(Mandatory=$true)][switch]$ConfirmInstall
)
$ErrorActionPreference='Stop'
if(!$ConfirmInstall){throw 'Explicit local installation required'}
$root=(Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$node=Join-Path $root 'tools\node-v22.23.5-win-x64\node.exe'
$entry=Join-Path $root 'connector\direct-native-host.mjs'
if(!(Test-Path -LiteralPath $node -PathType Leaf) -or !(Test-Path -LiteralPath $entry -PathType Leaf)){throw 'Native host files missing'}
# Prevent command expansion in generated launcher.
foreach($p in @($node,$entry)){if($p -match '[%!"&|<>^\r\n]'){throw 'Unsupported installation path'}}
$dir=Join-Path $env:LOCALAPPDATA 'ECOAGENT\native-host'
New-Item -ItemType Directory -Path $dir -Force | Out-Null
$launcher=Join-Path $dir 'ecoagent-direct.cmd'
$manifest=Join-Path $dir 'com.ecoagent.direct.json'
$registry='HKCU:\Software\Google\Chrome\NativeMessagingHosts\com.ecoagent.direct'
$launchText="@echo off`r`nsetlocal DisableDelayedExpansion`r`n`"$node`" `"$entry`" `"%~1`"`r`n"
$origin="chrome-extension://$ExtensionId/"
$definition=[ordered]@{name='com.ecoagent.direct';description='ECOAGENT local credential host';path=$launcher;type='stdio';allowed_origins=@($origin)}
if(Test-Path $registry){$existing=(Get-Item $registry).GetValue('');if($existing -ne $manifest){throw 'Existing native host registration differs; review manually'}}
if(Test-Path -LiteralPath $manifest){
 $old=Get-Content -LiteralPath $manifest -Raw | ConvertFrom-Json
 if(@($old.allowed_origins).Count -ne 1 -or $old.allowed_origins[0] -ne $origin){throw 'Existing extension differs; revoke and remove registration manually first'}
}
[IO.File]::WriteAllText($launcher,$launchText,[Text.Encoding]::ASCII)
[IO.File]::WriteAllText($manifest,($definition | ConvertTo-Json -Depth 4),[Text.UTF8Encoding]::new($false))
New-Item -Path $registry -Force | Out-Null
Set-Item -Path $registry -Value $manifest
Write-Host 'ECOAGENT NATIVE HOST REGISTERED (current Windows user only)' -ForegroundColor Green
