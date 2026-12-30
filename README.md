# ⚓ PixelFleet TD (Three.js + TypeScript)

Juego de estrategia naval táctica y construcción modular de flotas con estética **Pixel Art 3D**, diseñado para correr fluido en PC y dispositivos Android (**PWA / Capacitor**).

---

## 📂 Estructura del Repositorio

- **[`pixelfleet-web/`](./pixelfleet-web/)** — Cliente web activo (**Vite + TypeScript + Three.js + Vitest + PWA/Capacitor**).
  - Dual-Arena (`PlayerArea` / `EnemyArea`), cámaras isométricas ortográficas y split-screen diagonal `1/3` en combate.
  - Grilla hexagonal (`InstancedMesh`), astillero modular 3D, balística de 2 tramos, ráfagas AA de 5 tiros, incursiones aéreas y partículas pixel-art estilo *Commandos* (`PixelParticleSystem`).
- **[`docs/`](./docs/)** — Documentación activa en HTML (y portal principal en [`index.html`](./index.html)):
  - [`docs/project-status.html`](./docs/project-status.html) — Estado general del proyecto y avances semanales.
  - [`docs/web-migration/`](./docs/web-migration/index.html) — Arquitectura, especificación de batalla (`battle-spec.html`) y roadmap.
  - [`docs/gdd/`](./docs/gdd/index.html) — Base de conocimiento del juego (barcos, armas, armadas, superestructuras y mecánicas).
- **[`AGENTS.md`](./AGENTS.md)** y **[`pixelfleet-web/AGENTS.md`](./pixelfleet-web/AGENTS.md)** — Reglas técnicas, límites de modularidad y Definition of Done (DoD) para desarrollo asistido por IA.
- **[`.agents/skills/`](./.agents/skills/)** — Skills de modelado 3D modular y atlas UV Pixel Art en Blender.

---

## 🚀 Inicio Rápido

```bash
cd pixelfleet-web
npm install
npm run dev
```

- **Juego:** `http://localhost:5178`
- **Documentación desde el menú del juego:** botón **Documentación** (`/portal.html`)

### Verificación y Build

```bash
cd pixelfleet-web
npm run typecheck   # TypeScript estricto
npm test            # Pruebas unitarias (Vitest)
npm run build       # Bundle de producción + PWA (dist/)
```

### Android (Capacitor)

```bash
cd pixelfleet-web
npm run cap:init-android   # Solo la primera vez
npm run cap:sync           # Compila y sincroniza dist/ a Android
npm run cap:open           # Abre Android Studio
```
