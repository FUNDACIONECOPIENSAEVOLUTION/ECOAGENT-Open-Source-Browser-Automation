# ECOAgent — estabilización y entrega reproducible

Inicio: 22 de diciembre de 2026. Rama inicial feature/instant-compact-browser-evaluation, PR #143.
Base verificada: b95d7b20816f8366f3f7eb8056e869ed76c83c24: CI ECOAGENT verification y Native core parity aprobados. El piloto Rust es opt-in: la medición de arranque por lote pequeño favorece JavaScript, no anunciar aceleración sin evidencia.

## Orden de trabajo
- [ ] P0: revisar cambios desde la base, regresiones, instalación actual, dependencias y modelo de amenazas. Confirmar catálogo y contratos MCP; mantener permisos, denegaciones y aprobación humana.
- [ ] P1: simular flujos con fixtures locales sin navegar sitios reales, incluyendo fallos, pérdida de red, límites, recuperación, archivos sintéticos y compatibilidad de resultados. Medir p50/p95, CPU y RAM con cargas pequeñas y grandes.
- [ ] P2: evaluar motor Rust persistente o integración nativa de bajo coste; mantener JavaScript por defecto hasta demostrar mejora medible y paridad. Cierre de procesos, límites de entrada/salida, timeout, aislamiento, cancelación y fallback local exclusivamente. No reintentar 401/403/429 con otro motor.
- [ ] P3: evaluar motores de navegador con fixtures y controles de red; no habilitar motor alternativo fuera del perímetro autorizado sin pruebas de seguridad. Rattle permanece investigación, no dependencia de producción. ROS 2 opcional y separado para telemetría simulada, nunca control de equipos reales desde la simulación.
- [ ] P4: integrar interfaces locales de archivos/descargas con rutas configurables, verificación hash, reanudación cuando sea soportada, espacio libre, consentimiento para borrar/sobrescribir y ausencia de credenciales en registros. No acceder a cuentas, disco D ni sesiones reales en CI.
- [ ] P5: preparar paquetes/release candidatos separados Windows y Linux, instalación repetible, actualización desde versión anterior, rollback, desinstalación sin pérdida de datos, checksum SHA-256, manifiesto de dependencias/licencias y guía en español. Validar en runners limpios; instalación real y medición en Dell/Mint quedan pendientes de conexión y revisión local.
- [ ] P6: verificar CI completa del SHA exacto, auditoría de dependencias, paridad, simulaciones, instalación/desinstalación y documentación; conservar evidencia de pruebas y bloqueos. No declarar estable si hay fallos o pruebas críticas pendientes. Release candidato en GitHub una vez aprobados los criterios de CI; identificar explícitamente cualquier validación en hardware pendiente.

## Reglas
Mantener perfiles Windows y Linux separados; no reemplazar el transporte MCP, automatizar ChatGPT web ni extraer cookies o credenciales, ni prometer acceso ilimitado a herramientas. ChatGPT Web Instant se selecciona manualmente y usa conectores admitidos. Preferir código abierto con licencias compatibles. No subir datos privados, secretos, binarios no verificados o dependencias sin revisión. No desactivar pruebas para conseguir CI verde. Mantener cambios pequeños, reversibles y trazables. No cambiar permisos, publicar información privada ni desplegar en el equipo apagado.

Cada iteración registra commit/PR, pruebas ejecutadas, resultados y cambios pendientes en GitHub. Revisar primero el estado de ramas y PR para evitar duplicar o sobrescribir cambios concurrentes.

## Evidencia P2 — 2026-12-22
SHA probado: 8db2e3b05cdf009b0f089453ef8e83f9a6cc8144. [CI general](https://github.com/FUNDACIONECOPIENSAEVOLUTION/ECOAGENT-Open-Source-Browser-Automation/actions/runs/51134990981): 255 pruebas aprobadas, 4 omitidas, 6 pruebas PowerShell aprobadas, auditorías npm sin vulnerabilidades detectadas. [CI nativa](https://github.com/FUNDACIONECOPIENSAEVOLUTION/ECOAGENT-Open-Source-Browser-Automation/actions/runs/51134990902): por SO 3 pruebas Rust y 12 Node aprobadas, sin omisiones.

Mediciones sintéticas en ms, 20 iteraciones por carga, proceso Rust persistente, incluyendo transporte:

| SO | Textos | JS p50/p95 | Rust p50/p95 |
|---|---:|---:|---:|
| Windows | 10 | 0.009 / 0.013 | 0.325 / 0.880 |
| Windows | 1500 | 0.194 / 0.936 | 2.326 / 6.837 |
| Windows | 5000 | 0.505 / 0.665 | 3.622 / 4.822 |
| Linux | 10 | 0.008 / 0.034 | 0.261 / 0.557 |
| Linux | 1500 | 0.141 / 0.940 | 2.030 / 9.661 |
| Linux | 5000 | 0.387 / 0.552 | 3.051 / 4.939 |

Decisión: no integrar el motor persistente en MCP ni cambiar el predeterminado JS. Rust pierde en las seis cargas tanto p50 como p95. Conservar el experimento aislado; priorizar P3/P4/P5. P2 no se marca completo: faltan mediciones CPU/RAM, pruebas de recuperación y hardware real. Los logs muestran además aviso DEP0169 de Node durante CI; investigar origen antes de atribuirlo a código propio. Las cuatro pruebas omitidas de CI general requieren revisión antes de release. No se declara estabilidad ni se modifica main.
