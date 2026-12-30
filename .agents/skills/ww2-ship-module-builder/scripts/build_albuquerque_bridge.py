"""
Generador en Blender del Módulo 1 (Casco) + Módulo 2 (Puente de Mando / Bridge)
de la Fragata USS Albuquerque (PF-7) - Clase Tacoma.

Archivos generados en c:\\andreia\\Pixelfleet\\Pixelfleet-editor\\blender\\albuquerque\\:
  - albuquerque_master.blend (Escena maestra ensamblada)
  - hull_x24_LAC_Albuquerque.glb (Módulo 1: Casco)
  - SS_Bridge_x4_LAC_Albuquerque.glb (Módulo 2: Puente de Mando con Origen en 0,0,0 de su base)
  - albuquerque_bridge_preview.png (Render de validación del Puente montado sobre el Casco)
"""

import math
import os
import sys
import bpy
import bmesh
from mathutils import Vector, Matrix

PROJECT_ROOT = r"c:\andreia\Pixelfleet"
GODOT_ROOT = os.path.join(PROJECT_ROOT, "pixelfleet-towerDefense")
BLENDER_DIR = os.path.join(PROJECT_ROOT, "Pixelfleet-editor", "blender", "albuquerque")

SCRIPTS_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPTS_DIR not in sys.path:
    sys.path.append(SCRIPTS_DIR)

import build_albuquerque_hull as hull_builder

STRUCT_TEX_PATH = os.path.join(
    GODOT_ROOT, "Assets", "Material", "Superstructure", "Structure_texture_EK_Kure.png"
)
BRIDGE_GLB_PATH = os.path.join(BLENDER_DIR, "SS_Bridge_x4_LAC_Albuquerque.glb")
MASTER_BLEND_PATH = os.path.join(BLENDER_DIR, "albuquerque_master.blend")
BRIDGE_RENDER_PATH = os.path.join(BLENDER_DIR, "albuquerque_bridge_preview.png")


def uv_box_map(bm, faces, uv_layer, u_range, v_range):
    """Mapea caras rectangulares/prismáticas dentro de una región UV (u0..u1, v0..v1)."""
    if not faces:
        return
    bm.normal_update()
    u0, u1 = u_range
    v0, v1 = v_range
    all_verts = [lp.vert.co for f in faces for lp in f.loops]
    z_min = min(v.z for v in all_verts)
    z_max = max(v.z for v in all_verts)
    dz = max(0.08, z_max - z_min)
    for f in faces:
        n = f.normal
        for loop in f.loops:
            co = loop.vert.co
            if abs(n.z) > 0.75:
                # Cara horizontal (techo/piso)
                u_t = (co.x + 0.8) / 1.6
                v_t = (co.y + 0.9) / 1.8
            elif abs(n.x) > abs(n.y):
                # Cara lateral (Babor/Estribor)
                u_t = (co.y + 0.9) / 1.8
                v_t = (co.z - z_min) / dz
            else:
                # Cara frontal/trasera
                u_t = (co.x + 0.8) / 1.6
                v_t = (co.z - z_min) / dz
            u = u0 + max(0.0, min(1.0, u_t)) * (u1 - u0)
            v = v0 + max(0.0, min(1.0, v_t)) * (v1 - v0)
            loop[uv_layer].uv = (u, v)


def add_prism_from_profile(bm, xy_pts, z0, z1, uv_layer, side_uv, top_uv, cap_bottom=False):
    """Crea un prisma extruido entre z0 y z1 a partir de una lista de puntos (x,y) en sentido antihorario."""
    v_bot = [bm.verts.new((x, y, z0)) for x, y in xy_pts]
    v_top = [bm.verts.new((x, y, z1)) for x, y in xy_pts]
    n = len(xy_pts)
    side_faces = []
    for i in range(n):
        inext = (i + 1) % n
        f = bm.faces.new((v_bot[i], v_bot[inext], v_top[inext], v_top[i]))
        side_faces.append(f)
    f_top = bm.faces.new(v_top)
    top_faces = [f_top]
    if cap_bottom:
        f_bot = bm.faces.new(list(reversed(v_bot)))
        top_faces.append(f_bot)
    uv_box_map(bm, side_faces, uv_layer, side_uv[0], side_uv[1])
    uv_box_map(bm, top_faces, uv_layer, top_uv[0], top_uv[1])
    return side_faces, top_faces


