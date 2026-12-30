---
name: pixelfleet-modular-spec
description: >-
  Define las especificaciones técnicas de los módulos 3D de barcos en Pixelfleet para Godot Engine:
  escalas estilizadas/arcade, ejes de orientación, ubicación de puntos de pivote (origins),
  jerarquía de 3 niveles para torretas, sockets (Empties/Marker3D), límites de polígonos
  low-poly medio y exportación modular en .GLB + .blend maestro. Úsalo siempre antes de modelar
  o exportar cualquier pieza naval en Blender.
---

# Especificación Modular de Pixelfleet (Blender $\rightarrow$ Godot 4.x)

Este skill define las reglas técnicas obligatorias para construir, organizar y exportar módulos navales 3D en **Pixelfleet TD**, usando exclusivamente **Blender** y **Godot Engine 4.x** (reemplazando cualquier referencia histórica a Blockbench o Unity en documentos antiguos).

---

## 1. Sistema de Coordenadas y Orientación (Blender a Godot)

En Blender, el exportador glTF 2.0 (`+Y Up` activado) transforma los ejes `(X, Y, Z)` de Blender a `(X, Z, -Y)` en Godot:
* **Proa (Forward):** Eje **`-Y`** en Blender $\rightarrow$ se convierte en **`+Z`** en Godot (donde están posicionados los slots de proa como `[0, 0.5, +3.8]`).
* **Popa (Stern):** Eje **`+Y`** en Blender $\rightarrow$ se convierte en **`-Z`** en Godot (donde los slots de popa llevan rotación `[0, 180, 0]`).
* **Babor (Port / Izquierda mirando a proa):** Eje **`+X`** en Blender $\rightarrow$ **`+X`** en Godot (rotación `[0, 90, 0]`).
* **Estribor (Starboard / Derecha mirando a proa):** Eje **`-X`** en Blender $\rightarrow$ **`-X`** en Godot (rotación `[0, 270, 0]`).
* **Arriba (Up):** Eje **`+Z`** en Blender $\rightarrow$ **`+Y`** en Godot.

> **Regla de Oro:** Todos los cascos, puentes, motores, armas y objetos se modelan en Blender mirando hacia **`-Y`**.

---

## 2. Sistema de Escala, Unidades Modulares (`u`) y Hexágonos

En la documentación de diseño (`_Guia - Dimensiones.md` y fichas de barcos), las medidas aparecen expresadas en **Unidades Modulares (`u` / sufijo `xN`)** y **Hexágonos (`Hex`)**. Su equivalencia en **Blender y Godot** es:

* **Equivalencia base:** **`2 u = 1.0 metro`** en Blender/Godot (**`1 u = 0.5 metros`**).
* **Altura estándar de cubierta principal (Deck):** `Z = 0.5m` en Blender (`Y = 0.5m` en Godot, o `0.3m` en escoltas ligeros como *Hakubishin*).

### Tabla Oficial de Escalas por Categoría de Casco (Hulls)

| Categoría | Tipo de Buque | Eslora Histórica Ref. | Tamaño Modular (`hull_size` / `xN`) | Hexágonos (`hex_length`) | Largo 3D en Blender/Godot (`m`) | Ancho Manga (`hull_width` `m`) |
| :---: | :--- | :---: | :---: | :---: | :---: | :---: |
| **C** | Escolta Ligera (*Hakubishin*) | ~75 m | `x8` - `x10` | `2.5` | `4.0 m - 5.0 m` | `1.0 m - 1.2 m` |
| **C** | Escolta / Destructor (*Neko, Ward, Seax, Knife, Razor*) | 77 - 114 m | `x12` / `x24` | `3` | `10.0 m - 12.0 m` | `1.2 m - 3.2 m` |
| **D** | Crucero Liviano (*Rinkusu, Hatchet*) | 160 - 185 m | `x16` / `x32` | `4` | `16.0 m` | `2.0 m - 3.5 m` |
| **E** | Crucero (*Rapier*) | 180 - 185 m | `x20` | `5` | `20.0 m` | `2.5 m - 4.0 m` |
| **F** | Crucero Pesado (*Hyou, Cutlass, Mace*) | 203 - 210 m | `x24` | `6` | `24.0 m` | `3.0 m - 4.5 m` |
| **G** | Crucero Pesado Mayor (*Yagaa*) | 220 - 246 m | `x28` | `7` | `28.0 m` | `3.5 m - 5.0 m` |
| **H** | Acorazado | 263 - 270 m | `x32` | `8` | `32.0 m` | `4.5 m - 6.0 m` |
| **I** | Acorazado Pesado (*SuperYamato*) | 280+ m | `x36` | `9` | `36.0 m` | `5.0 m - 7.0 m` |

