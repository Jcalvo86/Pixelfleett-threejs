---
name: ww2-ship-module-builder
description: >-
  Flujo de trabajo paso a paso para analizar la imagen de un barco de la Segunda Guerra Mundial
  y construir sus módulos low-poly estilizados/arcade en Blender (Casco, Puente, Sala de Máquinas/Chimeneas,
  Plataforma de Soporte, Torretas de 3 niveles y Objetos), mapeados a los atlas Pixel Art de Pixelfleet
  para Godot 4.x y validados visualmente módulo por módulo con el usuario.
---

# Constructor de Módulos Navales 2GM (`ww2-ship-module-builder`)

Activa este skill cada vez que el usuario proporcione una imagen, plano o referencia de un barco de la Segunda Guerra Mundial (o pida modelar un barco/arma pendiente del [ASSET_TRACKER.md](../../../Pixelfleet-docs/ASSET_TRACKER.md)) usando **Blender** y **Godot 4.x**.

---

## 1. Identificación de Facción, Lore y Categoría

Al analizar un barco de la 2GM, alinéalo con las dos facciones de **Pixelfleet TD**:

| Facción | Inspiración Histórica | Nombres de Barcos | Nombres de Armas | Esquemas de Color |
| :--- | :--- | :--- | :--- | :--- |
| **`LAC`** (*Liberty Army Corps*) | US Navy / Aliados | Armas blancas (*Ward, Seax, Razor, Knife, Hatchet, Rapier, Cutlass, Mace*) | Industrial (*Hellbore, Blowhammer, Ripshot, WaveBreaker, Ironrain, Ashcannon, Coreblast*) | `Measure 1`, `Measure 21`, `Measure 22` |
| **`EK`** (*Eternal Kaigun*) | Armada Imperial Japonesa (IJN) | Felinos (*Neko, Hakubishin, Rinkusu, Hyou, Yagaa, Tora, Byakko*) | Técnicas de katana (*Iai, Makko, Do, Kesa, Seppa, Tsuki, Oroshi*) | `Kure`, `Sasebo`, `Yokosuka` |

---

## 2. Flujo de Trabajo Obligatorio (Paso a Paso con Validación)

### Paso 1: Deconstrucción Visual y Tabla de Ingeniería Modular
Antes de ejecutar código en Blender:
1. Analiza la imagen de referencia y consulta la categoría del buque en [_Guia - Dimensiones.md](../../../Pixelfleet-docs/Barcos/_Guia%20-%20Dimensiones.md) y su ficha en `Pixelfleet-docs/Barcos/` (si ya existe).
2. Presenta al usuario una **Tabla de Desglose de Módulos para Godot** siguiendo [pixelfleet-modular-spec](../pixelfleet-modular-spec/SKILL.md):
   * **1. Casco (`Hull`):**
     * Archivo destino: `hull_x<SizeU>_<Faction>_<ShipName>.glb`
     * Dimensiones en Blender: Largo `SizeU * 0.5m`, Ancho `hull_width`, Altura cubierta `0.5m`.
     * **2 Superficies obligatorias:** `Surface 0` = `M_Atlas_Hull`, `Surface 1` = `M_Atlas_Deck`.
     * Lista de `installed_slots` sobre la cubierta (`Puente`, `Sala de máquinas`, `Soporte`, `Artillería de Proa`, `Artillería de Popa`, etc.).
   * **2. Superestructuras (`Superstructure`):**
     * **Módulo de Mando (`Bridge`):** `SS_Bridge_x<SizeU>_<Faction>_<ShipName>.glb` + sub-slots hijos (ej. `Artilleria Frontal`, `Radar Techo`, `Mastil`).
     * **Sala de Máquinas / Chimeneas (`Engine`):** `SS_Engine_x<SizeU>_<Faction>_<ShipName>.glb` (integra turbinas/chimeneas inclinadas y plataformas laterales para sub-slots como `AA Babor`, `AA Estribor`, `AA posterior`).
     * **Área de Soporte (`Support` / `GunBase`):** `SS_Support_x<SizeU>_<Faction>_<ShipName>.glb` (plataformas entre chimeneas o a popa con sub-slots para AA, torpedos o radares).
   * **3. Armamento (`Weapons` - Jerarquía de Slots `AC > AH > AS > AL > AAH > AAL` + `TRP` / `DC`):**
     * Archivo destino: `weapon_model_<Category>_<WeaponName>.glb`
     * **Jerarquía obligatoria de 3 niveles:** `Barbette` (raíz fija) $\rightarrow$ `Turret_Cupola` (giro horizontal) $\rightarrow$ `Barrel_01..N` (elevación individual en muñones + `muzzle_01..N`).
   * **4. Objetos Auxiliares (`Objects` - `Sensor`, `Crane`, `Antenna`):**
     * Archivo destino: `Ob_<subtype>_<Name>.glb` (ej. directores de tiro, radares de mástil, grúas).
3. Pregunta al usuario por cuál módulo desea empezar.

