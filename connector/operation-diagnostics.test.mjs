import test from 'node:test';import assert from 'node:assert/strict';import {operationDiagnostic} from './operation-diagnostics.mjs';
import {readURL} from './desktop-policy.mjs';
test('URL failures reach MCP diagnostics without disclosing paths or secrets',()=>{
 for(const [url,code] of [['invalid','invalid_url'],['https://user:secret@example.org/private','url_not_allowed'],['https://127.0.0.1/private','private_destination']]){
  assert.throws(()=>readURL(url),e=>{assert.deepEqual(operationDiagnostic(e),{error:code,requiresReview:true,automaticRetry:false});return true});
 }
});
test('operation diagnostics use fixed codes, deny automatic retry and redact unknown errors',()=>{for(const [message,code] of [['Approval pending','approval_pending'],['Approval unavailable','approval_unavailable'],['Attachment input occupied','attachment_occupied'],['Document unavailable','document_unavailable'],['Unknown live session','session_unavailable'],['secret https://private.example/?token=secret','operation_failed']])assert.deepEqual(operationDiagnostic(new Error(message)),{error:code,requiresReview:true,automaticRetry:false});});

test('attachment stage errors are distinct and never retried',()=>{for(const [message,code] of [['Attachment selection failed','attachment_selection_failed'],['Attachment browser digest failed','attachment_browser_digest_failed']])assert.deepEqual(operationDiagnostic(new Error(message)),{error:code,requiresReview:true,automaticRetry:false})});