### Tamaños Modulares de Superestructuras (`size`)
* **`x2` (`size = 2`):** Largo `1.0m` a `2.0m` (ej. `SS_Engine_x2`, `SS_Bridge_x2`).
* **`x3` / `x4` (`size = 4`):** Largo `2.0m` a `3.0m` (ej. `SS_Bridge_x4_LAC_Seax`, `SS_Chimney_x4_EK_Neko`).
* **`x6` (`size = 6`):** Largo `3.0m` a `4.0m` (ej. `SS_Bridge_x6_EK_Neko`, `SS_Support_x6_LAC_Seax`).

---

## 3. Facciones y Nomenclatura Oficial de Archivos `.GLB`

Existen dos facciones principales:
* **`LAC`** (*Liberty Army Corps* - inspirada en USN, barcos con nombres de armas blancas: *Ward, Seax, Razor, Knife, Hatchet, Rapier, Cutlass, Mace*).
* **`EK`** (*Eternal Kaigun* - inspirada en IJN, barcos con nombres de felinos: *Neko, Hakubishin, Rinkusu, Hyou, Yagaa*).

### Rutas y Nombres de Exportación en Godot (`res://Assets/Models/...`)

1. **Cascos (`Assets/Models/Hulls/`):**
   * Nombre: `hull_x<SizeU>_<Faction>_<ShipName>.glb` (ej. `hull_x24_LAC_Seax.glb`, `hull_x24_EK_Neko.glb`, `hull_x32_EK_Rinkusu.glb`).
   * **Obligatorio en Cascos:** La malla del casco debe tener **exactamente 2 ranuras de material (surfaces)**:
     * **Surface `0` (`hull_surface_index = 0`):** Caras laterales/obra viva del casco (`M_Atlas_Hull`).
     * **Surface `1` (`deck_surface_index = 1`):** Caras superiores de la cubierta (`M_Atlas_Deck`).
2. **Superestructuras (`Assets/Models/Superstructures/`):**
   * Subtipos en Godot: `Bridge` (Mando), `Engine` (Sala de máquinas/Chimeneas/Reactores/Turbinas), `Support` (Logística/Sensores), `GunBase`, `Cargo`, `Radar`, `Hangar`, `Tower`, `Command`.
   * Nombre: `SS_<Subtype>_x<SizeU>_<Faction>_<ShipName>.glb` (ej. `SS_Bridge_x4_LAC_Seax.glb`, `SS_Engine_x4_LAC_Seax.glb`, `SS_Support_x6_LAC_Seax.glb`).
   * **Superficies de material:**
     * **Surface `0`:** Estructura principal (`M_Atlas_Superstructure`).
     * **Surface `1` (Opcional):** Barandillas/rejillas (`M_Atlas_Rails`).
