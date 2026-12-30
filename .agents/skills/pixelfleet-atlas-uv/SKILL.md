---
name: pixelfleet-atlas-uv
description: >-
  Gestiona el sistema multi-atlas Pixel Art de Pixelfleet (Hull, Deck, Superstructure, Rails, Weapons)
  en Blender: creación de materiales con filtrado Closest (Nearest), control de Texel Density
  (píxeles por metro), esquemas de color oficiales por facción (LAC y EK) y mapeo UV automático
  hacia los materiales .tres de Godot Engine. Úsalo siempre que vayas a texturizar o ajustar UVs.
---

# Sistema Multi-Atlas Pixel Art y Materiales Godot (`pixelfleet-atlas-uv`)

Pixelfleet TD utiliza un sistema de **múltiples atlas Pixel Art** separados por tipo de superficie y reemplazables dinámicamente en Godot mediante `material_overrides` por facción y camuflaje naval histórico.

---

## 1. Arquitectura de Materiales y Superficies (Blender $\rightarrow$ Godot)

En Godot Engine, los cascos (`HullDataResource`) y superestructuras (`SuperstructureDataResource`) aplican `material_overrides` por índice de superficie (`surface_0`, `surface_1`). Por ello, el orden de materiales en cada malla de Blender es estricto:

| Categoría | Índice de Superficie | Material en Blender | Material `.tres` y Textura en Godot (`res://Assets/Material/...`) |
| :--- | :---: | :--- | :--- |
| **Hull (Casco)** | **Surface `0`** (`hull_surface_index = 0`) | `M_Atlas_Hull` | `Hull/Toon_Hull_<Faction>_<Scheme>.tres`<br>Ref: `Hull/Textures/Hull_texture_REFERENCE.png` |
| **Deck (Cubierta)** | **Surface `1`** (`deck_surface_index = 1`) | `M_Atlas_Deck` | `Decks/Toon_Deck_<Faction>_<Scheme>.tres`<br>Ref: `Decks/Textures/Deck_texture_REFERENCE.png` |
| **Superstructure** | **Surface `0`** | `M_Atlas_Superstructure` | `Superstructure/Structure_texture_GUIDE.tres`<br>Variantes: `Structure_texture_EK_Kure.tres`, `Structure_texture_EK_Sasebo.tres` |
| **Rails (Barandillas)** | **Surface `1`** *(Opcional)* | `M_Atlas_Rails` | `Rails/Ship_rail_GUIDE.tres` |
| **Weapons (Armas)** | **Surface `0`** | `M_Atlas_Weapons` | Atlas de armamento / `Structure_texture_<Faction>_<Scheme>.tres` |

> **Regla Crítica para Cascos (`Hulls`):**
> Todo modelo `.glb` de casco debe exportarse con **exactamente 2 materiales en su malla**:
> * `Slot 0` = `M_Atlas_Hull` (francobordo, línea de flotación, obra viva)
> * `Slot 1` = `M_Atlas_Deck` (cubierta principal)
> De esta forma, tanto Godot como `Pixelfleet-editor` asignan `hull_surface_index = 0` y `deck_surface_index = 1` sin invertir las texturas.

---

## 2. Esquemas de Color Oficiales por Facción (Paletas HEX)

Cada variante de textura del atlas sigue las paletas históricas definidas en `Pixelfleet-docs/Armadas/`:

### A. Liberty Army Corps (`LAC` - Inspirada en USN)
| Sección del Buque | **Measure 1** | **Measure 21** | **Measure 22** |
| :--- | :--- | :--- | :--- |
| **Casco (Alto)** | Dark Gray 5-D (`#3C4146`) | Navy Blue 5-N (`#373E4D`) | Haze Gray 5-H (`#959DA5`) |
| **Casco (Bajo)** | Dark Gray 5-D (`#3C4146`) | Navy Blue 5-N (`#373E4D`) | Navy Blue 5-N (`#373E4D`) |
| **Línea de Flotación** | Black Boottopping (`#1A1A1A`) | Black (`#1A1A1A`) | Black (`#1A1A1A`) |
| **Obra Viva** | Antifouling Red (`#8B3E2F`) | Antifouling Red (`#8B3E2F`) | Antifouling Red (`#8B3E2F`) |
| **Cubierta Principal** | Deck Blue 20-G (`#30373E`) | Deck Blue 20-G (`#30373E`) | Deck Blue 20-G (`#30373E`) |
| **Superestructura** | Light Gray 5-L (`#B7BABC`) | Navy Blue 5-N (`#373E4D`) | Haze Gray 5-H (`#959DA5`) |
| **Armas (Torres)** | Dark Gray 5-D (`#3C4146`) | Navy Blue 5-N (`#373E4D`) | Haze Gray 5-H (`#959DA5`) |

