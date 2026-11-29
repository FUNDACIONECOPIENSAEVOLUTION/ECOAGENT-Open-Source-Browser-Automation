Fecha / rama / base / HEAD:
2026-11-28 Colombia; fix/web-readiness-and-destination-diagnostics.
Base: 9939ac9a57d667de5864f7d42f3b550fabfd4850. HEAD: commit que contiene este archivo.
Objetivo de este lote:
Navegación pública sin catálogo y perfiles persistentes solicitados por el propietario.
Archivos modificados y motivo (máx. 8 líneas):
- desktop-policy/public-network y tests: navegación pública, DNS fijado, redirects explícitos.
- desktop-live/local-read/desktop-sessions: mismo motor y continuidad de navegación.
- profile-store/browser-engine y tests: perfiles propios separados con ventana visible.
- desktop/desktop.integration: 61 herramientas; perfiles, pausa humana y preflight.
- public-browser/profile-browser.integration + CI: navegador y persistencia sintéticos.
- direct-queue/domain-catalog/approval-ui: separar Direct del motor independiente.
- human-auth/mission-policy/operation-diagnostics y tests: permisos y errores fijos.
- README/WEB-READINESS/HANDOFF: evidencia, limitaciones y continuación.
Pruebas ejecutadas / resultados / CI URL:
node --test: 161 aprobadas, 1 omitida Windows, 0 fallas (Node 24 Linux).
SDK, HTTP MCP con backend simulado y desktop stdio: aprobadas; auditoría npm: 0 vulnerabilidades.
Prueba local bloqueada por sandbox. CI inicial pasó formularios/adjuntos; detectó redirección.
Se corrigió con navegación explícita y se añadieron regresiones de pestañas/historial.
CI de la revisión actual: consultar PR 86.
Pruebas reales: destino, etapa, evidencia pública permitida o motivo de bloqueo:
Conector instalado: salud OK 0.67.0; lectura example.org HTTP 200 anterior al cambio.
Nuevo código: Chromium bloqueado por sandbox del host; conexión Node ECONNREFUSED.
No hubo envío, publicación social ni edición de perfil.
Pendientes P0/P1 (con archivo o función y siguiente paso ejecutable):
P0: CI + instalación Windows exacta y aceptación pública fuera del catálogo antiguo.
P0: remote.mjs/tools.mjs solo exponen lectura; integrar mismo motor con MCP remoto autenticado.
P1: desktop-live.mjs: validar perfiles/SSO reales; completar APIs y documentos generales.
P1: probar carga/descarga/envío real autorizado y registrar evidencia verificable.
Instalación local: revisión instalada; revisión candidata; comandos verificados si proceden:
Informe recibido declara instalada 17d4996; esta sesión comprobó versión, no SHA instalado.
D:/F: no accesibles desde Linux; no se instaló ni desplegó esta revisión.
Decisiones, limitaciones, riesgos y cambios sin aprobación explícita:
El usuario exige cualquier web pública; se elimina catálogo del motor independiente.
Se preservan bloqueo de red privada, TLS, sandbox y permisos de escritura existentes.
Perfiles nativos sin exportar cookies/contraseñas; apertura bloquea observación hasta retorno local.
No se implementa transporte web completo ni se afirma compatibilidad universal.
PR URL y estado:
https://github.com/FUNDACIONECOPIENSAEVOLUTION/ECOAGENT-Open-Source-Browser-Automation/pull/86
Borrador; no fusionar sin CI y aceptación Windows.
