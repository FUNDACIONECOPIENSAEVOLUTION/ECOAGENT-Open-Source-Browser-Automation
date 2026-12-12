# ECOAGENT Windows / ECOAGENT Linux — regla de mantenimiento
Decisión del operador, 2026-12-12: mismo repositorio, dos instalaciones independientes. No intercambiar configuraciones, credenciales, procesos ni sesiones de navegador.

| | ECOAGENT Windows | ECOAGENT Linux |
|---|---|---|
| Rama de referencia | main | feature/linux-ecoblend |
| Ruta del operador | D:\ECOAGENT | ~/ECOAGENT/ECOAGENT-Open-Source-Browser-Automation |
| Perfil esperado | ecoagent-windows | ecoagent-linux |
| Navegador | Chrome, Chromium alternativo | Chromium, Node portátil Linux |
| Inicio | Lanzadores Windows existentes | scripts/start-linux.sh (servicios), scripts/start-mcp-linux.sh (stdio) |
| Configuración remota objetivo | Identidad y túnel Windows propios | Identidad y túnel Linux propios |
| EcoBlend | Instalación Windows independiente | EcoBlend Studio Integral Linux, lanzador existente |
 
## Reglas de publicación y operación
- No cambiar main para solucionar un problema exclusivo de Linux. Trabajar en PR hacia feature/linux-ecoblend. Las mejoras comunes se portan mediante PR revisada, no por sincronización ciega. No crear clones o instalaciones duplicadas.
- Verificar rama, sistema, versión y perfil antes de ejecutar una misión; si la identidad no está confirmada, no operar. No utilizar el conector Windows para controlar Linux ni viceversa.
- Mantener rutas, cachés, permisos y autorizaciones por usuario y equipo. No compartir claves, tokens ni perfiles de navegador por GitHub. No abrir puertos públicos.
- Probar por separado: Windows PowerShell/DPAPI/Chrome Direct y Linux bash/Node/Chromium/MCP; distinguir pruebas en CI de pruebas reales. Mantener el catálogo de herramientas específico de cada versión y sistema, sin asumir paridad.
- ECOAGENT funciona independientemente de EcoBlend. El visor Linux utiliza operaciones acotadas y revisión autorizada; ChatGPT dirige el ciclo iterativo de creación, evaluación y corrección. El transporte remoto es independiente del proceso unified.mjs.
- Estado real al 12 dic.: Linux commit f634321, 65 herramientas comprobadas localmente, capturas reales de Casa 48; remoto sin verificar, HTTP 429. PR 134 propone una herramienta Linux adicional; no constituye instalación ni conexión activa. El complemento privado Windows se conserva. La etiqueta de perfil Windows es una identidad objetivo; no se presume disponible en la versión instalada.