def add_cylinder_part(bm, p0, p1, r0, r1, segments, uv_layer, side_uv, top_uv):
    """Crea un cilindro/cono entre p0 y p1 con radios r0 y r1."""
    v0 = Vector(p0)
    v1 = Vector(p1)
    axis = v1 - v0
    length = axis.length
    if length < 1e-5:
        return
    axis_n = axis.normalized()
    up_ref = Vector((1.0, 0.0, 0.0)) if abs(axis_n.z) > 0.9 else Vector((0.0, 0.0, 1.0))
    t1 = axis_n.cross(up_ref).normalized()
    t2 = axis_n.cross(t1).normalized()

    ring0 = []
    ring1 = []
    for i in range(segments):
        ang = (2.0 * math.pi * i) / segments
        ca, sa = math.cos(ang), math.sin(ang)
        offset0 = (t1 * ca + t2 * sa) * r0
        offset1 = (t1 * ca + t2 * sa) * r1
        ring0.append(bm.verts.new(v0 + offset0))
        ring1.append(bm.verts.new(v1 + offset1))

    side_faces = []
    for i in range(segments):
        inext = (i + 1) % segments
        f = bm.faces.new((ring0[i], ring0[inext], ring1[inext], ring1[i]))
        side_faces.append(f)
    f_top = bm.faces.new(ring1)
    f_bot = bm.faces.new(list(reversed(ring0)))

    u0, u1 = side_uv[0]
    v0_uv, v1_uv = side_uv[1]
    for idx, f in enumerate(side_faces):
        u_a = u0 + (idx / segments) * (u1 - u0)
        u_b = u0 + ((idx + 1) / segments) * (u1 - u0)
        loops = f.loops
        loops[0][uv_layer].uv = (u_a, v0_uv)
        loops[1][uv_layer].uv = (u_b, v0_uv)
        loops[2][uv_layer].uv = (u_b, v1_uv)
        loops[3][uv_layer].uv = (u_a, v1_uv)

    uv_box_map(bm, [f_top, f_bot], uv_layer, top_uv[0], top_uv[1])


