# ECOAGENT — Handoff operativo consolidado
Fecha: 28 de noviembre de 2026 (Colombia).
Base verificada: main 431990657c1bd443f8f1748ac26055ef57fa276a.
Este documento registra evidencia, no una declaración de finalización.

## Contrato real
- ChatGPT Web invocó el conector ECOAGENT Web y recibió salud OK, modo local-stdio, versión 0.67.0, Chrome principal y Chromium alternativo.
- Comparación exacta de nombres: desktop.mjs en main registra 59 herramientas; el conector disponible en esta conversación expone las mismas 59, sin diferencias. Coincidencia de nombres no demuestra igualdad de versiones, esquemas ni comportamiento.
- remote.mjs ya implementa Streamable HTTP con autenticación y tools.mjs registra tres herramientas del lector Cloud. Es otro transporte, no el inventario del conector activo. No se necesita duplicarlo ni exponer Studio.
- Chrome Direct: 0.7.7, pollState stale. Sesiones independientes: 0, límite 4. Historial de envíos: vacío.
- El comando direct_status requiere un identificador de trabajo; no es una consulta global de salud.

## Ramas y pruebas
- PR87 fusionada: a48ddd16e9141d6c7e7b2cc7901b880118ab97a2, referencias visuales.
- PR89 fusionada: 431990657c1bd443f8f1748ac26055ef57fa276a, transporte anónimo HTTPS GET/HEAD, validación DNS y protección de red. CI posterior 46215345428 aprobada.
- PR88 abierta, pruebas aprobadas, candidato específico Comeet, no instalar como solución general.
- PR86 abierta, HEAD df323691807f6e8bc1b8958f45afe6222ba36a21; workflows 46211230836 y 46211227397 fallidos. La prueba profile-browser.integration.mjs ya se ejecuta con xvfb-run -a. Chromium informa falta de autorización gráfica y DISPLAY. El filtrado de entorno es hipótesis, no causa definitivamente verificada. No se ha corregido ese fallo. No fusionar sin revisión del alcance y pruebas.
- Handoff original de Work permanece en fix/web-readiness-and-destination-diagnostics/docs/HANDOFF.md.

## Evidencia externa de esta sesión
Lectura real mediante ecoagent_local_read de https://minciencias.gov.co/convocatorias/todas: HTTP 200, outcome ok, título Convocatorias Minciencias | Minciencias, 68 enlaces y 2 campos detectados. Es lectura pública, no candidatura ni prueba de la revisión recién fusionada en Windows.
EA-TRIPLETEN-001: el propietario confirmó con capturas que el formulario aparece en Chrome normal al pulsar Solicita este trabajo. El conector anterior devolvió operation_failed, requiresReview=true, automaticRetry=false. No se repitió la operación bloqueada. No hay envío ni comprobante. CV en inglés vigente y teléfono profesional no verificados para este formulario.

## Criterios de cierre
1. Revisar diferencias de ramas y separar lectura pública anónima de acceso a sesiones autenticadas. Conservar validación de red, credenciales, autorización y límites de la plataforma.
2. Verificar CI de la revisión exacta, luego instalación Windows y salud del transporte existente; evitar cambios de contrato innecesarios.
3. Verificar watchdog mediante diagnóstico local del Programador de tareas. No asumir que el problema de ventanas está resuelto ni ocultar la ejecución.
4. Verificar documentos autorizados dentro del espacio de trabajo; conservar comprobación de tamaño, tipo, integridad y aprobación específica del envío. No almacenar CV ni datos de candidaturas en Git.
5. Prueba real por capacidad compatible: abrir, inspeccionar, preparar campos y documentos verificados, relevo humano si procede, confirmar envío y obtener comprobante. Registrar bloqueos sin reintentos automáticos.
6. Cerrar únicamente con evidencia externa verificable o declarar el impedimento.

## Límites de esta sesión
No se modificó el motor, no se creó un nuevo túnel, no se habilitaron destinos ni perfiles, no se instaló software en Windows. La versión instalada sigue informando 0.67.0. El SHA instalado no se verificó nuevamente.

## Aceptación documental posterior — 28 nov 2026 Colombia
Se transfirió un PDF real de candidatura generado en ChatGPT (75.339 bytes), mediante el protocolo file_transfer existente: begin, append en dos bloques de 49.152 y 26.187 bytes, finish, verificación SHA-256 y consulta independiente del inventario. El receptor confirmó received=true, submitted=false y coincidencia exacta del tamaño y hash. No se publicó el PDF ni su contenido, identificadores de transferencia o datos personales en GitHub. El archivo se mantiene temporalmente en el vault (TTL 15 minutos), no es un adjunto externo ni una candidatura enviada. No fue necesario modificar el motor: la preparación de bytes se realizó en la conversación. La automatización general de referencias de archivos todavía no constituye una API nativa integrada en el conector. EA-TRIPLETEN-001 sigue bloqueada en el acceso al destino anteriormente rechazado; no se reintentó ni se envió el formulario. El historial de envíos no se considera prueba de éxito hasta tener comprobante real.
