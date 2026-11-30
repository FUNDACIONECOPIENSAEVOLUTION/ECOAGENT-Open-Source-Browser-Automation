// Allowlisted structural view only. No form values, HTML, URLs, cookies or raw DOM.
const int=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
const clean=(v,max)=>typeof v==='string'?v.replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,max):'';
export function viewportMetadata(v){
 if(!v||!int(v.width,1,16384)||!int(v.height,1,16384))return {};
 const viewport={width:v.width,height:v.height};
 if(int(v.scrollY,0,100000000))viewport.scrollY=v.scrollY;
 return {viewport};
}
export function elementView(e,viewport){
 if(!e||typeof e!=='object')return {};
 const out={};
 for(const key of ['required','disabled','readOnly','inViewport','optionsTruncated'])if(typeof e[key]==='boolean')out[key]=e[key];
 if(int(e.maxLength,0,1000000))out.maxLength=e.maxLength;
 const b=e.bounds;
 if(viewport&&b&&int(b.x,0,viewport.width-1)&&int(b.y,0,viewport.height-1)&&int(b.width,1,viewport.width-b.x)&&int(b.height,1,viewport.height-b.y))out.bounds={x:b.x,y:b.y,width:b.width,height:b.height};
 if(typeof e.role==='string')out.role=clean(e.role,30);
 if(e.tag==='select'&&Array.isArray(e.options))out.options=e.options.slice(0,20).map(o=>({label:clean(o?.label,100),disabled:o?.disabled===true})).filter(o=>o.label);
 return out;
}
export function sharedView(x){
 const view=viewportMetadata(x?.viewport);
 // Context is explicitly reviewed locally before sharing. No input values are collected.
 if(Array.isArray(x?.context))view.context=x.context.slice(0,12).map(v=>clean(v,240)).filter(Boolean);
 return view;
}
