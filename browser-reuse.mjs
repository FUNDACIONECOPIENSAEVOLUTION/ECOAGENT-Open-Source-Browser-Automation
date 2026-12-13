// Select an existing exact HTTP(S) route in the existing browser context.
// This helper never creates tabs, grants permissions or changes browser profiles.
export function normalizedRoute(raw) {
  const u = new URL(raw);
  if (!['http:', 'https:'].includes(u.protocol) || u.username || u.password)
    throw new Error('URL no permitida');
  return u.href;
}
export async function reuseTab(context, raw, {authorize} = {}) {
  const target = normalizedRoute(raw);
  if (typeof authorize !== 'function' || await authorize(target) !== true)
    throw new Error('Origen o ruta no autorizado');
  const page = context.pages().find(p => {
    try { return !p.isClosed() && normalizedRoute(p.url()) === target; }
    catch { return false; }
  });
  if (!page) return null;
  await page.bringToFront();
  if (page.isClosed() || normalizedRoute(page.url()) !== target)
    throw new Error('La pestana cambio durante la seleccion');
  return page;
}
