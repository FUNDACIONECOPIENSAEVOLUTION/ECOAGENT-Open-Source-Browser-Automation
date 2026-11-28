// ECOAGENT: diagnostico no invasivo de la extension Chrome Direct.
// No lee perfiles de Chrome, cookies, claves ni archivos privados.
import { readFile, stat } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import net from 'node:net';

const root = resolve(process.argv[2] || join(dirname(fileURLToPath(import.meta.url)), '..'));
const directory = join(root, 'extension');
const required = ['manifest.json', 'popup.html', 'popup.js', 'popup.css', 'background.js', 'background-policy.mjs'];
const report = {
  diagnostico: 'ECOAGENT Chrome Direct',
  carpeta: directory,
  archivos: {},
  manifiesto: {},
  puente_local_8793: 'no comprobado',
  instalado_en_chrome: 'no verificable desde este script',
  observaciones: [],
};

for (const name of required) {
  try {
    const s = await stat(join(directory, name));
    report.archivos[name] = s.isFile() && s.size > 0 ? 'OK' : 'VACIO_O_NO_ES_ARCHIVO';
  } catch {
    report.archivos[name] = 'FALTA';
  }
}

if (report.archivos['manifest.json'] === 'OK') {
  try {
    const m = JSON.parse(await readFile(join(directory, 'manifest.json'), 'utf8'));
    const p = Array.isArray(m.permissions) ? m.permissions : [];
    const hp = Array.isArray(m.host_permissions) ? m.host_permissions : [];
    const minimal = p.includes('activeTab') && p.includes('scripting') && p.every(v => ['activeTab', 'scripting', 'storage', 'nativeMessaging', 'alarms'].includes(v));
    const loopbackOnly = hp.length === 1 && hp[0] === 'http://127.0.0.1:8793/*';
    const valid = m.manifest_version === 3 && m.action?.default_popup === 'popup.html' && m.background?.service_worker === 'background.js' && p.includes('alarms') && minimal && loopbackOnly;
    report.manifiesto = { valido: valid, version: m.version ?? 'desconocida', permisos_minimos: minimal, puente_solo_local: loopbackOnly };
    if (!valid) report.observaciones.push('Revisar manifest.json: version 3, popup y permisos esperados.');
  } catch {
    report.manifiesto = { valido: false, error: 'JSON no valido' };
  }
}

// Consulta TCP corta; solo determina si alguien escucha en loopback:8793.
// No envia tokens, solicitudes HTTP ni datos de usuario.
report.puente_local_8793 = await new Promise(done => {
  const socket = net.connect({ host: '127.0.0.1', port: 8793 });
  let finished = false;
  const finish = value => { if (finished) return; finished = true; socket.destroy(); done(value); };
  socket.setTimeout(700);
  socket.once('connect', () => finish('ESCUCHA (identidad del servicio no verificada)'));
  socket.once('error', () => finish('NO_ESCUCHA'));
  socket.once('timeout', () => finish('SIN_RESPUESTA'));
});

if (Object.values(report.archivos).some(v => v !== 'OK')) report.observaciones.push('Descargar/restaurar los archivos de extension.');
if (report.puente_local_8793 === 'NO_ESCUCHA') report.observaciones.push('El puente Chrome Direct puede iniciarse al abrir ECOAGENT Studio; no implica que el conector MCP falle.');
report.observaciones.push('Para comprobar instalacion real: abrir chrome://extensions, localizar ECOAGENT Direct y verificar que este habilitada.');
console.log(JSON.stringify(report, null, 2));
process.exitCode = report.manifiesto.valido && Object.values(report.archivos).every(v => v === 'OK') ? 0 : 1;