### B. Eternal Kaigun (`EK` - Inspirada en IJN)
| Sección del Buque | **Kure** | **Sasebo** | **Yokosuka** |
| :--- | :--- | :--- | :--- |
| **Casco** | Kure Gray (`#6D7171`) | Sasebo Gray (`#505558`) | Yokosuka Gray (`#5A5E62`) |
| **Línea de Flotación** | *No aplicada (transición directa)* | *No aplicada* | *No aplicada* |
| **Obra Viva** | Rojo Óxido IJN (`#7B3F31`) | Rojo Óxido IJN (`#7B3F31`) | Rojo Óxido IJN (`#7B3F31`) |
| **Cubierta Principal** | Madera Ciprés (`#C2B280`) | Linóleo Marrón (`#795548`) | Madera / Linóleo (`#C2B280`) |
| **Superestructura** | Kure Gray (`#6D7171`) | Sasebo Gray (`#505558`) | Yokosuka Gray (`#5A5E62`) |
| **Armas (Torres)** | Kure Gray (`#6D7171`) | Sasebo Gray (`#505558`) | Yokosuka Gray (`#5A5E62`) |

---

## 3. Modos de Mapeo UV y Texel Density (`uv_atlas_mapper.py`)

El script [uv_atlas_mapper.py](./scripts/uv_atlas_mapper.py) lee [atlas_catalog.json](./resources/atlas_catalog.json) y aplica uno de estos 3 modos:
1. **`TEXEL_CROP` (Densidad de Píxel Constante):** Calcula el tamaño en metros en Blender (donde `1m = 2 unidades modulares u`) y recorta la región del atlas según `pixels_per_meter` para que los píxeles tengan exactamente el mismo tamaño en todo el barco.
2. **`FIT_REGION` (Encaje de Detalle):** Encaja una cara completa en una región específica del atlas `(x, y, w, h)` (ej. ventanas de puente, escotillas, rejillas de chimenea, barandillas).
3. **`SOLID_PIXEL` (Celda de Color Liso):** Colapsa las UVs de piezas pequeñas (cañones, antenas, mástiles) al centro de una celda de color.

---

## 4. Regla de Oro Anti-Estiramiento: Píxeles Cuadrados 1:1 en Cascos y Cubiertas

> ⚠️ **ERROR CRÍTICO COMÚN:**
> Mapear un casco de $12-36\text{ m}$ normalizando $U \in [0, 1]$ a lo largo de toda la eslora (proa a popa) con `FIT_REGION` o "Project from View" ajustado a los límites.
> Esto estira la textura entre $4\times$ y $8\times$ horizontalmente porque la eslora ($12\text{ m}$) es mucho mayor que la altura ($1.5\text{ m}$). El resultado es que los píxeles se convierten en rectángulos aplastados y textos de referencia como *"Sobre linea / Bajo linea"* quedan deformados horizontalmente.

### Reglas de Proyección Proporcional (World-Space UVs):

1. **Condición Matemática de Píxeles Cuadrados (1:1):**
   La densidad de texels en el eje horizontal debe ser **idéntica** a la densidad en el eje vertical:
   $$\text{PPM}_{\text{horizontal}} = \text{PPM}_{\text{vertical}} = \text{PPM}$$
   Como las texturas pueden tener dimensiones rectangulares ($W_{\text{tex}} \neq H_{\text{tex}}$), la escala UV por cada metro de mundo 3D **debe dividirse entre la resolución del eje correspondiente**:
   $$\Delta U = \Delta \text{Mundo}_H \cdot \frac{\text{PPM}}{W_{\text{tex}}}$$
   $$\Delta V = \Delta \text{Mundo}_V \cdot \frac{\text{PPM}}{H_{\text{tex}}}$$

