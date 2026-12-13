#!/usr/bin/env python3
"""ECOAGENT Recovery Linux: read-only diagnosis or explicitly authorized foreground tunnel.
No installs, credential writes, process-wide kills or Windows operations.
"""
import argparse, getpass, http.client, json, os, pathlib, re, shlex, shutil, signal, subprocess, sys, tempfile, time, urllib.request, urllib.error
from runtime_policy_linux import classify, retry_delay
ROOT=pathlib.Path(__file__).resolve().parent.parent
TUNNEL=ROOT/"tools/tunnel-client/tunnel-client"
NODE=pathlib.Path.home()/".local/ecoagent-node/bin/node"
ID=re.compile(r"tunnel_(?:[a-z0-9]{4}_|_)?[a-z0-9]{32}\Z")
def command(args,timeout=15,env=None):
    try:
        p=subprocess.run([str(x) for x in args],cwd=ROOT,env=env,capture_output=True,text=True,timeout=timeout)
        return p.returncode,p.stdout+"\n"+p.stderr
    except (OSError,subprocess.TimeoutExpired):
        return -1,""
def version(args,pattern):
    rc,out=command(args)
    m=re.search(pattern,out)
    return m.group(0) if rc==0 and m else "unverified"
def markers(body):
    # Never return raw logs, paths, IDs, command lines or credentials.
    return {x:bool(re.search(p,body,re.I)) for x,p in {
        "invalid_api_key":r"\binvalid_api_key\b","http_401":r"\b401\b",
        "http_403":r"\b403\b","http_429":r"\b429\b",
        "session_terminated":r"session (terminated|expired)","network_error":r"\bnetwork_error\b|DNS resolution failed"}.items()}
def tunnel_pids():
    found=[]
    for p in pathlib.Path("/proc").iterdir():
        if not p.name.isdecimal(): continue
        try:
            exe=(p/"exe").readlink()
            if exe.name in ("tunnel-client","tunnel-client-runtime"): found.append(int(p.name))
        except OSError: pass
    return found
def ports_for(pids,output):
    rows=[]
    for line in output.splitlines():
        parts=line.split()
        if len(parts)<5:continue
        addr=parts[3]
        m=re.fullmatch(r"(?:127\.0\.0\.1|\[::1\]):(\d+)",addr)
        if not m:continue
        for pid in pids:
            if re.search(r"pid="+str(pid)+r"(?:,|\))",line):
                rows.append((pid,int(m.group(1)),addr.startswith("[")))
    return sorted(set(rows))
def probe(port,ipv6=False):
    out={}
    for path in ("/healthz","/readyz","/health/mcp","/health/control-plane","/health/response-delivery"):
        conn=http.client.HTTPConnection("::1" if ipv6 else "127.0.0.1",port,timeout=3)
        try:
            conn.request("GET",path)
            r=conn.getresponse()
            out[path]={"http":r.status,"markers":markers(r.read(262144).decode("utf-8","replace"))}
        except (OSError,http.client.HTTPException):out[path]={"http":None}
        finally:conn.close()
    return out
def local_key():
    if os.environ.get("CONTROL_PLANE_API_KEY"):return os.environ["CONTROL_PLANE_API_KEY"]
    p=ROOT/".env.local"
    if p.is_file() and not p.is_symlink():
        try:
            if p.stat().st_size<=65536:
                for line in p.read_text().splitlines():
                    m=re.fullmatch(r"\s*CONTROL_PLANE_API_KEY\s*=\s*(.*?)\s*",line)
                    if m:return m.group(1).strip("'\"")
        except (OSError,UnicodeError):pass
    return ""
class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,*args,**kwargs):return None
def models_status(key):
    # Direct TLS, fixed official host, no redirect or response body returned.
    if not key or '\n' in key or '\r' in key:return None
    request=urllib.request.Request("https://api.openai.com/v1/models",headers={"Authorization":"Bearer "+key})
    try:
        with urllib.request.build_opener(urllib.request.ProxyHandler({}),NoRedirect()).open(request,timeout=12) as r:return r.status
    except urllib.error.HTTPError as e:
        code=e.code;e.close();return code
    except (OSError,ValueError):return None
def mcp_local():
    rc,out=command([NODE,ROOT/"connector/smoke-mcp-linux.mjs"],timeout=50)
    try:
        obj=json.loads(out.strip())
        if rc==0 and obj.get("ok") is True and obj.get("profile")=="ecoagent-linux" and obj.get("platform")=="linux":
            return {k:obj[k] for k in ("ok","installation","profile","platform","architecture","version","browserEngine","tools","remoteVerified")}
    except (ValueError,KeyError):pass
    return {"ok":False,"remoteVerified":False}
