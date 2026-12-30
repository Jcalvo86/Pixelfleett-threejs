# 🌌 PixelFleet TD - Mapa de Espacios de Trabajo

Este es el directorio raíz principal del ecosistema **PixelFleet TD**. Contiene los sub-proyectos, herramientas, documentación y skills de IA necesarios para el desarrollo modular del videojuego.

---

## 📂 Organización de Carpetas

1. **[Pixelfleet-docs](file:///c:/andreia/Pixelfleet/Pixelfleet-docs) (Documentación de Diseño - Obsidian Vault):**
   * *Propósito:* Repositorio maestro de documentación del juego (GDD, facciones en `Armadas/`, especificaciones y dimensiones en `Barcos/`, parámetros en `Armas/`, `Superestructuras/`, `Objetos/` y conceptos mecánicos en `Game Concepts/`). Es la **Única Fuente de la Verdad** del diseño del juego.
   * *Seguimiento de Assets 3D:* Incluye [ASSET_TRACKER.md](file:///c:/andreia/Pixelfleet/Pixelfleet-docs/ASSET_TRACKER.md) para el control de progreso de cascos, armas y superestructuras (`.glb`, texturas y prefabs en Godot).

2. **[Pixelfleet-editor](file:///c:/andreia/Pixelfleet/Pixelfleet-editor) (Editor Web 3D y Pipeline Procedimental IA + Blender):**
   * *Propósito:* Aplicación full-stack (Node.js + React/Vite/TypeScript) para visualización y edición de recursos de Godot (`.tres` / `.tscn` de cascos, barcos configurados, armas y misiones) y pipeline de ingeniería modular 3D asistido por Gemini AI y Blender ([generate_geometry.py](file:///c:/andreia/Pixelfleet/Pixelfleet-editor/generate_geometry.py)).

3. **[Pixelfleet-blog](file:///c:/andreia/Pixelfleet/Pixelfleet-blog) (DevBlog - Astro):**
   * *Propósito:* Sitio web y blog del proyecto desarrollado con Astro para publicar bitácoras de desarrollo, avances visuales e hitos del equipo.

4. **[.agents/skills](file:///c:/andreia/Pixelfleet/.agents/skills) (Skills de Agentes de IA - Pipeline Blender $\rightarrow$ Godot):**
   * **[pixelfleet-modular-spec](file:///c:/andreia/Pixelfleet/.agents/skills/pixelfleet-modular-spec/SKILL.md):** Estándar técnico de módulos navales 3D para Godot (orientación de ejes, proporciones arcade, sockets `Empty`/`Marker3D`, torretas en jerarquía de 3 niveles y validador/exportador `.GLB`).
   * **[pixelfleet-atlas-uv](file:///c:/andreia/Pixelfleet/.agents/skills/pixelfleet-atlas-uv/SKILL.md):** Sistema de mapeo UV multi-atlas Pixel Art (`M_Atlas_Hull`, `M_Atlas_Deck`, `M_Atlas_Superstructure`, `M_Atlas_Weapons`) con filtrado `Closest` y densidad de píxel (*Texel Density*) uniforme.
   * **[ww2-ship-module-builder](file:///c:/andreia/Pixelfleet/.agents/skills/ww2-ship-module-builder/SKILL.md):** Flujo de trabajo paso a paso y librería de primitivas (`bmesh`) para deconstruir imágenes de barcos de la 2GM y modelar sus módulos low-poly en Blender con validación visual.

---

## 🎯 Directrices de Contexto para Agentes de IA

* **Balance, Escalas e Información de Diseño:** Antes de modelar o configurar cascos, superestructuras o armamento, consulta la bóveda en [Pixelfleet-docs](file:///c:/andreia/Pixelfleet/Pixelfleet-docs), especialmente [_Guia - Dimensiones.md](file:///c:/andreia/Pixelfleet/Pixelfleet-docs/Barcos/_Guia%20-%20Dimensiones.md) y [ASSET_TRACKER.md](file:///c:/andreia/Pixelfleet/Pixelfleet-docs/ASSET_TRACKER.md).
* **Pipeline de Modelado 3D en Blender:** Activa siempre los skills en [.agents/skills](file:///c:/andreia/Pixelfleet/.agents/skills) para garantizar compatibilidad de ejes, materiales y jerarquías con Godot Engine.