2. **Costados del Casco (Slot 0 - `M_Atlas_Hull` | Textura $512 \times 256\text{ px}$):**
   * **Texel Density Estándar:** **`32 píxeles por metro`** (`pixels_per_meter = 32.0`), lo que equivale exactamente a que **1 cuadrado grande de la grilla de Blender ($1.0\text{ m}$)** contenga **$32\text{ px}$** (4 checkers de $8 \times 8\text{ px}$).
   * **Eje Horizontal (Eslora / Y en Blender):**
     $$U(y) = (y - y_{\min}) \cdot \frac{\text{PPM}}{W_{\text{tex}}} = (y - y_{\min}) \cdot \frac{32}{512} = (y - y_{\min}) \cdot 0.0625$$
     *(En caras de estribor, donde `normal.x < 0`, invertir $U = -U$ o $U = U_{\max} - U$ para mantener lectura proa-a-popa homogénea).*
   * **Eje Vertical (Altura / Z en Blender):** Anclado rígidamente en la **línea de flotación ($Z = 0.0$)**:
     $$V(z) = V_{\text{waterline}} + z \cdot \frac{\text{PPM}}{H_{\text{tex}}} = 0.375 + z \cdot \frac{32}{256} = 0.375 + (z \cdot 0.125)$$
     > ⚠️ **Ubicación de la Línea de Flotación en `Hull_texture_REFERENCE.png`:**
     > La línea discontinua blanca que separa la obra viva (roja) de la obra muerta está ubicada exactamente en la **Fila 96** de 256 ($V_{\text{waterline}} = 96 / 256 = \mathbf{0.3750}$), **NO** en $0.50$. Al fijar $V(0) = 0.3750$, la línea de flotación de la textura coincide de manera milimétrica con el plano horizontal $Z = 0.0$ de Blender.
   * **Compensación de Aspecto $512 \times 256$:** Como $W_{\text{tex}} = 2 \cdot H_{\text{tex}}$, la variación en $V$ por metro ($32 / 256 = 0.125$) es exactamente el doble de la variación en $U$ por metro ($32 / 512 = 0.0625$). Esto garantiza que cada celda de textura sea $100\%$ cuadrada ($1:1$) en el mundo 3D.

3. **Cubierta Principal (Slot 1 - `M_Atlas_Deck` | Textura $256 \times 512\text{ px}$):**
   * **Texel Density Estándar de Cubierta:** **`64.0 píxeles por metro`** (`pixels_per_meter = 64.0`), idéntico al proyecto de referencia (`Knife`, `Razor`):
     - **Carril Central ($X \in [-0.50, 0.50]$):** Cada semiancho ($0.50\text{ m}$) contiene exactamente **$32\text{ px}$** ($4$ checkers de $8\text{ px}$).
     - **Largo Modular ($1.00\text{ m}$ en $Y$):** Cada bloque modular de $1\text{ m}$ contiene exactamente **$64\text{ px}$** ($8$ checkers de $8\text{ px}$).
     - **Tamaño de celda en 3D:** Cada checker de $8\times 8\text{ px}$ mide exactamente $0.125\text{ m} \times 0.125\text{ m}$ ($12.5\text{ cm}$).
   * **Eje U (Manga / X en Blender):**
     $$\Delta U = \frac{\text{PPM}}{W_{\text{tex}}} = \frac{64.0}{256.0} = \mathbf{0.2500\text{ por metro}}$$
     En el carril central ($|X| \le 0.50\text{ m}$), $U(|X|) = U_{\text{base}} + \frac{|x|}{0.50} \cdot \frac{32}{256} = U_{\text{base}} + (|x| \cdot 0.2500)$.
     En franjas laterales ($|X| > 0.50\text{ m}$), $U(|X|) = U_{\text{side\_base}} + ((|x| - 0.50) \cdot 0.2500)$.
   * **Eje V (Eslora / Y en Blender):**
     $$\Delta V = \frac{\text{PPM}}{H_{\text{tex}}} = \frac{64.0}{512.0} = \mathbf{0.1250\text{ por metro}}$$
     Por cada bloque modular de $1.0\text{ m}$, $V(y) = V_{\text{base}} + ((y - Y_{\text{start}}) \cdot 0.1250)$.
   * **Compensación de Aspecto $256 \times 512$:** Como $H_{\text{tex}} = 2 \cdot W_{\text{tex}}$, la escala en $U$ ($0.2500$) es **exactamente el doble** que en $V$ ($0.1250$). Como resultado:
     $$\frac{\text{PPM}_X}{\text{PPM}_Y} = \frac{0.2500 \cdot 256}{0.1250 \cdot 512} = \frac{64.0}{64.0} = \mathbf{1.000}$$
     **Garantía matemática:** El damero es $100\%$ cuadrado ($1:1$) en cada cara del buque sin excepciones.

