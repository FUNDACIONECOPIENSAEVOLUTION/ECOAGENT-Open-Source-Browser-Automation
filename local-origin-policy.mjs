// Policy helper only. No network calls, no implicit grants.
export function localOrigin(raw) {
  const u = new URL(raw);
  if (!['http:', 'https:'].includes(u.protocol) ||
      !['127.0.0.1', '[::1]'].includes(u.hostname) ||
      u.username || u.password) throw Error('Origen local no permitido');
  return u.origin;
}
export function authorizeLocal(raw, grants, operation, now=Date.now()) {
  const origin=localOrigin(raw);
  return Array.isArray(grants) && grants.some(g =>
    g && g.origin===origin && Number.isFinite(g.expiresAt) &&
    g.expiresAt>now && Array.isArray(g.operations) &&
    g.operations.includes(operation));
}
