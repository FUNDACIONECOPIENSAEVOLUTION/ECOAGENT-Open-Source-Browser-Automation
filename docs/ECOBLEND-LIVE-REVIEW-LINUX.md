# ECOAGENT: navegación general y revisión EcoBlend Linux
Mantener todas las herramientas públicas existentes. ecoagent_request_domains request_view permite pedir un nuevo origen público HTTPS, con aprobación local, resolución pública y navegación acotada; ecoagent_live_open, live_inspect y preview conservan sus políticas. No garantiza acceso a todos los sitios ni saltar autenticación, CAPTCHA o restricciones. La navegación pública no admite loopback.

EcoBlend es un destino local específico: 8787 panel, 8788 visor y 8789 materiales. El nuevo ecoagent_ecoblend_live_review usa exclusivamente el capturador existente de 8788, con proyecto fijo y revisión comprobada. No abre 8787/8789 para control remoto ni acepta URL o rutas arbitrarias. Reutiliza review_linux.py: si el visor falta, inicia una galería temporal local y cierra solo su propio proceso al terminar. Si el visor ya existe, comprueba su identidad y lo conserva. Conserva el modo independiente de ECOAGENT. Windows no recibe esta herramienta.

Autorizar localmente un proyecto propio para hasta tres nuevas capturas en 20 minutos:
```bash
"$HOME/.local/ecoagent-node/bin/node" connector/ecoblend-live-review-linux.mjs grant job-studio-uy64pzow
```
El permiso incluye devolución de imágenes de ese proyecto al cliente MCP conectado. Revocar con revoke sin ID. Cada variante con un nuevo ID exige autorización propia. La herramienta admite status, capture y view (front, side, top, iso, top_open, iso_open). Usa el capturador fijo instalado, sin comandos libres, y verifica hashes y revisión. Si un cierre forzado deja el bloqueo .ecoagent-live.lock, revisar que no haya captura en curso antes de retirarlo localmente. El usuario puede seguir usando el flujo de capturas existentes PR 134. No publicar capturas privadas en GitHub.

Transporte Linux comprobado el 12-12-2026: ChatGPT recibió salud MCP perfil ecoagent-linux, versión 0.67.0, navegación pública HTTP 200 y estado de autorización Casa 48. La captura falló antes de esta corrección; la prueba local posterior confirmó 8788 cerrado y capturas válidas con visor temporal. La recepción automática de imágenes sigue pendiente. Las pruebas unitarias son con datos sintéticos; no validan WebGL en el equipo del operador. No afirmar que se ha completado el ciclo automático. Modificaciones geométricas siguen mediante Direct Engine autorizado y nuevas revisiones.