---

## 5. Uso de las Plantillas JSON de Atlas (`deck.json`, `hull.json`, etc.)

El editor web (`Pixelfleet-editor`) y las skills comparten plantillas JSON estandarizadas en [resources/](./resources/):

### Conversión de Coordenadas Canvas 2D (JSON) a Coordenadas UV de Blender:
* En **Canvas / JSON**: El origen $(0, 0)$ está en la esquina **superior izquierda**, $X$ crece a la derecha y $Y$ crece hacia abajo.
* En **Blender UV**: El origen $(0, 0)$ está en la esquina **inferior izquierda**, $U$ crece a la derecha y $V$ crece hacia arriba.

Para cualquier región `{"x": X, "y": Y, "w": W, "h": H}` de una textura con tamaño `image_width` $\times$ `image_height`:
$$U_{\min} = \frac{X}{\text{image\_width}}, \quad U_{\max} = \frac{X + W}{\text{image\_width}}$$
$$V_{\max} = 1.0 - \frac{Y}{\text{image\_height}}, \quad V_{\min} = 1.0 - \frac{Y + H}{\text{image\_height}}$$

### Regiones Principales en `deck.json`:
* `deck_metal_plain`: Región de cubierta metálica base ($x=0, y=0, w=64, h=192$).
* `deck_wood_plain`: Región de entablado de madera base ($x=0, y=192, w=64, h=192$).
* `deck_metal_barbette_XL` a `S`: Anillos de barbetas para torretas de distintos calibres.
* `deck_metal_footprint_superstructure`: Huellas de anclaje para casetas y chimeneas.
* `grating_walkway`: Rejillas y pasarelas metálicas antideslizantes.

---

## 6. Control y Verificación en Vivo vía Blender MCP

Cuando el MCP de Blender esté conectado, cualquier agente puede inspeccionar y corregir las mallas en tiempo real:
1. `get_addon_status`: Verifica que el addon esté activo y la versión de Blender coincida.
2. `get_scene_info`: Inspecciona objetos activos, tamaños y jerarquías.
3. `execute_blender_code`: Ejecuta transformaciones de malla o UVs directamente en el Blender abierto del usuario.
4. `look`: Captura un render de vista o viewport (`target: ["Hull_..."], views: ["right", "top"], shading: "material"`) para **verificar visualmente** que los píxeles son 1:1 cuadrados y que la línea de flotación no tenga desfase antes de dar la tarea por concluida.
5. Guardar cambios: Ejecutar siempre `bpy.ops.wm.save_mainfile()` tras completar el texturizado.

---

## 7. Sistema de Simetría Modular UV (|X|) y Asignación Funcional por Slots

### A. Fundamento de la Simetría UV en Cubierta (|X|)
Las texturas de Pixelfleet para cubiertas (`Deck_texture_...png`) están diseñadas bajo una **lógica de medio buque**:
* Elementos circulares como las barbetas (`deck_metal_barbette_S/M/L/XL`) y las huellas de superestructura (`deck_metal_footprint_superstructure`) se dibujan en el atlas con **$32\text{ px}$ de ancho** (la mitad derecha de la figura).
* Para reconstruir la figura completa en 3D sobre una malla no simétrica, la proyección UV utiliza el **valor absoluto $|X|$** respecto a la línea de crujía ($X = 0.0$):
  $$U(x) = U_{\text{base}} + (|x| \cdot \frac{\text{PPM}}{W_{\text{tex}}}) = U_{\text{base}} + (|x| \cdot \frac{32}{256}) = U_{\text{base}} + (|x| \cdot 0.1250)$$