3. **Armas (`Assets/Models/Weapons/`):**
   * Categorías (de mayor a menor en la jerarquía de slots):
     * `AC` (Artillería Capital - 460mm, 16"/50)
     * `AH` (Artillería Pesada - 14", 16"/45, 356mm)
     * `AS` (Artillería Estándar/Secundaria - 6", 8", 152mm, 203mm)
     * `AL` (Artillería Ligera - 5"/38 Ripshot, 120mm Do Type 98, 127mm)
     * `AAH` (Anti-Aéreo Pesado - 40mm Bofors Ironrain, 25mm Kesa 89, 75mm Stormfire)
     * `AAL` (Anti-Aéreo Ligero - 20mm Oerlikon Ashcannon, 13mm Kesa 93)
     * Especiales: `TRP` (Torpedos - Coreblast Mk15, Tsuki 93), `DC` (Cargas de profundidad - Hedgehog, K-gun).
   * Nombre: `weapon_model_<Category>_<WeaponName>.glb` (ej. `weapon_model_AL_Ripshot.glb`, `weapon_model_AL_Do98.glb`, `weapon_model_AAH_x2.glb`).
4. **Objetos Auxiliares (`Assets/Models/Objects/`):**
   * Subtipos en Godot: `Sensor`, `Utility`, `Enhancer`, `Defense`, `Logistics`, `Crane`, `Antenna`, `Ventilation`, `Flag`.
   * Nombre: `Ob_<subtype>_<ObjectName>.glb` (ej. `Ob_firingControl_GFCSmk37.glb`, `Ob_radar_type13.glb`, `ob_crane_smallCrane.glb`).

---

## 4. Puntos de Pivote (Origins), Jerarquía de Torretas y Slots

### A. Módulos Estáticos (`Hull`, `Bridge`, `Engine`, `Support`, `Object`)
* **Origin `(0, 0, 0)`:** Centro geométrico de la cara inferior (`Z = 0` en Blender) donde se apoya sobre el slot padre.
* **Slots hijos (`Empty` en Blender $\rightarrow$ `InstalledSlotResource` en Godot):**
  * Los cascos tienen slots en cubierta (en `Z = 0.5m` aprox.) para `Bridge`, `Engine`, `Support`, `Weapon` (Proa/Popa) y `Object`.
  * **¡Importante!** Las propias **Superestructuras (`Bridge`, `Engine`, `Support`) también pueden tener sub-slots hijos** encima de sus plataformas (ej. `Puente/Artilleria Frontal`, `Puente/Radar Techo`, `Sala de máquinas/AA Babor`, `Sala de máquinas/AA Estribor`, `Soporte/Anti aereo`). Coloca nodos `Empty` en esas plataformas para exportar sus coordenadas exactas al `.tres`.

### B. Módulos Articulados: Armas (`AC`, `AH`, `AS`, `AL`, `AAH`, `AAL`, `TRP`)
Toda torreta o montaje artillero **DEBE** construirse con una **jerarquía de 3 niveles**:

```text
weapon_model_<CAT>_<Name> (Root / Barbette - Malla fija al slot, Origin en 0,0,0 base inferior)
 └── Turret_Cupola (Hijo de Barbette - Gira en Z de Blender / Y de Godot según su arco de fuego)
      ├── Barrel_01 (Hijo de Turret_Cupola - Rota en X para elevación, Origin en muñones)
      │    └── muzzle_01 (Empty en la boca del cañón mirando hacia -Y)
      └── Barrel_02 (Hijo de Turret_Cupola - Rota en X para elevación, Origin en muñones)
           └── muzzle_02 (Empty en la boca del cañón mirando hacia -Y)
```

---

## 5. Detalle Geométrico (Low-Poly Estilizado Medio)

* **Cañones y mástiles tubulares:** Cilindros de **8 lados**.
* **Chimeneas, Barbetas y Tubos de Torpedo:** Cilindros o perfiles ovalados de **12 a 16 lados**.
* **Cúpulas de torretas y puentes:** Prismas con biseles (*bevels*) de **1 segmento**.
* **Ubicación de Archivos de Trabajo (`.blend`, `.glb` de validación y renders):**
  * Todos los archivos fuente de Blender (`.blend` maestros), exportaciones modulares `.glb` en fase de construcción y renders de validación deben guardarse en `c:\andreia\Pixelfleet\Pixelfleet-editor\blender\<nombre_barco>\` (ej. `Pixelfleet-editor/blender/albuquerque/`), manteniendo limpio el directorio `pixelfleet-towerDefense/Assets/Models/` hasta que los módulos estén validados para integración final.
* **Exportación:** Usa siempre [validator_export.py](./scripts/validator_export.py) para validar las superficies de material y exportar cada `.glb` limpio junto con la lista de coordenadas de `installed_slots` para los `.tres` de Godot.
