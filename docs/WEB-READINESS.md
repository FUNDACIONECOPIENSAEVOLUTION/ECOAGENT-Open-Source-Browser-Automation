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
| Perfiles propios | Implementados institucional/profesional/personal para Chromium y Chrome, ventana visible y almacenamiento nativo. La prueba sintética debe validar persistencia; SSO real pendiente. |
| Facebook, Instagram, LinkedIn | Sin prueba completa de operación autenticada. |
| ChatGPT web | `remote.mjs` registra solo tres herramientas de lectura mediante `tools.mjs`; no las 61 operaciones de `desktop.mjs`. Falta integrar el mismo motor con el transporte web autenticado. |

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
3. Completar descarga general y lectura de documentos y formularios dinámicos
   con APIs de terceros; validar perfiles y autenticación real con el propietario.
4. Ejecutar aceptación real de carga, descarga y envío autorizado; comprobar
   recibo o estado persistente. No marcar el objetivo completo hasta entonces.

## Perfiles persistentes del mismo motor

`ecoagent_profiles` lista solo nombre, motor, existencia y uso. `ecoagent_profile_open`
acepta `profile: institutional|professional|personal`, `engine: chromium|chrome`
y una URL pública. Chromium es la opción predeterminada de esta herramienta.
No importa el perfil habitual de Chrome ni acepta rutas arbitrarias.

La ventana abre con automatización y vistas pausadas. El propietario inicia
sesión en el navegador y pulsa «Devolver control» en Studio. Las cookies y
almacenamiento web quedan en el perfil nativo local; no se exportan al modelo.
Las contraseñas guardadas dependen del gestor nativo y del sistema operativo:
no se extraen, no se devuelven por MCP y no se ha probado su guardado automático.
No equivale a habilitar Google Sync en Chromium.

Los perfiles se almacenan fuera del repositorio, separados por cuenta y motor,
reutilizando la validación `profilePath` existente. Se impide abrir dos veces
el mismo perfil simultáneamente. Al cerrar la ventana se libera la sesión;
los datos del perfil permanecen. Una nueva apertura vuelve al modo humano.

Durante el control humano se permiten solicitudes nativas a destinos públicos
para iniciar sesión, incluida navegación entre proveedores. Todo acceso remoto
al contenido queda pausado; las redirecciones de POST 307/308 no se repiten.
La prueba automatizada usa exclusivamente cookies y texto sintéticos, nunca
una cuenta real ni contraseñas. Falta la aceptación Windows/SSO del propietario.


## Importación nativa de archivos ChatGPT (candidata, pendiente de aceptación)

El flujo Base64 existente recibió un PDF sintético de 329 bytes y verificó el
hash SHA-256 en el conector local 0.67.0. La recuperación de bytes del PDF real
en otra conversación devolvió un error de autorización del host: localizar
un documento en la biblioteca no equivale a disponer de sus bytes.

La herramienta local nueva `ecoagent_import_chatgpt_file` declara
`_meta["openai/fileParams"] = ["file"]` y los cuatro campos oficiales del
objeto de archivo (download_url y file_id obligatorios; mime_type y file_name
opcionales). Referencia: https://developers.openai.com/plugins/reference
El host debe entregar una referencia autorizada, no una ruta sandbox inventada.
Si no aporta file_name se necesita name explícito.

La importación usa GET HTTPS, DNS público fijado y origen exacto permitido,
sin cookies, credenciales ni redirecciones; 25 MiB como máximo y 20 segundos.
Por defecto se admite https://files.oaiusercontent.com. Si el host oficial
entrega otro origen, el propietario debe verificarlo y configurar la lista
exacta en ECOAGENT_CHATGPT_FILE_ORIGINS (separada por comas); nunca admitir
comodines ni orígenes de LAN. No registrar URLs firmadas. Se validan extensión,
firma PDF/OOXML, tamaño y hash en el almacén. La importación no adjunta a un
formulario ni envía una postulación. Sigue siendo necesaria la autorización
de la acción externa y la verificación de recibo.

Validación pendiente: CI del nuevo código, instalar en Windows, volver a
escanear herramientas del plugin, seleccionar un archivo real de la biblioteca
con autorización del host y comparar tamaño/hash del inventario. Esta
herramienta se registra en desktop.mjs; no se afirma que el servidor remoto
de tres herramientas la exponga todavía. Si el host no permite seleccionar
el archivo, usar el panel local de selección explícita como alternativa.
Nunca publicar CV ni contenido privado en GitHub para transferirlo.
