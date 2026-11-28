// Autonomous mode accepts only bounded scrolling; no labels, credentials or page contents.
export const allowedOrigins=Object.freeze(['https://example.org','https://www.undp.org','https://www.grants.gov','https://www.globalgiving.org','https://www.ungm.org','https://www.minciencias.gov.co','https://minciencias.gov.co']);
export function scrollJob(job,scope){
 if(!scope||!allowedOrigins.includes(scope.origin)||!Number.isInteger(scope.tabId)||job?.origin!==scope.origin||!Array.isArray(job.steps)||job.steps.length!==1||! /^[a-f0-9-]{36}$/.test(job.id||''))return null;
 const step=job.steps[0];return step?.op==='scroll'&&['up','down'].includes(step.direction)?{id:job.id,direction:step.direction}:null;
}