def recovery_log_markers():
    root=pathlib.Path.home()/".local/state/ecoagent-recovery"
    if not root.is_dir():return {}
    files=[]
    for p in root.glob("linux-*.log"):
        try:
            st=p.lstat()
            if p.is_file() and not p.is_symlink() and st.st_uid==os.getuid():
                files.append((st.st_mtime,p))
        except OSError:pass
    if not files:return {}
    try:
        p=max(files)[1]
        fd=os.open(p,os.O_RDONLY|os.O_NOFOLLOW|os.O_NONBLOCK)
        with os.fdopen(fd,"rb") as f:
            f.seek(max(0,os.fstat(f.fileno()).st_size-262144))
            body=f.read(262144).decode("utf-8","replace")
            return {**markers(body),"diagnosis":classify(body)}
    except OSError:return {}
def diagnose(validate=False):
    rc,branch=command(["git","branch","--show-current"])
    rc2,sha=command(["git","rev-parse","--short","HEAD"])
    pids=tunnel_pids()
    ss_rc,ss=command(["ss","-ltnp"])
    ports=ports_for(pids,ss)
    aliases_rc,aliases=command([TUNNEL,"runtimes","list"])
    known_aliases=[name for name in ("ecoagent-linux","ecoagent") if re.search(r"(?m)^"+name+r"\s+",aliases)]
    data={"profile":"ecoagent-linux","branch":branch.strip() if rc==0 and re.fullmatch(r"[\w./-]+\n?",branch.strip()) else "unverified",
          "commit":sha.strip() if rc2==0 and re.fullmatch(r"[a-f0-9]{7,40}",sha.strip()) else "unverified",
          "node":version([NODE,"--version"],r"v\d+\.\d+\.\d+"),"tunnel":version([TUNNEL,"--version"],r"v?\d+\.\d+\.\d+"),
          "browsers":{x:bool(shutil.which(x)) for x in ("chromium","chromium-browser","google-chrome","brave-browser","firefox")},
          "playwright_cache":(pathlib.Path.home()/".cache/ecoagent/browsers").is_dir(),
          "local_mcp":mcp_local(),"runtime_processes":len(pids),"port_discovery_ok":ss_rc==0,
          "diagnostics":[{"port":p,"health":probe(p,v6)} for _,p,v6 in ports],
          "known_local_aliases":known_aliases,"runtime_list_ok":aliases_rc==0,"recovery_log_markers":recovery_log_markers(),
          "credential_present":bool(local_key()),"remoteVerified":False}
    if validate:
        key=local_key() or getpass.getpass("Clave runtime Linux (no se mostrará): ")
        data["models_http"]=models_status(key)
    print(json.dumps(data,indent=2),flush=True)
def connect():
    import fcntl
    base=pathlib.Path.home()/".local/state/ecoagent-recovery"
    base.mkdir(parents=True,exist_ok=True,mode=0o700)
    with os.fdopen(os.open(base/"runtime.lock",os.O_CREAT|os.O_RDWR|os.O_NOFOLLOW,0o600),"r+") as handle:
        try:fcntl.flock(handle,fcntl.LOCK_EX|fcntl.LOCK_NB)
        except BlockingIOError:raise SystemExit("Recuperación en curso")
        return approved_connect()

def approved_connect():
    if tunnel_pids() or command(['ss','-ltnp'])[0]!=0:raise SystemExit("Existe un túnel local o no se pueden verificar procesos/puertos; no se inicia otro.")
    if not TUNNEL.is_file() or not NODE.is_file():raise SystemExit("Faltan rutas existentes; no se reinstala.")
    if not mcp_local().get("ok"):raise SystemExit("MCP local no verificado.")
    tid=getpass.getpass("ID del túnel exclusivo de Linux (NO el de Windows): ").strip()
    if not ID.fullmatch(tid):raise SystemExit("ID inválido.")
    if input("Confirma que es un túnel distinto al de Windows [LINUX]: ").strip()!="LINUX":raise SystemExit("Cancelado.")
    key=getpass.getpass("Credencial runtime de Linux (Enter para usar la existente local): ").strip() or local_key()
    if not key:raise SystemExit("No hay credencial.")
    status=models_status(key)
    print("API /v1/models:",status,flush=True)
    if status==401:raise SystemExit("Credencial inválida. No se inicia.")
    if status==429:raise SystemExit("HTTP 429 en la prueba de acceso. Espere antes de solicitar otro runtime.")
    # 403 on Models can be valid for a restricted Tunnels-only runtime key.
    env={k:v for k,v in os.environ.items() if not k.startswith(("CONTROL_PLANE_","MCP_","TUNNEL_CLIENT_","HARPOON_","ADMIN_UI_","HEALTH_","OPENAI_"))}
    env["CONTROL_PLANE_API_KEY"]=key
    # A restricted runtime key is not an admin key. Do not invoke tunnel CRUD.
    # The operator selects the distinct tunnel in Platform; doctor and live polling
    # validate runtime access. Never request elevated privileges for this step.
    cmd=shlex.join(["/bin/bash",str(ROOT/"scripts/start-mcp-linux.sh")])
    return supervise(tid,cmd,env)

