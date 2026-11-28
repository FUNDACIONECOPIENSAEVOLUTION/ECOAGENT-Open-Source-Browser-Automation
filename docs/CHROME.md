# ECOAGENT Chrome Direct — instalación y verificación (28-11-2026)

## Alcance confirmado
- Conector MCP local v0.67.0, navegador principal Chrome y alternativa Chromium.
- Extensión Chrome Direct v0.5.0, manifiesto v3 en `extension/manifest.json`.
- La integración Chrome Direct por MCP contiene `ecoagent_direct_inspect` y `ecoagent_direct_status` en código, pero su disponibilidad en ChatGPT debe comprobarse tras recargar/reconectar el conector.
- El emparejamiento real de la extensión con Chrome y el paso completo de inspección siguen pendientes de aceptación en el equipo Windows. Salud del MCP **no** prueba que Chrome haya cargado la extensión.

## Cargar la carpeta, no los archivos
1. Abrir Chrome **en el perfil que se utilizará**, visitar `chrome://extensions` y activar **Modo desarrollador**.
2. Pulsar **Cargar extensión sin empaquetar** (o **Cargar descomprimida**, según idioma).
3. En el selector de Windows, navegar a `D:\ECOAGENT`. Seleccionar **la carpeta `extension`** y pulsar **Seleccionar carpeta**. No hay que escoger `manifest.json` ni instalar un `.crx`.
4. En estos selectores solo aparecen carpetas. Si entra en `extension` y la ventana parece vacía, **es normal**: vuelva a `D:\ECOAGENT`, seleccione `extension` y confirme.
5. Verificar que aparezca **ECOAGENT Direct**, versión **0.5.0**, activada y sin mensaje de error. Fijar su icono desde el menú de extensiones si es necesario.
6. Abrir `https://example.org` en una pestaña normal, pulsar el icono ECOAGENT y luego **Inspeccionar pestaña activa**. Debe mostrar elementos o un resultado de inspección; no probar en `chrome://extensions` porque Chrome no permite ejecutar scripts de extensiones allí.

## Diagnóstico automático de archivos y puerto
Ejecutar desde PowerShell, sin elevar permisos:

```powershell
cd D:\ECOAGENT
& ".\tools\node-v22.23.5-win-x64\node.exe" ".\scripts\check-chrome-direct.mjs"
```

Si `node.exe` está disponible en PATH también puede usar `node .\scripts\check-chrome-direct.mjs`. El script valida existencia y contenido básico de los cuatro archivos, permisos del manifiesto y si hay servicio TCP en `127.0.0.1:8793`. No modifica nada ni muestra tokens. **No puede verificar automáticamente si Chrome ha cargado la extensión**: eso se confirma visualmente en `chrome://extensions`. El puerto cerrado no significa necesariamente que el conector MCP esté caído.

## Conexión supervisada con ChatGPT
- Abrir ECOAGENT Studio en el equipo; consultar allí la clave temporal del **operador local**. No pegar la clave en ChatGPT ni GitHub.
- Con la pestaña pública en el origen correcto, abrir el popup de la extensión y usar **Puente local seguro > Consultar cola** después de ingresar la clave solo en el equipo local.
- Las solicitudes remotas de Chrome Direct **solo permiten inspección de etiquetas y metadatos**, con revisión humana y decisión explícita antes de compartir resultados. No pueden rellenar formularios, hacer clics remotos ni enviar postulaciones desde este puente.
- Si las herramientas `ecoagent_direct_inspect` y `ecoagent_direct_status` no aparecen en ChatGPT, recargar/reconectar el conector para que descubra las 56 herramientas registradas. Sin eso la extensión local puede funcionar, pero la cola MCP no se puede probar desde el chat.
- No usar páginas de autenticación ni compartir contraseñas, cookies, llaves de operador, PIN o códigos de verificación. Los formularios con estos campos se bloquean por heurística.

## Si Chrome informa error
Copiar el texto de **Errores** mostrado por la tarjeta ECOAGENT Direct. Revisar que `extension/manifest.json`, `popup.html`, `popup.js` y `popup.css` existan al mismo nivel. No seleccionar `D:\ECOAGENT` como carpeta raíz de la extensión, porque su `manifest.json` está dentro de `extension`.

## Criterio de aceptación
1. La tarjeta de la extensión aparece activa en `chrome://extensions`.
2. Inspecciona `https://example.org` en el perfil autorizado.
3. El servicio local acepta la consulta supervisada en loopback cuando Studio está activo.
4. La herramienta MCP en ChatGPT crea un trabajo de inspección, el operador lo revisa en la extensión, y la herramienta de estado confirma recepción de **metadatos permitidos**; ninguna credencial ni valor de campo se transfiere.
5. Los flujos de postulaciones reales requieren una aceptación separada con comprobante explícito; no se infiere de la instalación de Chrome.
