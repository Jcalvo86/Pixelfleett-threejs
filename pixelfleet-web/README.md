# PixelFleet Web (Three.js + TypeScript)

Migración web modular de **PixelFleet TD** orientada a PC (8 GB RAM) y Android (PWA / Capacitor).

## Comandos principales
- `npm run dev` — Inicia el servidor Vite en `http://localhost:5178`.
- `npm run typecheck` — Verificación estricta de TypeScript (`tsc --noEmit`).
- `npm test` — Ejecuta las pruebas unitarias con Vitest.
- `npm run build` — Genera el bundle de producción en `dist/` con Service Worker y manifiesto PWA.

## Android (Capacitor)
1. Generar la carpeta nativa Android (una sola vez): `npm run cap:init-android`
2. Compilar y sincronizar el build web hacia Android: `npm run cap:sync`
3. Abrir en Android Studio para compilar APK/AAB: `npm run cap:open`
