# Guía de instalación y activación — ECOAGENT + ECOBrowser (Obscura)

Estado experimental, 26 de diciembre de 2026. Windows validado localmente; Linux pendiente de prueba real; ChatGPT Instant todavía no muestra las herramientas nuevas. No se necesita Codex para las pruebas locales.

## Requisitos y descarga
Git, Node.js 22 LTS, Obscura 0.2.9 para la arquitectura y sistema operativo correspondientes (obtener del distribuidor original, comprobar integridad y licencia; no se redistribuye el binario aquí). Para ChatGPT se requiere además un conector MCP autorizado y compatible con transporte stdio mediante el túnel oficial correspondiente. No se garantiza disponibilidad para todas las cuentas.
```sh
git clone -b feature/ecobrowser-obscura-mcp https://github.com/FUNDACIONECOPIENSAEVOLUTION/ECOAGENT-Open-Source-Browser-Automation.git
cd ECOAGENT-Open-Source-Browser-Automation
npm install
npm --prefix connector install
node --check connector/desktop.mjs
node --test tests/obscura-mcp.test.mjs tests/engine-router.test.mjs tests/obscura-public-probe.test.mjs
```
No ejecutar sobre una instalación existente sin copia de seguridad. Consultar [perfiles OS](OS-PROFILES.md), [seguridad](SECURITY.md) y [Chrome](CHROME.md).

## Windows
Instalar obscura.exe en C:\ECOBrowser\Obscura (o elegir otra ruta). Desde la raíz del clon, PowerShell:
```powershell
& "C:\ECOBrowser\Obscura\obscura.exe" --version
& .\scripts\start-obscura-isolated.ps1 -Executable "C:\ECOBrowser\Obscura\obscura.exe"
Test-NetConnection 127.0.0.1 -Port 8795
node scripts/check-obscura-navigation.mjs
```
El lanzador rechaza un puerto ocupado y crea almacenamiento independiente. Para arranque automático, usar una tarea de usuario al iniciar sesión que ejecute el lanzador; no ejecutar dos instancias. Si ya existe un watchdog, adaptar ese watchdog, no duplicarlo. Verificar propietario, dirección loopback y parámetro --storage-dir. No reutilizar perfiles autenticados.

## Linux (procedimiento propuesto, pendiente de validación física)
Instalar el binario adecuado en ~/.local/bin/obscura y asegurar permiso de ejecución. Requiere bash, ss (iproute2) y, opcionalmente, systemd de usuario.
```sh
chmod +x ~/.local/bin/obscura
~/.local/bin/obscura --version
mkdir -p ~/.local/share/ecobrowser ~/.config/systemd/user
install -m 700 scripts/start-obscura-isolated.sh ~/.local/share/ecobrowser/
install -m 644 deploy/linux/ecobrowser-obscura.service ~/.config/systemd/user/
systemctl --user daemon-reload
systemctl --user enable --now ecobrowser-obscura.service
systemctl --user status ecobrowser-obscura.service
ss -ltn 'sport = :8795'
node scripts/check-obscura-navigation.mjs
```
Alternativa sin systemd: ejecutar OBSCURA_EXECUTABLE="$HOME/.local/bin/obscura" bash scripts/start-obscura-isolated.sh en una terminal independiente. No ejecutar simultáneamente con systemd. Mantener Firefox/Chrome existentes.

## Seguridad y activación MCP
Nunca publicar 8795 ni habilitar --allow-private-network en el navegador público. Verificar rechazo explícito de IP privadas; un timeout no es prueba. Ejecutar desde la raíz:
```sh
node scripts/check-obscura-navigation.mjs
node scripts/check-obscura-security.mjs
```
Solo después de pasar las pruebas y confirmar almacenamiento dedicado, habilitar las dos variables en el entorno del proceso que inicia connector/desktop.mjs.
Windows PowerShell:
```powershell
$env:ECOAGENT_ENABLE_OBSCURA="1"
$env:ECOAGENT_ENABLE_OBSCURA_PROBE="1"
node scripts/check-obscura-connector.mjs
```
Linux:
```sh
export ECOAGENT_ENABLE_OBSCURA=1
export ECOAGENT_ENABLE_OBSCURA_PROBE=1
node scripts/check-obscura-connector.mjs
```
Para instalación existente, respaldar connector/desktop.mjs y engines antes de actualizar desde esta rama; comprobar compatibilidad de dependencias. Configurar las variables en el lanzador real del túnel, no solo en la terminal interactiva. En Windows con el watchdog ECOAGENT existente, guardar variables de usuario y hacer que el script lea ambas mediante [Environment]::GetEnvironmentVariable(nombre,"User"). Reiniciar únicamente el runtime autorizado (si se utiliza tunnel-client, consultar su ayuda; para alias ecoagent existente: runtimes stop ecoagent, iniciar su watchdog y comprobar runtimes status ecoagent). En Linux configurar el entorno de su propio servicio MCP, sin modificar Windows.
Actualizar catálogo del conector en ChatGPT si la interfaz ofrece esa opción. Verificar ecoagent_obscura_health y ecoagent_obscura_probe desde el chat. El primero es diagnóstico; el segundo solo navega a https://example.org/ y devuelve navigationVerified:true. No afirmar éxito remoto hasta recibir esa respuesta desde ChatGPT. navigationReady:false en health es deliberado: no existe navegación general por Obscura.

## Recuperación y límites
Desactivar ECOAGENT_ENABLE_OBSCURA_PROBE (0) y ECOAGENT_ENABLE_OBSCURA (0) en el entorno real del conector, reiniciar su runtime y restaurar respaldo si necesario. En Linux detener servicio con systemctl --user disable --now ecobrowser-obscura.service. En Windows detener solo la tarea/proceso Obscura identificado; no detener otros navegadores. Los directorios aislados pueden acumularse: limpiar únicamente los propios que no estén en uso.
No exportar cookies, credenciales, storage state ni ejecutar JavaScript arbitrario. No se ha validado protección completa de redirecciones, DNS rebinding o recursos secundarios; mantener navegación fija. Para EcoBlend, ECOOffice y otros servicios privados, diseñar conectores separados con lista de destinos y operaciones autorizados; no desactivar SSRF globalmente. Esta integración privada todavía no está implementada.

## Evidencia
Windows: Node 22.23.5, Obscura 0.2.9, 10/10 pruebas unitarias, 38 herramientas del servidor Obscura, 68 herramientas MCP locales ECOAGENT con ambas variables, navegación fija exitosa, bloqueos explícitos loopback y RFC1918 por fetch y MCP, watchdog operativo, túnel ready. El catálogo remoto aún no expone las nuevas herramientas. CI Windows/Ubuntu aprobada en ejecución 52010288595 para las pruebas de adaptador; no equivale a instalación Linux real.