---

### Paso 2: Construcción en Blender Módulo por Módulo
Para el módulo elegido:
1. Usa las primitivas de [naval_primitives.py](./scripts/naval_primitives.py) o `bmesh` en Blender respetando:
   * **Proa hacia `-Y`**, **Arriba hacia `+Z`** (que glTF convierte automáticamente a `+Z` Proa y `+Y` Arriba en Godot).
   * **Proporciones Estilizadas / Arcade:** Torretas y cañones ligeramente sobredimensionados y legibles desde cámara táctica superior; cañones de **8 lados**, chimeneas/barbetas de **12 a 16 lados**.
   * Coloca los nodos `Empty` (`slot_<NombreSlot>`) en las posiciones exactas de anclaje sobre el casco o sobre la superestructura.

---

### Paso 3: Asignación de Materiales Multi-Atlas y Mapeo UV (Regla Anti-Estiramiento y Simetría |X|)
1. Usa [uv_atlas_mapper.py](../pixelfleet-atlas-uv/scripts/uv_atlas_mapper.py) para asignar los materiales y mapear las UVs con filtrado **`Closest`** (Nearest):
   * En **Cascos**: Asegura que `M_Atlas_Hull` sea el **Material Slot 0** y `M_Atlas_Deck` sea el **Material Slot 1**.
   * **⚠️ REGLA DE ORO DE TEXEL DENSITY (32 px/m en Casco, 64 px/m en Cubierta):** 
     - **Nunca** uses `FIT_REGION` sobre la eslora completa de un casco o cubierta (provoca estiramiento horizontal masivo de hasta $8\times$).
     - **Costados del Casco (Slot 0):** Proyecta a **`32 px/metro`** ($1\text{ m} = 32\text{ px} = 4\text{ checkers}$ de 8px) con simetría compartida babor/estribor y línea de flotación anclada en $Z = 0.0$ ($V = 0.3750$, Fila 96).
     - **Cubierta Principal (Slot 1):** Proyecta a **`64 px/metro`** ($1\text{ m} = 64\text{ px} = 8\text{ checkers}$ de 8px; cada checker mide $12.5\text{ cm} \times 12.5\text{ cm}$) con simetría por valor absoluto $|X|$:
       - $U_{\text{scale}} = 0.2500/\text{m}$, $V_{\text{scale}} = 0.1250/\text{m}$ (garantiza aspecto $1.000$ cuadrado 1:1).
       - **Asignación por Slots:** Barbetas circulares de $1.0\text{ m}$ (`deck_metal_barbette_S/M/L/XL`) bajo torretas, huellas de $1.0\text{ m}$ (`deck_metal_footprint_superstructure`) bajo superestructuras, y planchas base (`deck_metal_plain` / `deck_wood_plain`) con remaches de esquina.
   * En **Superestructuras**: `M_Atlas_Superstructure` en **Material Slot 0** (y `M_Atlas_Rails` en **Material Slot 1** si lleva barandillas).
   * En **Armas**: `M_Atlas_Weapons` en **Material Slot 0**.

---

### Paso 4: Captura de Viewport en Blender y Validación Visual con Blender MCP
1. Si el servidor MCP de Blender está activo, usa la herramienta `look` para obtener la visualización directamente:
   ```json
   {
     "target": ["<NombreDelObjeto>"],
     "mode": "angles",
     "views": ["right", "top", "three_quarter"],
     "shading": "material"
   }
   ```
2. **Checklist de Inspección Visual Obligatorio:**
   * **Píxeles Cuadrados (1:1):** Verificar que el patrón de cuadros (damero) o tablones sea estrictamente cuadrado (sin deformación ni estiramiento horizontal o vertical).
   * **Línea de Flotación:** La franja blanca/negra de transición entre obra viva (rojo) y francobordo (gris) debe coincidir exactamente con el plano horizontal $Z = 0.0$.
   * **Proporciones Arcade:** Cañones legibles, barbetas de 12-16 lados, slots `Empty` en posiciones correctas.
3. Presenta la imagen al usuario para validar proporciones, estilo arcade, ubicación de `slots` y mapeo de texturas.
4. Itera sobre el módulo si el usuario pide ajustes, y guarda el archivo con `bpy.ops.wm.save_mainfile()`. Solo pasa al siguiente módulo tras su confirmación.

---

### Paso 5: Exportación `.GLB`, Coordenadas `.tres` y Actualización de `ASSET_TRACKER.md`
1. Ejecuta `export_module_glb()` de [validator_export.py](../pixelfleet-modular-spec/scripts/validator_export.py) para generar el `.glb` individual y obtener el diccionario `godot_slots` con las coordenadas `(X, Y, Z)` ya convertidas al espacio de Godot para su archivo `.tres`.
2. Actualiza el estado del modelo en [ASSET_TRACKER.md](../../../Pixelfleet-docs/ASSET_TRACKER.md) cambiando `⏳` a `✅` cuando el usuario dé el visto bueno final.
