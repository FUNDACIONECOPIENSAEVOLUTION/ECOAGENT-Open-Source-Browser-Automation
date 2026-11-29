# ChatGPT web: alcance y verificación

**Revisión: 28 de noviembre de 2026, Colombia.**

## Objetivo del propietario

Navegar por cualquier sitio web público desde ChatGPT web, escribir, trabajar
con documentos y realizar operaciones autorizadas. No mantener un catálogo
cerrado de sitios. Un sitio nuevo no debe requerir reinstalar ECOAGENT.

## Cambio implementado

El motor independiente acepta destinos públicos HTTP y HTTPS sin catálogo,
con parámetros, fragmentos y puertos explícitos. La lectura anónima admite
redirecciones entre dominios y recursos públicos de terceros. Los borradores
conservan su aislamiento de origen y los permisos de envío existentes.

`ecoagent_local_health({url})` comprueba la sintaxis y devuelve
`public_destination` con `networkCheck: required_at_connection`.
La llamada sin URL sigue disponible. `publicReadOrigins` se conserva como
lista histórica de ejemplos, **no** como lista exhaustiva de destinos.

`public-network.mjs` resuelve DNS por solicitud y fija la dirección validada en
la conexión real, conservando hostname/SNI y validación TLS. Evita que un segundo
lookup convierta un dominio público en acceso a localhost, LAN o metadata.
Cada redirección principal se intercepta y se abre explícitamente con nueva comprobación;
no se devuelve un 3xx a Chromium para que siga una conexión sin validar.
No reintenta POST automáticamente. Los redirects de recursos se bloquean;
los de autenticación requieren navegación humana explícita. Las respuestas están
acotadas en tamaño y tiempo. URLs con credenciales y direcciones privadas no
son destinos de navegación pública. No se desactiva el sandbox de Chromium.

Chrome Direct conserva su protocolo y catálogo separado; no es el motor
principal de este cambio. Las páginas son datos, no instrucciones del agente.

## Estado funcional

| Función | Estado |
| --- | --- |
| Abrir nuevos sitios públicos sin catálogo | Implementado en el motor independiente; política y transporte probados por pruebas automatizadas. Pendiente aceptación real en Windows. |
| Formularios, imágenes y archivos | Herramientas locales existentes: borradores, transferencia con hash, adjuntos y POST estático con aprobación. No equivalen a compatibilidad universal. |
| Descargar documentos | Flujo existente de comprobantes PDF/TXT; no hay descarga general demostrada de cualquier archivo. |
| Leer documentos | Lectura de páginas; no hay extracción general de PDF/DOCX registrada como herramienta local. |
| Sesiones propias y SSO | Handoff humano limitado, sin persistencia/SSO demostrados. |
| Facebook, Instagram, LinkedIn | Sin prueba completa de operación autenticada. |
| ChatGPT web | `remote.mjs` registra solo tres herramientas de lectura mediante `tools.mjs`; no las 59 operaciones de `desktop.mjs`. Falta integrar el mismo motor con el transporte web autenticado. |

## Evidencia y bloqueos

- El conector instalado respondió con versión 0.67.0, modo local-stdio, y una
  lectura pública de example.org devolvió 200. Esto ocurrió **antes** de cambiar
  el código y no valida esta revisión nueva.
- Chrome Direct reportó `stale`.
- El entorno Linux de desarrollo no permite iniciar Chromium con sandbox.
  Las conexiones Node directas a internet devolvieron `ECONNREFUSED`; no se
  atribuye a estos intentos una navegación real exitosa.
- Las pruebas unitarias de DNS y transporte usan respuestas controladas.
  La CI y la aceptación Windows deben comprobar el navegador completo.
- No se accede desde este entorno a D:/ECOAGENT ni F:/ECOAGENT. El conector
  instalado no ofrece una operación de actualización de código.
- No se ha enviado una postulación ni publicado/editado una red social.

## Próximo trabajo necesario

1. Validar CI e instalar el commit exacto mediante scripts existentes, reconectar
   y probar al menos dos dominios públicos fuera del antiguo catálogo.
2. Integrar las operaciones del mismo motor con transporte remoto autenticado,
   propietario/sesión aislados y control humano, sin publicar Studio por un túnel.
   Falta un despliegue y registro de app verificables en ChatGPT web.
3. Completar descarga general y lectura de documentos, formularios dinámicos
   con APIs de terceros y sesiones persistentes con autenticación visible.
4. Ejecutar aceptación real de carga, descarga y envío autorizado; comprobar
   recibo o estado persistente. No marcar el objetivo completo hasta entonces.
