# ECOAGENT — perfiles de ejecución separados

Windows y Linux comparten código, pero no procesos, credenciales, rutas, perfiles ni identidad de transporte. No reemplazar el plugin ecoagent-local de Windows para iniciar Linux.

| Perfil | Rama de referencia | Lanzador |
|---|---|---|
| ecoagent-windows | main | D:\ECOAGENT\connector\desktop.mjs, Node portátil de Windows |
| ecoagent-linux | feature/linux-ecoblend | /bin/bash scripts/start-mcp-linux.sh, Node portátil Linux |

La rama Linux tiene un nuevo perfil stdio independiente del proceso unified.mjs. Este último conserva puertos 8790/8791/8080/8081, exclusivamente loopback; no demuestra conectividad con ChatGPT. El stdio Linux activa Chromium y el panel local bajo demanda, sin autoautorizar. En Linux las aprobaciones/documentos no tienen la persistencia DPAPI de Windows. No copiar credenciales de una máquina a otra. No ejecutar ambos conectores stdio en el mismo equipo simultáneamente si requieren el mismo puerto de aprobación.

## Verificación local sin reinstalar
Desde la raíz del repositorio Linux, una vez integrada esta rama:
```bash
bash -n scripts/start-mcp-linux.sh
"$HOME/.local/ecoagent-node/bin/node" connector/smoke-mcp-linux.mjs
```
El cliente de prueba inicia y cierra exclusivamente su propio proceso stdio. Comprueba negociación MCP, catálogo y salud; no abre páginas. No afecta EcoBlend ni unified.mjs.

## Configuración de un cliente MCP local compatible
```json
{
  "mcpServers": {
    "ecoagent-linux": {
      "type": "stdio",
      "command": "/bin/bash",
      "args": ["/home/evolution/ECOAGENT/ECOAGENT-Open-Source-Browser-Automation/scripts/start-mcp-linux.sh"]
    }
  }
}
```
Adaptar ruta al HOME real. Este ejemplo no se registra automáticamente en ChatGPT Web: para acceso remoto se necesita un transporte autorizado y una conexión con identidad Linux distinta de Windows. El fallo 429 del conector ECOAGENT Web sigue sin atribución exacta. No modificar su endpoint ni credenciales en esta fase. Verificar platform/profile en ecoagent_local_health antes de operar cualquier equipo. El nuevo perfil no expone el visor EcoBlend ni agrega herramientas de captura local a MCP; esas herramientas necesitan una integración específica y permiso local.
