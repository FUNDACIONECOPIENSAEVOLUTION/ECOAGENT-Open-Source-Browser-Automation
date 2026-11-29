// HTML accept is a picker hint; Playwright does not enforce it.
// Check exact file metadata before requesting approval or selecting a file.
export function acceptsDocument(accept,document){
 if(!document||typeof document.name!=='string'||typeof document.mimeType!=='string')return false;
 const rules=String(accept||'').split(',').map(s=>s.trim().toLowerCase()).filter(Boolean);
 if(!rules.length)return true;
 const name=document.name.toLowerCase(),mime=document.mimeType.toLowerCase();
 return rules.some(rule=>rule.startsWith('.')?name.endsWith(rule):rule.endsWith('/*')?mime.startsWith(rule.slice(0,-1)):rule===mime);
}
export function validateAttachmentSelection(target,documents){
 if(!target||!Array.isArray(documents)||documents.length<1||documents.length>4)throw Error('Invalid attachment');
 if(target.existingFiles)throw Error('Attachment input occupied');
 if(documents.length>1&&!target.multiple)throw Error('Input does not accept multiple documents');
 if(documents.some(d=>!acceptsDocument(target.accept,d)))throw Error('Attachment file type not accepted');
 if(new Set(documents.map(d=>d.name)).size!==documents.length)throw Error('Duplicate filenames');
}
