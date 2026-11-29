// File picker compatibility is checked before approval and again before selection.
export function acceptsFile(accept,doc){
 if(!doc||typeof doc.name!=='string'||typeof doc.mimeType!=='string')return false;
 const rules=String(accept||'').split(',').map(s=>s.trim().toLowerCase()).filter(Boolean);
 const name=doc.name.toLowerCase(),mime=doc.mimeType.toLowerCase();
 return !rules.length||rules.some(r=>r.startsWith('.')?name.endsWith(r):r.endsWith('/*')?mime.startsWith(r.slice(0,-1)):r===mime);
}
export function validateFileSelection(target,docs){
 if(!target||!Array.isArray(docs)||docs.length<1||docs.length>4)throw Error('Invalid attachment');
 if(target.existingFiles>0)throw Error('Attachment input occupied');
 if(docs.length>1&&!target.multiple)throw Error('Input does not accept multiple documents');
 if(new Set(docs.map(d=>d.name)).size!==docs.length)throw Error('Duplicate filenames');
 if(docs.some(d=>!acceptsFile(target.accept,d)))throw Error('Attachment file type not accepted');
}
