# ECOAGENT Recovery Windows: additive, read-only diagnostics, no runtime restart.
[CmdletBinding()]
param([switch]$ValidateKey)
$ErrorActionPreference='Stop'
if($env:OS -ne 'Windows_NT'){throw 'Windows profile only'}
$root='D:\ECOAGENT'
$tunnel=Join-Path $root 'tools\tunnel-client\tunnel-client.exe'
function Markers([string]$Body){
    [ordered]@{
        invalid_api_key=($Body -match '(?i)\binvalid_api_key\b')
        http_401=($Body -match '\b401\b')
        http_403=($Body -match '\b403\b')
        http_429=($Body -match '\b429\b')
        http_404=($Body -match '\b404\b')
        session_terminated=($Body -match '(?i)session (terminated|expired)|invalid session id')
        network_error=($Body -match '(?i)\bnetwork_error\b|DNS resolution failed')
    }
}
function Test-LocalComponent([int]$Port,[string]$Path){
    $res=$null
    try{
        $req=[Net.HttpWebRequest]::Create("http://127.0.0.1:$Port$Path")
        $req.Proxy=$null
        $req.AllowAutoRedirect=$false
        $req.Timeout=3000
        $res=$req.GetResponse()
        $reader=New-Object IO.StreamReader($res.GetResponseStream())
        try{
            $chars=New-Object char[] 262144
            $n=$reader.ReadBlock($chars,0,$chars.Length)
            $body=[string]::new($chars,0,$n)
            [ordered]@{http=[int]$res.StatusCode;markers=(Markers $body)}
        }finally{$reader.Dispose()}
    }catch [Net.WebException]{
        if($_.Exception.Response){
            $res=$_.Exception.Response
            [ordered]@{http=[int]$res.StatusCode}
        }else{[ordered]@{http=$null}}
    }finally{if($res){$res.Dispose()}}
}
$baseline=$null
if(Test-Path (Join-Path $root 'scripts\diagnose-ecoagent.ps1')){
    try{$baseline=& (Join-Path $root 'scripts\diagnose-ecoagent.ps1') | ConvertFrom-Json}catch{}
}
$ports=@()
# Exact executable path; never read process command lines or dump environment.
$processes=@(Get-Process -Name 'tunnel-client' -ErrorAction SilentlyContinue|Where-Object {$_.Path -eq $tunnel})
foreach($proc in $processes){
    $listeners=@(Get-NetTCPConnection -OwningProcess $proc.Id -State Listen -ErrorAction SilentlyContinue|Where-Object {$_.LocalAddress -eq '127.0.0.1'})
    foreach($port in @($listeners.LocalPort|Sort-Object -Unique)){
        $health=[ordered]@{}
        foreach($path in @('/healthz','/readyz','/health/mcp','/health/control-plane','/health/response-delivery')){
            $health[$path]=Test-LocalComponent $port $path
        }
        $ports += [ordered]@{port=$port;health=$health}
    }
}
$watchdog='unverified'
try{
    $task=Get-ScheduledTask -TaskName 'ECOAGENT Native Tunnel Watchdog' -ErrorAction SilentlyContinue
    $watchdog=if($task){[string]$task.State}else{'not_registered'}
}catch{}
$watchdogRecovery='unverified'
try{
    $statusPath=Join-Path $root 'local-config\native-watchdog-status.json'
    if(Test-Path -LiteralPath $statusPath -PathType Leaf){
        $item=Get-Item -LiteralPath $statusPath
        if($item.Length -le 4096 -and -not ($item.Attributes -band [IO.FileAttributes]::ReparsePoint)){
            $st=Get-Content -LiteralPath $statusPath -Raw|ConvertFrom-Json
            $known=@('ready','reconnected','attempt_started','ambiguous_status','cooldown','manual_review_required','authorization','quota','rate_limited','session_review','existing_alias_unavailable','credential_missing','credential_empty','connect_failed','connection_not_ready','watchdog_error')
            if($st.status -in $known){
                $watchdogRecovery=[ordered]@{status=$st.status}
                if($st.attempts -is [int] -and $st.attempts -ge 0 -and $st.attempts -le 2){$watchdogRecovery['attempts']=$st.attempts}
                if($st.blocked -is [bool]){$watchdogRecovery['blocked']=$st.blocked}
            }
        }
    }
}catch{}
$key=$null
try{
    if($env:CONTROL_PLANE_API_KEY){$key=$env:CONTROL_PLANE_API_KEY}
    elseif(Test-Path (Join-Path $root '.env.local')){
        $line=Get-Content (Join-Path $root '.env.local')|Where-Object {$_ -match '^\s*CONTROL_PLANE_API_KEY\s*='}|Select-Object -First 1
        if($line){$key=($line -split '=',2)[1].Trim().Trim('"').Trim("'")}
    }
    $report=[ordered]@{profile='ecoagent-windows';baseline=$baseline;runtime_processes=$processes.Count;diagnostics=$ports;watchdog=$watchdog;watchdog_recovery=$watchdogRecovery;credential_present=([bool]$key);remoteVerified=$false}
    if($ValidateKey){
        if(!$key){
            $secret=Read-Host 'Windows runtime key (hidden)' -AsSecureString
            $ptr=[Runtime.InteropServices.Marshal]::SecureStringToBSTR($secret)
            try{$key=[Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr)}finally{[Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr);$secret.Dispose()}
        }
        $status=$null
        if($key -and $key -notmatch '[\r\n]'){
            $req=[Net.HttpWebRequest]::Create('https://api.openai.com/v1/models')
            $req.Proxy=$null;$req.AllowAutoRedirect=$false;$req.Timeout=12000
            $req.Headers['Authorization']='Bearer '+$key
            $res=$null
            try{$res=$req.GetResponse();$status=[int]$res.StatusCode}
            catch [Net.WebException]{if($_.Exception.Response){$res=$_.Exception.Response;$status=[int]$res.StatusCode}}
            finally{if($res){$res.Dispose()}}
        }
        $report['models_http']=$status
    }
    $report|ConvertTo-Json -Depth 10
}finally{$key=$null;$line=$null;$req=$null}