def supervise(tid,cmd,env):
    for attempt in range(3):
        if tunnel_pids():raise SystemExit("Ya existe otro runtime")
        rc,diagnosis=run_once(tid,cmd,env)
        delay=retry_delay(diagnosis,attempt) if rc else None
        print("Estado local",diagnosis["reason"],"espera",delay,flush=True)
        if delay is None:return rc
        try:time.sleep(delay)
        except KeyboardInterrupt:return 0

def run_once(tid,cmd,env):
    with tempfile.TemporaryDirectory(prefix="ecoagent-linux-recovery-") as tmp:
        url=pathlib.Path(tmp)/"health.url"
        args=[TUNNEL,"run","--admin-ui.enabled","--control-plane.tunnel-id",tid,"--mcp.command",cmd,"--health.listen-addr","127.0.0.1:0","--health.url-file",str(url)]
        # Check the exact local target and credential presence before starting.
        rc,preflight=command([TUNNEL,"doctor",*args[2:]],timeout=45,env=env)
        print("Doctor:",{"ok":rc==0,"markers":markers(preflight)},flush=True)
        if rc!=0:return rc,classify(preflight)
        if tunnel_pids():raise SystemExit("Otro runtime inició durante la comprobación; se cancela.")
        url.unlink(missing_ok=True)
        # Existing profile is not overwritten. No key is included in process arguments.
        # The foreground terminal owns this one runtime. Keep logs private.
        logdir=pathlib.Path.home()/".local/state/ecoagent-recovery"
        logdir.mkdir(parents=True,exist_ok=True,mode=0o700)
        fd,logpath=tempfile.mkstemp(prefix="linux-",suffix=".log",dir=logdir)
        child=None
        def stop(*_):raise KeyboardInterrupt
        for sig in (signal.SIGINT,signal.SIGTERM,signal.SIGHUP):signal.signal(sig,stop)
        with os.fdopen(fd,"w+b") as log:
            try:
                child=subprocess.Popen(args,cwd=ROOT,env=env,stdout=log,stderr=log,start_new_session=True)
                print("Runtime Linux iniciado. Diagnóstico en otra terminal; cierre aquí para detener solamente este runtime.",flush=True)
                print("No se ha comprobado comunicación remota.",flush=True)
                for _ in range(50):
                    if child.poll() is not None:break
                    try:
                        u=url.read_text().strip()
                        m=re.fullmatch(r"http://127\.0\.0\.1:(\d+)/?",u)
                        if m and 1<=int(m.group(1))<=65535:
                            port=int(m.group(1))
                            print("Panel de diagnóstico local: http://127.0.0.1:"+str(port)+"/ui#logs",flush=True)
                            print("Diagnóstico inicial:",json.dumps(probe(port)),flush=True)
                            break
                    except OSError:pass
                    time.sleep(.2)
                rc=child.wait()
                log.seek(max(0,os.fstat(log.fileno()).st_size-65536))
                return rc,classify(log.read(65536).decode("utf-8","replace"))
            except KeyboardInterrupt:return 0,dict(reason="stopped",wait=None)
            finally:
                if child is not None:
                    try:os.killpg(child.pid,signal.SIGTERM)
                    except ProcessLookupError:pass
                    try:child.wait(timeout=8)
                    except subprocess.TimeoutExpired:
                        try:os.killpg(child.pid,signal.SIGKILL)
                        except ProcessLookupError:pass
                        child.wait()
                print("Runtime propio detenido. No se alteró Windows ni EcoBlend.",flush=True)
def main():
    if sys.platform!="linux":raise SystemExit("Recovery exclusivo de Linux.")
    p=argparse.ArgumentParser(description=__doc__)
    g=p.add_mutually_exclusive_group();g.add_argument("--validate-key",action="store_true");g.add_argument("--connect",action="store_true")
    a=p.parse_args()
    if a.connect:return connect()
    diagnose(a.validate_key)
if __name__=="__main__":sys.exit(main())
