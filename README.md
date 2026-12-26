# ECOAGENT — navegador y conector nativo para ChatGPT Web

**Dos instalaciones independientes:** [ECOAGENT Windows y ECOAGENT Linux — política de ramas, perfiles y conexiones](docs/OS-PROFILES.md).

## ECOBrowser + Obscura (experimental)
[Guía de instalación y activación Windows/Linux](docs/OBSCURA-INSTALL-ES.md). Windows validado localmente; Linux e invocación desde ChatGPT Instant pendientes.

## Estado comprobado (28 de noviembre de 2026)
- Rama main, código ECOAGENT **v0.67.0**; la comprobación del conector MCP local devolvió `ok: true`, `mode: local-stdio`, `version: 0.67.0`.
- Chrome instalado es el motor principal y Chromium el alternativo. La confirmación del conector **no confirma** la instalación de la extensión, el emparejamiento de Chrome Direct ni una postulación real.
- La extensión **ECOAGENT Direct v0.5.0** (`extension/`) usa `activeTab`, `scripting` y un puente restringido a `127.0.0.1:8793`. La revisión humana controla la inspección de metadatos; no envía credenciales ni ejecuta acciones remotas de escritura.
- El código v0.67.0 declara **56 herramientas MCP** y añade `ecoagent_direct_inspect` y `ecoagent_direct_status`. La lista mostrada en ChatGPT puede estar desactualizada hasta reconectar el plugin.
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

## Licencia / License

El código propio y la documentación técnica de ECOAGENT se distribuyen bajo la licencia [MIT](LICENSE). Se permite usar, modificar y redistribuir el software, incluso comercialmente, conservando los avisos exigidos por la licencia. Los logos y la identidad institucional no se incluyen en la autorización de marca; las dependencias y materiales de terceros mantienen sus licencias. Véase [NOTICE.md](NOTICE.md).

Original software and technical documentation are licensed under MIT. Third-party materials and branding are covered by their respective notices. Contributions are welcome; please retain applicable copyright notices and submit changes through pull requests.