def build_albuquerque_bridge() -> bpy.types.Object:
    """
    Construye el Módulo 2: Puente de Mando (SS_Bridge_x4_LAC_Albuquerque)
    con Origin en (0,0,0) en la base donde apoya sobre slot_Puente.
    Orientación Blender: Proa = -Y, Popa = +Y, Babor = +X, Estribor = -X, Arriba = +Z.
    """
    mesh = bpy.data.meshes.new("SS_Bridge_x4_LAC_Albuquerque")
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.verify()

    # Regiones UV en Structure_texture_EK_Kure.png
    UV_STEEL_WALL = ((0.03, 0.26), (0.45, 0.88))
    UV_DARK_DECK = ((0.58, 0.74), (0.64, 0.96))
    UV_BLUE_WINDOWS = ((0.319, 0.379), (0.946, 0.978))
    UV_DARK_METAL = ((0.701, 0.722), (0.515, 0.595))

    # 1. NIVEL 1: Casamata Base del Puente (Z = 0.00 a 0.46m)
    # Frente acuñado en V según plano superior de la clase Tacoma
    base_profile = [
        (0.00, -0.78),   # Punta frontal de proa (-Y)
        (-0.46, -0.58),  # Chaflán estribor
        (-0.64, -0.15),  # Costado estribor proa
        (-0.64,  0.76),  # Costado estribor popa
        (0.64,   0.76),  # Costado babor popa
        (0.64,  -0.15),  # Costado babor proa
        (0.46,  -0.58),  # Chaflán babor
    ]
    add_prism_from_profile(
        bm, base_profile, 0.00, 0.46, uv_layer, UV_STEEL_WALL, UV_DARK_DECK, cap_bottom=True
    )

    # 2. PLATAFORMA DE ALERONES DEL PUENTE (Bridge Wings, Z = 0.46 a 0.54m + parapeto hasta 0.68m)
    wings_profile = [
        (0.00, -0.68),
        (-0.72, -0.32),
        (-0.72,  0.54),
        (0.72,   0.54),
        (0.72,  -0.32),
    ]
    add_prism_from_profile(
        bm, wings_profile, 0.46, 0.54, uv_layer, UV_STEEL_WALL, UV_DARK_DECK
    )

    # Parapetos protectores (bulwarks) en los alerones laterales
    for sign in (-1.0, 1.0):
        wing_wall = [
            (sign * 0.64, -0.30),
            (sign * 0.72, -0.30),
            (sign * 0.72,  0.52),
            (sign * 0.64,  0.52),
        ]
        add_prism_from_profile(
            bm, wing_wall, 0.54, 0.70, uv_layer, UV_STEEL_WALL, UV_STEEL_WALL
        )

    # 3. NIVEL 2: Timonera / Cabina de Mando Cerrada (Wheelhouse, Z = 0.54 a 0.98m)
    # Dividida en parte baja (0.54..0.74), franja de ventanas azules (0.74..0.88) y visera superior (0.88..0.98)
    wheelhouse_profile = [
        (0.00, -0.58),
        (-0.42, -0.42),
        (-0.44,  0.14),
        (0.44,   0.14),
        (0.42,  -0.42),
    ]
    # Tramo inferior acero
    add_prism_from_profile(
        bm, wheelhouse_profile, 0.54, 0.74, uv_layer, UV_STEEL_WALL, UV_DARK_DECK
    )
    # Tramo ventanas azules (frente y costados de proa con cristal azul, popa acero)
    v_bot = [bm.verts.new((x, y, 0.74)) for x, y in wheelhouse_profile]
    v_top = [bm.verts.new((x, y, 0.87)) for x, y in wheelhouse_profile]
    n_wh = len(wheelhouse_profile)
    for i in range(n_wh):
        inext = (i + 1) % n_wh
        f = bm.faces.new((v_bot[i], v_bot[inext], v_top[inext], v_top[i]))
        # Las caras frontales (i=0, 1, 3, 4) llevan ventanas azules; la trasera (i=2) acero
        if i in (0, 1, 3, 4):
            u0, u1 = UV_BLUE_WINDOWS[0]
            v0, v1 = UV_BLUE_WINDOWS[1]
            loops = f.loops
            loops[0][uv_layer].uv = (u0, v0)
            loops[1][uv_layer].uv = (u1, v0)
            loops[2][uv_layer].uv = (u1, v1)
            loops[3][uv_layer].uv = (u0, v1)
        else:
            uv_box_map(bm, [f], uv_layer, UV_STEEL_WALL[0], UV_STEEL_WALL[1])

    # Visera y techo de timonera (0.87 a 0.98m)
    add_prism_from_profile(
        bm, wheelhouse_profile, 0.87, 0.98, uv_layer, UV_STEEL_WALL, UV_DARK_DECK
    )

    # 4. CASETA DE DERROTA / RADIO DETRÁS DE LA TIMONERA (Z = 0.54 a 0.84m, Y = 0.14 a 0.68m)
    chart_profile = [
        (-0.36, 0.14),
        (-0.36, 0.68),
        (0.36,  0.68),
        (0.36,  0.14),
    ]
    add_prism_from_profile(
        bm, chart_profile, 0.54, 0.84, uv_layer, UV_STEEL_WALL, UV_DARK_DECK
    )

    # 5. Tinas Circulares Antiaéreas Abiertas (20mm Oerlikon Gun Tubs) en Babor y Estribor (Y = +0.28m, X = ±0.54m)
    for sign in (-1.0, 1.0):
        # Anillo exterior del parapeto circular
        add_cylinder_part(
            bm,
            (sign * 0.54, 0.28, 0.54),
            (sign * 0.54, 0.28, 0.75),
            0.21,
            0.22,
            10,
            uv_layer,
            UV_STEEL_WALL,
            UV_DARK_DECK,
        )
        # Pedestal central interno para el cañón Oerlikon 20mm
        add_cylinder_part(
            bm,
            (sign * 0.54, 0.28, 0.75),
            (sign * 0.54, 0.28, 0.79),
            0.07,
            0.06,
            8,
            uv_layer,
            UV_DARK_METAL,
            UV_DARK_METAL,
        )

    # 6. NIVEL 3: Director de Tiro / Telémetro Superior (Z = 0.98 a 1.36m, Y = -0.18m)
    add_cylinder_part(
        bm,
        (0.0, -0.18, 0.98),
        (0.0, -0.18, 1.24),
        0.24,
        0.24,
        10,
        uv_layer,
        UV_STEEL_WALL,
        UV_DARK_DECK,
    )
    # Cúpula / Visor del Director de Tiro con ranura óptica azul
    director_hood = [
        (-0.18, -0.34),
        (-0.18, -0.04),
        (0.18,  -0.04),
        (0.18,  -0.34),
    ]
    add_prism_from_profile(
        bm, director_hood, 1.24, 1.38, uv_layer, UV_BLUE_WINDOWS, UV_STEEL_WALL
    )

    # 7. MÁSTIL TRÍPODE PRINCIPAL (Mainmast clase Tacoma, Z = 0.84m hasta Z = 2.95m)
    # Palo vertical principal ligeramente inclinado hacia popa (raked mast)
    mast_base = (0.0, 0.36, 0.80)
    mast_top = (0.0, 0.52, 2.95)
    add_cylinder_part(
        bm, mast_base, mast_top, 0.065, 0.032, 8, uv_layer, UV_STEEL_WALL, UV_DARK_METAL
    )

    # Patas diagonales del trípode hacia Babor y Estribor
    for sign in (-1.0, 1.0):
        strut_base = (sign * 0.32, 0.58, 0.80)
        strut_join = (0.0, 0.45, 2.05)
        add_cylinder_part(
            bm, strut_base, strut_join, 0.042, 0.030, 8, uv_layer, UV_STEEL_WALL, UV_DARK_METAL
        )

    # Cruceta Horizontal Principal (Yardarm) en Z = 2.38m
    add_cylinder_part(
        bm,
        (-0.58, 0.48, 2.38),
        (0.58,  0.48, 2.38),
        0.026,
        0.026,
        8,
        uv_layer,
        UV_DARK_METAL,
        UV_DARK_METAL,
    )
    # Cruceta Superior Menor en Z = 2.72m
    add_cylinder_part(
        bm,
        (-0.34, 0.50, 2.72),
        (0.34,  0.50, 2.72),
        0.020,
        0.020,
        8,
        uv_layer,
        UV_DARK_METAL,
        UV_DARK_METAL,
    )

    # Plataforma y Domo de Radar de Búsqueda (SL/SA Radar) frente al mástil en Z = 2.18m
    radar_plat = [
        (-0.14, 0.18),
        (-0.14, 0.44),
        (0.14,  0.44),
        (0.14,  0.18),
    ]
    add_prism_from_profile(
        bm, radar_plat, 2.12, 2.18, uv_layer, UV_STEEL_WALL, UV_DARK_DECK
    )
    add_cylinder_part(
        bm,
        (0.0, 0.26, 2.18),
        (0.0, 0.26, 2.36),
        0.10,
        0.09,
        8,
        uv_layer,
        UV_DARK_METAL,
        UV_STEEL_WALL,
    )

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()

    mat_struct = hull_builder.create_pixel_material(
        "M_Atlas_Superstructure", STRUCT_TEX_PATH, (0.38, 0.40, 0.42, 1.0)
    )
    mesh.materials.append(mat_struct)

    bridge_obj = bpy.data.objects.new("SS_Bridge_x4_LAC_Albuquerque", mesh)
    bpy.context.collection.objects.link(bridge_obj)

    # Sub-slots hijos del Puente (relativos al Origin 0,0,0 de SS_Bridge_x4_LAC_Albuquerque)
    sub_slots = [
        ("slot_AA_Estribor", (-0.54, 0.28, 0.54), -90.0),
        ("slot_AA_Babor",    (0.54,  0.28, 0.54),  90.0),
        ("slot_Director_Proa", (0.0, -0.18, 1.38),   0.0),
        ("slot_Radar_Techo",   (0.0,  0.26, 2.36),   0.0),
    ]
    for s_name, s_loc, s_rot in sub_slots:
        emp = bpy.data.objects.new(s_name, None)
        emp.empty_display_type = "PLAIN_AXES"
        emp.empty_display_size = 0.22
        emp.location = Vector(s_loc)
        emp.rotation_euler = (0.0, 0.0, math.radians(s_rot))
        bpy.context.collection.objects.link(emp)
        emp.parent = bridge_obj

    return bridge_obj


