// Prioritize visible form controls over long navigation menus in draft snapshots.
// This changes discovery order only; existing field filters, references and action permissions remain authoritative.
export async function formSnapshotNodes(page,{includeFilePickers=false}={}){
 const controls=':is(input:not([type=hidden]),textarea,select,button,[role=button],[role=option],[contenteditable][role=textbox],[contenteditable=plaintext-only])';
 const navigation=':is(a[href],img[alt],[role=menuitem]):not('+controls+')';
 const primary=await page.locator(controls+':visible').elementHandles();
 try{
  const secondary=await page.locator(navigation+':visible').elementHandles();
  const hiddenPickers=includeFilePickers?await page.locator('input[type=file]:not(:visible)').elementHandles():[];
  const hiddenChoices=includeFilePickers?await page.locator('input:is([type=radio],[type=checkbox]):not(:visible)').elementHandles():[];
  return [...primary,...hiddenPickers,...hiddenChoices,...secondary];
 }catch(error){await Promise.all(primary.map(h=>h.dispose().catch(()=>{})));throw error}
}