* **Resultado geométrico:**
  - En $X = 0.0$, $|x| = 0$, anclando la crujía en el borde recto del medio-barbette o de la huella.
  - Tanto babor ($+X$) como estribor ($-X$) comparten el mismo espacio UV de forma especular.
  - Al unirse ambas mitades en el centro, forman **un círculo o huella completa de $64\text{ px}$ ($2.0\text{ m}$ de diámetro)** perfectamente centrado en $X = 0.0$.
  - Las líneas de costura (*seams*) de los bloques de $32\text{ px}$ coinciden de forma exacta con las líneas de $1.0\text{ m}$ de la grilla de Blender.

### B. Matriz de Asignación Funcional por Slots en Cubierta
Cada tramo transversal de la cubierta se asigna según los nodos `Empty` (`slot_...`) presentes en el buque:

| Posición / Tipo de Slot | Región en `deck.json` | Coordenadas en Atlas ($256 \times 512$) | Efecto Visual en 3D |
| :--- | :--- | :--- | :--- |
| **Bajo Torretas Principales / Secundarias** (`slot_Artilleria_...`) | `deck_metal_barbette_S` (o `M/L/XL`) | $x=192, y=0, w=32, h=64$ ($U=0.75, V=0.875..1.0$) | Anillo circular metálico centrado bajo la barbeta |
| **Bajo Superestructuras** (`slot_Puente`, `slot_Sala_de_maquinas`, `slot_Soporte`) | `deck_metal_footprint_superstructure` | $x=96, y=64, w=32, h=64$ ($U=0.375, V=0.75..0.875$) | Zócalo metálico oscuro con reborde bajo las casetas |
| **Extremos del Buque (Punta de Proa y Popa)** | `deck_metal_plain` | $x=0, y=0, w=64, h=192$ ($U=0.0..0.25, V=0.625..1.0$) | Planchas de acero naval azul antiderrapante |
| **Zonas Centrales Descubiertas (Pasillos / AA)** | `deck_wood_plain` | $x=0, y=192, w=64, h=192$ ($U=0.0..0.25, V=0.25..0.625$) | Entablado de madera / linóleo con tablones transversales |

### C. Simetría Compartida en Costados del Casco (Hull)
Babor ($+X$) y estribor ($-X$) comparten el mismo mapeo UV continuo proa-a-popa:
$$U(y) = (y - y_{\min}) \cdot \frac{32}{512} = (y - y_{\min}) \cdot 0.0625$$
$$V(z) = 0.3750 + (z \cdot \frac{32}{256}) = 0.3750 + (z \cdot 0.1250)$$
Esto garantiza que ambos costados tengan idéntica resolución, ahorren el 50% de espacio en el atlas y la línea de flotación coincida rígidamente en $Z = 0.0$ ($V = 0.3750$, Fila 96).

### D. Receta de Subdivisión Modular de Malla y Mapeo UV (Estándar 'Knife/Razor/Albuquerque')
Para que un buque de malla completa logre las barbetas circulares y huellas de superestructura exactas del proyecto de referencia sin deformar el damero:

1. **Cortes Longitudinales (Bisecciones en X):**
   * Plano $X = 0.0$: Línea de crujía (permite la simetría especular sin colapso de GPU).
   * Planos $X = \pm 0.50\text{ m}$: Definen el carril central de $1.0\text{ m}$ de ancho total ($32\text{ px}$ por banda).
2. **Cortes Transversales (Bisecciones en Y según Slots):**
   * **Cajas de Barbeta ($1.0\text{ m} \times 1.0\text{ m}$):** Realizar cortes en $Y = Y_{\text{slot}} \pm 0.50\text{ m}$ (ej. en Albuquerque: proa $Y \in [-4.50, -3.50]$, popa $Y \in [3.75, 4.75]$).
   * **Cajas de Huella de Superestructura:** Cortes en intervalos enteros de $1.0\text{ m}$ a lo largo de las casetas (ej. $Y \in [-2.50, 2.50]$).
