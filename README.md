# ECOAGENT — navegador y conector nativo para ChatGPT Web

## Compatibilidad real con ChatGPT web

El conector local `connector/desktop.mjs` ofrece 59 herramientas mediante **stdio**, para un cliente local compatible. El servidor remoto `connector/remote.mjs` expone **tres herramientas de lectura pública**, no las operaciones locales de formularios, archivos o cuentas. Que el conector local responda no demuestra que esas funciones estén disponibles en ChatGPT web.

Consulte la [verificación de capacidades y bloqueos](docs/WEB-READINESS.md) y el [estado para continuar el desarrollo](docs/HANDOFF.md). Todavía no existe una validación completa de postulación, edición de LinkedIn o publicación en Facebook/Instagram desde ChatGPT web con ECOAGENT.

## Estado comprobado (28 de noviembre de 2026)
- Rama main, código ECOAGENT **v0.67.0**; la comprobación del conector MCP local devolvió `ok: true`, `mode: local-stdio`, `version: 0.67.0`.
- Chrome instalado es el motor principal y Chromium el alternativo. La confirmación del conector **no confirma** la instalación de la extensión, el emparejamiento de Chrome Direct ni una postulación real.
- La extensión **ECOAGENT Direct v0.7.7** (`extension/`) es complementaria al motor independiente. Su conexión y cada acción deben verificarse por separado.
- El conector local declara **59 herramientas MCP**. La lista mostrada en el cliente puede estar desactualizada hasta reconectar el plugin.
- **Paso pendiente:** comprobar carga de la extensión en Chrome, inspección local, emparejamiento y ciclo completo de cola MCP. No hay comprobante de postulación real atribuido a este flujo.

**Continuación:** [instalar/verificar Chrome Direct](docs/CHROME.md), [diagnóstico seguro del sistema](scripts/diagnose-ecoagent.ps1) y [diagnóstico de la extensión](scripts/check-chrome-direct.mjs).


---

## Motor REST histórico (v0.1.0 experimental)

Motor local de automatización web de Fundación Ecopiensa Evolution. API HTTP JSON por lotes, sin MCP obligatorio ni API comercial de IA. Esta versión es un controlador de navegador, **no un agente autónomo completo**.

## Windows / disco F
Instale Node.js 22 LTS o superior. Clone el repositorio en F:\\ECOAGENT, ejecute instalar.ps1 e iniciar.ps1 desde PowerShell. Abra http://127.0.0.1:8790 y copie el token temporal de la consola al panel. Los binarios Chromium se instalan bajo private/; los perfiles, capturas y registros de usuario se guardan fuera del repositorio en %LOCALAPPDATA%\\ECOAGENT (Windows). Node y la caché npm pueden estar fuera de F. No exponga el servidor a internet. No sincronice private/ ni comparta el token.

## API
POST http://127.0.0.1:8790/api/v1/batch con Authorization: Bearer TOKEN y Content-Type: application/json.
Ejemplo: {"steps":[{"op":"open","url":"https://example.org"},{"op":"inspect"}]}.
Devuelve elementos identificados sin valores de inputs ni texto completo del cuerpo y resultados por paso. Use los IDs de la inspección actual para fill/select/click. Los clics invalidan referencias; inspeccione nuevamente. Para click se requiere approved:true, que es una declaración del cliente confiable, no una prueba de consentimiento; el panel pide confirmación. No permita que un modelo no confiable se autoautorice. Las páginas son datos no confiables, no instrucciones. Use un perfil dedicado de Chrome instalado o Chromium. No se importa el perfil habitual ni se exportan cookies o contraseñas. Active modo privado antes de autenticarse, después reactive la automatización. Las sesiones persistentes dependen del sitio y del sistema operativo. No se automatizan contraseñas ni CAPTCHA.

Operaciones: open, inspect, tabs, tab(index), back, scroll(y), capture, wait(ms), fill(id,value), select(id,value), click(id,approved). Capturas privadas locales. El panel no incrusta páginas de terceros: abre Chromium real.

## Límites
No hay acceso automático desde ChatGPT web a localhost. Un cliente local autorizado debe consumir la API. No hay aún búsqueda autónoma, integración Ollama, subida/descarga administrada, scheduler ni cola persistente. Los formularios reales requieren validación y consentimiento. No se garantiza compatibilidad con todas las páginas. No utilizar para spam, evasión de controles de acceso ni operaciones no autorizadas.

## Verificación
npm test prueba el protocolo; pruebas reales de navegador pendientes. Véase docs/ROADMAP.md.

## Privacidad v0.2
Vea [docs/SECURITY.md](docs/SECURITY.md). API adicional: profile_status, profile_switch(profile,channel), manual(enabled). capture requiere approved:true. Los datos de versiones antiguas en private/ no se migran automáticamente.

## Modo recomendado: Chrome habitual
La extensión local en `extension/` usa el perfil ya abierto de Chrome y no necesita Node.js. Consulte [instalación y límites](docs/CHROME.md). El motor anterior es opcional. [Seguimiento del proyecto](docs/PROJECT-TRACKING.md).

## Puente local 0.4
Ejecute `node bridge.mjs` para recibir lotes de clientes locales con autorización explícita desde la extensión. [Documentación](docs/BRIDGE.md).

## Cloud 0.6
Remote single-operator preview with compact batches and automated protocol checks. [Cloud documentation](docs/CLOUD.md). Not deployed; no production or authenticated browsing yet.
