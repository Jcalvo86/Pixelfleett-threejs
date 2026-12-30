# PixelFleet Web (Three.js + TypeScript) — Reglas de Arquitectura y DoD

## 1. Fuente de Verdad
- Diseño, GDD y especificación de batalla: `../docs/gdd/index.html` y `../docs/web-migration/battle-spec.html`.
- No inventar mecánicas fuera del GDD ni omitir fases de combate, rangos tácticos o jerarquía de slots.

## 2. Stack y Restricciones Técnicas
- **Stack estricto:** Vite + TypeScript (`strict: true`) + Three.js + HTML/CSS para UI.
- **Sin dependencias pesadas:** Prohibido añadir frameworks de juego (Babylon, PlayCanvas), motores de física completos (Ammo/Rapier) o librerías pesadas de UI salvo aprobación explícita.
- **Límite de tamaño por archivo:** Máximo **250–300 líneas** por archivo `.ts`. Si un módulo crece más, dividir por responsabilidad (ej. cinemática vs. disparo).
- **Patrón arquitectónico:** **Orquestador-Mediador + Event Bus Tipado** (`src/core/EventBus.ts`).
  - *Call down, emit up*: los orquestadores llaman métodos de hijos; los hijos emiten eventos tipados.
  - Prohibido que la lógica de combate importe el DOM (`document.*`) o viceversa: la UI solo escucha eventos y despacha comandos.

## 3. Reglas de Arte Pixel Art y Rendimiento (PC 8 GB RAM + Android gama media)
- **Modelos:** Exclusivamente `.glb` cargados vía `AssetManager`.
- **Texturas Pixel Art:** Toda textura de barco, módulo, mar o VFX DEBE configurarse con:
  - `magFilter = THREE.NearestFilter`
  - `minFilter = THREE.NearestFilter`
  - `generateMipmaps = false`
  - `colorSpace = THREE.SRGBColorSpace`
- **Cero alocaciones en `update(dt)`:** Prohibido `new THREE.Vector3()`, `new THREE.Quaternion()`, `new THREE.Raycaster()` o `new Mesh()` dentro del loop por frame. Reutilizar vectores scratch a nivel de módulo y usar `ObjectPool` para proyectiles, aviones y VFX.
- **Draw calls controlados:** Grilla hexagonal en `InstancedMesh`, materiales compartidos por esquema de facción, y `renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5))`.
- **Limpieza obligatoria (`dispose`):** Al cambiar de pantalla (`ScreenRouter`), desuscribir todos los listeners del `EventBus`, liberar geometrías/targets creados dinámicamente y limpiar timers.
- **Controles táctiles primero:** Toda interacción (cámara, selección de torretas, botones del HUD) debe usar `PointerEvent` y tener áreas táctiles mínimas de `44×44 px`.

## 4. Definition of Done (DoD) por Tarea / Hito
Una tarea NO está terminada hasta cumplir todos estos puntos:
1. `npm run typecheck` (`tsc --noEmit`) pasa con 0 errores.
2. `npm run build` (Vite) genera el bundle sin warnings críticos.
3. Si toca lógica pura (`HexMath`, `DamageResolver`, `CombatRoundRules`), cuenta con pruebas unitarias en Vitest (`npm test`) pasando al 100%.
4. Ningún archivo nuevo o modificado supera las 300 líneas.
5. Probado en viewport Desktop (1280×720) y emulación Mobile Landscape (844×390 touch) sin errores en consola ni degradación de FPS.
