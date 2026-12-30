# PixelFleet — Reglas del Espacio de Trabajo

> **Fuente de verdad:** La documentación activa vive únicamente en `c:\andreia\Pixelfleet\docs\` en formato HTML:
> - Portal principal: [index.html](file:///c:/andreia/Pixelfleet/index.html)
> - Estado del proyecto: [docs/project-status.html](file:///c:/andreia/Pixelfleet/docs/project-status.html)
> - Versión Web (Three.js + TS): [docs/web-migration/index.html](file:///c:/andreia/Pixelfleet/docs/web-migration/index.html)
> - GDD / Base de conocimiento: [docs/gdd/index.html](file:///c:/andreia/Pixelfleet/docs/gdd/index.html)

## 1. Alcance y Proyecto Activo
- **Proyecto activo:** `pixelfleet-web/` (**Vite + TypeScript + Three.js + PWA/Capacitor**). Sus reglas técnicas y DoD viven en [pixelfleet-web/AGENTS.md](file:///c:/andreia/Pixelfleet/pixelfleet-web/AGENTS.md).
- **Referencia histórica de assets:** `pixelfleet-mobile/` (Unity) solo como origen de modelos `.glb` y texturas si hace falta exportar nuevos assets; no desarrollar código nuevo ahí.

## 2. Documentación y Flujo General
- **Principio YAGNI:** Escribir solo lo necesario para la tarea actual.
- **Documentación HTML:** Todas las páginas activas bajo `docs/` deben incluir breadcrumbs navegables.
  - **Estado general:** actualizar [docs/project-status.html](file:///c:/andreia/Pixelfleet/docs/project-status.html) cuando cambien hitos globales o decisiones técnicas.
  - **Avance semanal:** registrar los avances de cada sesión en `docs/progress/YYYY-WXX.html` y enlazarla en `docs/project-status.html`.
  - **GDD:** mantener las fichas en `docs/gdd/` (enlazadas desde `docs/gdd/index.html`).
- **Assets 3D / Blender:** Usar las skills locales en `.agents/skills/` (`ww2-ship-module-builder`, `pixelfleet-modular-spec`, `pixelfleet-atlas-uv`).