def export_object_hierarchy_glb(root_obj: bpy.types.Object, filepath: str):
    """Exporta un objeto raíz (con su Origin en 0,0,0) y sus hijos a un archivo .glb."""
    os.makedirs(os.path.dirname(filepath), exist_ok=True)
    saved_loc = root_obj.location.copy()
    saved_rot = root_obj.rotation_euler.copy()
    saved_parent = root_obj.parent

    # Temporalmente colocar en (0,0,0) sin padre para exportar con Origin limpio
    root_obj.parent = None
    root_obj.location = Vector((0.0, 0.0, 0.0))
    root_obj.rotation_euler = (0.0, 0.0, 0.0)

    bpy.ops.object.select_all(action="DESELECT")
    root_obj.select_set(True)
    for ch in root_obj.children_recursive:
        ch.select_set(True)
    bpy.context.view_layer.objects.active = root_obj

    bpy.ops.export_scene.gltf(
        filepath=filepath,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=True,
        export_materials="EXPORT",
        export_image_format="NONE",
        export_cameras=False,
        export_lights=False,
    )

    root_obj.parent = saved_parent
    root_obj.location = saved_loc
    root_obj.rotation_euler = saved_rot


def render_bridge_validation(out_path: str):
    """Renderiza una vista 3/4 cercana enfocada en la proa y el Puente de Mando sobre el casco."""
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    scene = bpy.context.scene
    scene.render.engine = (
        "BLENDER_EEVEE_NEXT"
        if "BLENDER_EEVEE_NEXT"
        in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items.keys()
        else "BLENDER_EEVEE"
    )
    scene.render.resolution_x = 1280
    scene.render.resolution_y = 720
    scene.render.film_transparent = False

    world = bpy.data.worlds.get("World") or bpy.data.worlds.new("World")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs[0].default_value = (0.09, 0.13, 0.18, 1.0)
        bg.inputs[1].default_value = 1.0

    sun_data = bpy.data.lights.new(name="Sun_Main", type="SUN")
    sun_data.energy = 4.2
    sun_obj = bpy.data.objects.new(name="Sun_Main", object_data=sun_data)
    sun_obj.rotation_euler = (math.radians(48), math.radians(12), math.radians(-40))
    bpy.context.collection.objects.link(sun_obj)

    fill_data = bpy.data.lights.new(name="Sun_Fill", type="SUN")
    fill_data.energy = 2.0
    fill_obj = bpy.data.objects.new(name="Sun_Fill", object_data=fill_data)
    fill_obj.rotation_euler = (math.radians(60), math.radians(-20), math.radians(140))
    bpy.context.collection.objects.link(fill_obj)

    cam_data = bpy.data.cameras.new(name="Validation_Cam_Bridge")
    cam_data.lens = 35
    cam_obj = bpy.data.objects.new(name="Validation_Cam_Bridge", object_data=cam_data)
    # Vista 3/4 de proa-estribor mostrando todo el Puente y el Mástil Trípode completo sobre el casco
    cam_obj.location = Vector((-6.4, -6.6, 3.8))
    target = Vector((0.0, -1.65, 2.05))
    direction = target - cam_obj.location
    rot_quat = direction.to_track_quat("-Z", "Y")
    cam_obj.rotation_euler = rot_quat.to_euler()
    bpy.context.collection.objects.link(cam_obj)
    scene.camera = cam_obj

    scene.render.filepath = out_path
    bpy.ops.render.render(write_still=True)


