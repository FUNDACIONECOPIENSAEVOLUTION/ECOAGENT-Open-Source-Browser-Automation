// Strict allowlist for the separately invoked local EcoBlend visual QA.
export function allowedViewerRequest(raw,method){
 if(!['GET','HEAD'].includes(method))return false;
 try{
  const u=new URL(raw);
  if(u.origin!=='http://127.0.0.1:8788'||u.username||u.password||u.search||u.hash)return false;
  return u.pathname==='/'||u.pathname==='/api/projects'||/^\/model\/job-[A-Za-z0-9_-]+\/demo\.glb$/.test(u.pathname)||/^\/vendor\/three\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_.-]+\.js$/.test(u.pathname);
 }catch{return false}
}