3. **Mapeo de Coordenadas UV por Zona (Uniforme a $\mathbf{PPM = 64.0\text{ px/m}}$):**
   * **Escalas Base:** $U_{\text{scale}} = \frac{64.0}{256.0} = 0.2500/\text{m}$, $V_{\text{scale}} = \frac{64.0}{512.0} = 0.1250/\text{m}$.
   * **Caras de Barbeta (Carril Central en $Y_{\text{barbeta}}$):**
     Usa el Bloque 4 del atlas ($x \in [128, 159]$ en $U$, $y \in [448, 511]$ en $V$). El centro geométrico del medio-círculo está situado de forma milimétrica en $X = 128.0$ y $Y = 480.0$ con un radio de $20\text{ px}$:
     $$U(x) = \frac{128.0}{256.0} + (\frac{|x|}{0.50} \cdot \frac{32.0}{256.0}) \quad [128\text{ a } 160\text{ px}]$$
     $$V(y) = \frac{448.0}{512.0} + ((y - Y_{\text{start}}) \cdot 0.1250) \quad [448\text{ a } 511\text{ px}]$$
     *(Al proyectar con $|X|$, ambas bandas se unen en $X=0.0$ formando un círculo $\mathbf{100\%}$ redondo de $40\text{ px}$ de diámetro ($0.625\text{ m}$), sin forma de ojo/óvalo ni sangrado hacia las bandas exteriores).*
   * **Caras de Huella (Carril Central en $Y_{\text{superestructura}}$):**
     Por cada bloque modular de $1.0\text{ m}$ ($k \in [0, 4]$ con $Y_{\text{start}} = -2.50 + k \cdot 1.0$):
     $$U(x) = \frac{99.0}{256.0} + (\frac{|x|}{0.50} \cdot \frac{32.0}{256.0}) \quad [99\text{ a } 131\text{ px}]$$
     $$V(y) = \frac{383.0}{512.0} + ((y - Y_{\text{start}}) \cdot 0.1250) \quad [383\text{ a } 447\text{ px}]$$
     *(Cero estiramiento ni colapso de módulo; 5 bloques idénticos y continuos con rejilla oscura).*
   * **Cubierta de Madera en Tramo Medio y Pasillos (`deck_wood_plain`):**
     Todo el tramo central descubierto entre proa y popa ($Y \in [-3.50, 3.75]$) y los pasillos laterales junto a la superestructura se mapean a la región de madera (Filas 128 a 319, $V \in [192, 256]$):
     - Carril central: $U(x) = \frac{1.0}{256.0} + (\frac{|x|}{0.50} \cdot \frac{32.0}{256.0})$, $V(y) = \frac{192.0}{512.0} + ((y - Y_{\text{start}}) \cdot 0.1250)$.
     - Pasillos laterales ($|X| > 0.50$): $U(x) = \frac{33.0}{256.0} + ((|x| - 0.50) \cdot 0.2500)$, $V(y) = \frac{192.0}{512.0} + ((y - Y_{\text{start}}) \cdot 0.1250)$.
   * **Cubierta Metálica en Puntas de Proa y Popa (`deck_metal_plain`):**
     Punta de proa ($Y < -4.50$) y punta de popa ($Y > 4.75$):
     - Carril central: $U(x) = \frac{1.0}{256.0} + (\frac{|x|}{0.50} \cdot \frac{32.0}{256.0})$, $V(y) = \frac{383.0}{512.0} + ((y - Y_{\text{start}}) \cdot 0.1250)$.
     - Franjas exteriores ($|X| > 0.50$): $U(x) = \frac{33.0}{256.0} + ((|x| - 0.50) \cdot 0.2500)$, $V(y) = \frac{383.0}{512.0} + ((y - Y_{\text{start}}) \cdot 0.1250)$.
     $$U(x) = \frac{33.0}{256.0} + ((|x| - 0.50) \cdot 0.2500) \quad [33\text{ a } 53\text{ px}]$$
     $$V(y) = \frac{383.0}{512.0} + ((y - Y_{\text{start}}) \cdot 0.1250)$$
     *(Conexión continua en $|X| = 0.50\text{ m}$ sin desfase de píxeles y con remaches en los vértices).*