def main():
    os.makedirs(BLENDER_DIR, exist_ok=True)
    hull_builder.clear_scene()

    # 1. Construir y exportar Módulo 1 (Casco) en Pixelfleet-editor/blender/albuquerque/
    hull_obj = hull_builder.build_albuquerque_hull()
    export_object_hierarchy_glb(hull_obj, hull_builder.EXPORT_GLB_PATH)

    # 2. Construir y exportar Módulo 2 (Puente de Mando) con su Origin limpio en (0,0,0)
    bridge_obj = build_albuquerque_bridge()
    export_object_hierarchy_glb(bridge_obj, BRIDGE_GLB_PATH)

    # 3. Ensamblar el Puente sobre el slot_Puente del Casco en la escena maestra
    slot_puente = bpy.data.objects.get("slot_Puente")
    if slot_puente:
        bridge_obj.location = slot_puente.location.copy()
        bridge_obj.parent = hull_obj
    else:
        bridge_obj.location = Vector((0.0, -1.95, 0.90))
        bridge_obj.parent = hull_obj

    # 4. Guardar escena maestra .blend en Pixelfleet-editor/blender/albuquerque/
    bpy.ops.wm.save_as_mainfile(filepath=MASTER_BLEND_PATH)

    # 5. Renderizar vista de validación
    render_bridge_validation(BRIDGE_RENDER_PATH)
    print("SUCCESS_BRIDGE_EXPORT_AND_RENDER")


if __name__ == "__main__":
    main()
