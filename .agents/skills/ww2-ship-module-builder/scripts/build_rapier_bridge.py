"""
Generador en Blender del Módulo 2: Puente de Mando Longeye (SS_Bridge_x5_LAC_Rapier)
del Crucero LAC Rapier (USS Pensacola CA-24, 1942).

Archivos generados/actualizados en c:\\andreia\\Pixelfleet\\Pixelfleet-editor\\blender\\rapier\\:
  - rapier_master.blend (Escena maestra con Casco + Puente Longeye)
  - hull_x40_LAC_Rapier.glb
  - SS_Bridge_x5_LAC_Rapier.glb (Módulo 2 con Origin en 0,0,0 de su base)
  - rapier_bridge_preview.png (Render de validación del Puente Longeye montado sobre el Casco)
"""

import math
import os
import sys
import bpy
import bmesh
from mathutils import Vector

PROJECT_ROOT = r"c:\andreia\Pixelfleet"
GODOT_ROOT = os.path.join(PROJECT_ROOT, "pixelfleet-towerDefense")
BLENDER_DIR = os.path.join(PROJECT_ROOT, "Pixelfleet-editor", "blender", "rapier")

SCRIPTS_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPTS_DIR not in sys.path:
    sys.path.append(SCRIPTS_DIR)

import build_albuquerque_bridge as abq_bridge
import build_rapier_hull as rapier_hull

STRUCT_TEX_PATH = os.path.join(
    GODOT_ROOT, "Assets", "Material", "Superstructure", "Structure_texture_EK_Kure.png"
)
BRIDGE_GLB_PATH = os.path.join(BLENDER_DIR, "SS_Bridge_x5_LAC_Rapier.glb")
MASTER_BLEND_PATH = os.path.join(BLENDER_DIR, "rapier_master.blend")
BRIDGE_RENDER_PATH = os.path.join(BLENDER_DIR, "rapier_bridge_preview.png")


def build_rapier_bridge() -> bpy.types.Object:
    """
    Construye el Módulo 2: Puente de Mando Longeye (SS_Bridge_x5_LAC_Rapier)
    con Origin en (0,0,0) de su base (sobre slot_Puente: Y = -3.35m, Z = 0.96m).
    Basado en la torre trípode de mando del USS Pensacola (CA-24, 1942):
      - Casamata inferior ancha con 6 emplazamientos circulares AA ((2)AAH + (4)AAH del plano).
      - Torreta telemétrica frontal sobre la barbeta #2 y timonera blindada con ventanas azules.
      - Mástil trípode pesado con plataforma intermedia de reflectores y cruceta de señales.
      - Cofa de dirección de tiro superior (Spotting Top) de dos niveles.
      - Gran antena de radar rectangular CXAM ("Longeye") en la cima del mástil.
    """
    mesh = bpy.data.meshes.new("SS_Bridge_x5_LAC_Rapier")
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.verify()

    UV_STEEL_WALL = ((0.03, 0.26), (0.45, 0.88))
    UV_DARK_DECK = ((0.58, 0.74), (0.64, 0.96))
    UV_BLUE_WINDOWS = ((0.319, 0.379), (0.946, 0.978))
    UV_DARK_METAL = ((0.703, 0.719), (0.520, 0.590))
    UV_LATTICE = ((0.77, 0.94), (0.37, 0.49))

    # 1. NIVEL 1: Casamata Base del Puente (Y_local = -1.15 a +1.15m, Z = 0.00 a 0.56m)
    base_profile = [
        (-0.56, -1.15),
        (-0.84, -0.65),
        (-0.84,  0.75),
        (-0.58,  1.15),
        (0.58,   1.15),
        (0.84,   0.75),
        (0.84,  -0.65),
        (0.56,  -1.15),
    ]
    abq_bridge.add_prism_from_profile(
        bm, base_profile, 0.00, 0.56, uv_layer, UV_STEEL_WALL, UV_DARK_DECK, cap_bottom=True
    )

    # 2. SEIS TINAS ANTIAÉREAS ALREDEDOR DE LA BASE DEL PUENTE ((2)AAH proa + (4)AAH flancos)
    # 2a. Par delantero ((2)AAH) en X = ±0.64m, Y_local = -0.58m
    for sign in (-1.0, 1.0):
        abq_bridge.add_cylinder_part(
            bm,
            (sign * 0.64, -0.58, 0.56),
            (sign * 0.64, -0.58, 0.80),
            0.25,
            0.26,
            10,
            uv_layer,
            UV_STEEL_WALL,
            UV_DARK_DECK,
        )
    # 2b. Cuatro emplazamientos laterales/traseros ((4)AAH) en dos alturas escalonadas
    for sign in (-1.0, 1.0):
        # Par exterior bajo (Y_local = +0.48m, X = ±0.72m)
        abq_bridge.add_cylinder_part(
            bm,
            (sign * 0.72, 0.48, 0.56),
            (sign * 0.72, 0.48, 0.80),
            0.24,
            0.25,
            10,
            uv_layer,
            UV_STEEL_WALL,
            UV_DARK_DECK,
        )
        # Par interior elevado (Y_local = +0.02m, X = ±0.56m, sobre plataforma de Z=0.56 a 0.94m)
        abq_bridge.add_cylinder_part(
            bm,
            (sign * 0.56, 0.02, 0.56),
            (sign * 0.56, 0.02, 0.96),
            0.22,
            0.23,
            10,
            uv_layer,
            UV_STEEL_WALL,
            UV_DARK_DECK,
        )

    # 3. PEDESTAL Y DIRECTOR SECUNDARIO FRONTAL (Y_local = -0.88m, Z = 0.56 a 1.62m)
    # Visible en el plano de perfil inmediatamente detrás de la Torreta #2 superfiring
    fwd_director_col = [
        (-0.24, -1.04),
        (-0.24, -0.68),
        (0.24,  -0.68),
        (0.24,  -1.04),
    ]
    abq_bridge.add_prism_from_profile(
        bm, fwd_director_col, 0.56, 1.34, uv_layer, UV_STEEL_WALL, UV_DARK_DECK
    )
    abq_bridge.add_cylinder_part(
        bm,
        (0.0, -0.86, 1.34),
        (0.0, -0.86, 1.62),
        0.20,
        0.18,
        8,
        uv_layer,
        UV_STEEL_WALL,
        UV_DARK_DECK,
    )

    # 4. NIVEL 2: Timonera Principal y Puente de Navegación (Y_local = -0.52 a +0.44m, Z = 0.56 a 1.46m)
    nav_profile = [
        (0.00,  -0.58),
        (-0.44, -0.40),
        (-0.46,  0.42),
        (0.46,   0.42),
        (0.44,  -0.40),
    ]
    # Cuerpo inferior de la timonera (0.56 a 1.12m)
    abq_bridge.add_prism_from_profile(
        bm, nav_profile, 0.56, 1.12, uv_layer, UV_STEEL_WALL, UV_DARK_DECK
    )
    # Franja de cristales azules del puente (1.12 a 1.28m)
    v_bot = [bm.verts.new((x, y, 1.12)) for x, y in nav_profile]
    v_top = [bm.verts.new((x, y, 1.28)) for x, y in nav_profile]
    n_nav = len(nav_profile)
    for i in range(n_nav):
        inext = (i + 1) % n_nav
        f = bm.faces.new((v_bot[i], v_bot[inext], v_top[inext], v_top[i]))
        if i in (0, 1, 3, 4):
            u0, u1 = UV_BLUE_WINDOWS[0]
            v0, v1 = UV_BLUE_WINDOWS[1]
            loops = f.loops
            loops[0][uv_layer].uv = (u0, v0)
            loops[1][uv_layer].uv = (u1, v0)
            loops[2][uv_layer].uv = (u1, v1)
            loops[3][uv_layer].uv = (u0, v1)
        else:
            abq_bridge.uv_box_map(bm, [f], uv_layer, UV_STEEL_WALL[0], UV_STEEL_WALL[1])

    # Techo y visera del puente (1.28 a 1.46m)
    abq_bridge.add_prism_from_profile(
        bm, nav_profile, 1.28, 1.46, uv_layer, UV_STEEL_WALL, UV_DARK_DECK
    )

    # Alerones abiertos de observación a Babor y Estribor en Z = 1.04 a 1.18m
    wings_mid = [
        (-0.74, -0.32),
        (-0.74, -0.04),
        (0.74,  -0.04),
        (0.74,  -0.32),
    ]
    abq_bridge.add_prism_from_profile(
        bm, wings_mid, 1.04, 1.18, uv_layer, UV_STEEL_WALL, UV_DARK_DECK, cap_bottom=True
    )

    # 5. NIVEL 3: Gran Mástil Trípode de Proa (Foremast Tripod, Z = 1.46 a 2.85m)
    # Pata maestra delantera vertical/inclinada
    abq_bridge.add_cylinder_part(
        bm,
        (0.0, -0.10, 1.44),
        (0.0,  0.02, 2.85),
        0.11,
        0.085,
        8,
        uv_layer,
        UV_STEEL_WALL,
        UV_DARK_METAL,
    )
    # Dos patas traseras diagonales del trípode apoyadas en la casamata (X = ±0.46m, Y = +0.58m)
    for sign in (-1.0, 1.0):
        abq_bridge.add_cylinder_part(
            bm,
            (sign * 0.46, 0.58, 0.56),
            (sign * 0.14, 0.14, 2.75),
            0.075,
            0.055,
            8,
            uv_layer,
            UV_STEEL_WALL,
            UV_DARK_METAL,
        )

    # Plataforma Intermedia de Señales y Reflectores en el Trípode (Z = 2.12 a 2.26m)
    mid_plat = [
        (-0.56, -0.22),
        (-0.56,  0.34),
        (0.56,   0.34),
        (0.56,  -0.22),
    ]
    abq_bridge.add_prism_from_profile(
        bm, mid_plat, 2.12, 2.26, uv_layer, UV_STEEL_WALL, UV_DARK_DECK, cap_bottom=True
    )
    # Cruceta ancha de banderas/señales en Z = 2.22m
    abq_bridge.add_cylinder_part(
        bm,
        (-0.96, 0.08, 2.22),
        (0.96,  0.08, 2.22),
        0.028,
        0.028,
        8,
        uv_layer,
        UV_DARK_METAL,
        UV_DARK_METAL,
    )

    # 6. NIVEL 4: Cofa de Dirección de Tiro Principal ("Spotting Top" Longeye, Z = 2.72 a 3.58m)
    spotting_lower = [
        (0.00,  -0.36),
        (-0.34, -0.20),
        (-0.34,  0.36),
        (0.34,   0.36),
        (0.34,  -0.20),
    ]
    abq_bridge.add_prism_from_profile(
        bm, spotting_lower, 2.72, 3.16, uv_layer, UV_STEEL_WALL, UV_DARK_DECK, cap_bottom=True
    )
    # Nivel superior del Director de Tiro Mk 34 con visores azules (Z = 3.16 a 3.54m)
    spotting_upper = [
        (-0.24, -0.24),
        (-0.24,  0.24),
        (0.24,   0.24),
        (0.24,  -0.24),
    ]
    abq_bridge.add_prism_from_profile(
        bm, spotting_upper, 3.16, 3.42, uv_layer, UV_STEEL_WALL, UV_DARK_DECK
    )
    abq_bridge.add_prism_from_profile(
        bm, spotting_upper, 3.42, 3.56, uv_layer, UV_BLUE_WINDOWS, UV_DARK_DECK
    )

    # 7. NIVEL 5: Antena de Radar Rectangular CXAM ("Longeye", Z = 3.56 a 4.35m)
    # Pedestal del radar sobre la cofa
    abq_bridge.add_cylinder_part(
        bm,
        (0.0, -0.04, 3.56),
        (0.0, -0.04, 3.88),
        0.055,
        0.045,
        8,
        uv_layer,
        UV_STEEL_WALL,
        UV_DARK_METAL,
    )
    # Gran pantalla rectangular del radar CXAM mapeada a la rejilla reticulada (UV_LATTICE)
    cxam_screen = [
        (-0.42, -0.08),
        (-0.42,  0.00),
        (0.42,   0.00),
        (0.42,  -0.08),
    ]
    abq_bridge.add_prism_from_profile(
        bm, cxam_screen, 3.88, 4.36, uv_layer, UV_LATTICE, UV_STEEL_WALL, cap_bottom=True
    )

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()

    mat_struct = bpy.data.materials.get("M_Atlas_Superstructure")
    if not mat_struct:
        mat_struct = rapier_hull.create_pixel_material(
            "M_Atlas_Superstructure", STRUCT_TEX_PATH, (0.38, 0.40, 0.42, 1.0)
        )
    mesh.materials.append(mat_struct)

    bridge_obj = bpy.data.objects.new("SS_Bridge_x5_LAC_Rapier", mesh)
    bpy.context.collection.objects.link(bridge_obj)

    # Sub-slots hijos del Puente Longeye (6 emplazamientos AAH/AAL + Radar)
    sub_slots = [
        ("slot_Bridge_AAH_Proa_Estribor", (-0.64, -0.58, 0.80), -90.0),
        ("slot_Bridge_AAH_Proa_Babor",    (0.64,  -0.58, 0.80),  90.0),
        ("slot_Bridge_AAH_Mid_Estribor",  (-0.56,  0.02, 0.96), -90.0),
        ("slot_Bridge_AAH_Mid_Babor",     (0.56,   0.02, 0.96),  90.0),
        ("slot_Bridge_AAH_Popa_Estribor", (-0.72,  0.48, 0.80), -90.0),
        ("slot_Bridge_AAH_Popa_Babor",    (0.72,   0.48, 0.80),  90.0),
        ("slot_Radar_CXAM",               (0.00,  -0.04, 3.88),   0.0),
    ]
    for s_name, s_loc, s_rot in sub_slots:
        emp = bpy.data.objects.new(s_name, None)
        emp.empty_display_type = "PLAIN_AXES"
        emp.empty_display_size = 0.25
        emp.location = Vector(s_loc)
        emp.rotation_euler = (0.0, 0.0, math.radians(s_rot))
        bpy.context.collection.objects.link(emp)
        emp.parent = bridge_obj

    return bridge_obj


def render_bridge_validation(out_path: str):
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
    sun_obj.rotation_euler = (math.radians(48), math.radians(12), math.radians(-42))
    bpy.context.collection.objects.link(sun_obj)

    fill_data = bpy.data.lights.new(name="Sun_Fill", type="SUN")
    fill_data.energy = 2.0
    fill_obj = bpy.data.objects.new(name="Sun_Fill", object_data=fill_data)
    fill_obj.rotation_euler = (math.radians(60), math.radians(-20), math.radians(138))
    bpy.context.collection.objects.link(fill_obj)

    cam_data = bpy.data.cameras.new(name="Validation_Cam_Rapier_Bridge")
    cam_data.lens = 35
    cam_obj = bpy.data.objects.new(name="Validation_Cam_Rapier_Bridge", object_data=cam_data)
    cam_obj.location = Vector((-8.2, -9.2, 4.8))
    target = Vector((0.0, -3.4, 2.55))
    direction = target - cam_obj.location
    cam_obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    bpy.context.collection.objects.link(cam_obj)
    scene.camera = cam_obj

    scene.render.filepath = out_path
    bpy.ops.render.render(write_still=True)


def main():
    os.makedirs(BLENDER_DIR, exist_ok=True)
    rapier_hull.clear_scene()

    # 1. Módulo 1: Casco del Rapier
    hull_obj = rapier_hull.build_rapier_hull()
    abq_bridge.export_object_hierarchy_glb(hull_obj, rapier_hull.EXPORT_GLB_PATH)

    # 2. Módulo 2: Puente de Mando Longeye
    bridge_obj = build_rapier_bridge()
    abq_bridge.export_object_hierarchy_glb(bridge_obj, BRIDGE_GLB_PATH)

    # 3. Ensamblar el Puente sobre slot_Puente del Casco
    slot_puente = bpy.data.objects.get("slot_Puente")
    bridge_obj.location = slot_puente.location.copy() if slot_puente else Vector((0.0, -3.35, 0.96))
    bridge_obj.parent = hull_obj

    # 4. Guardar escena maestra .blend
    bpy.ops.wm.save_as_mainfile(filepath=MASTER_BLEND_PATH)

    # 5. Renderizar vista de validación
    render_bridge_validation(BRIDGE_RENDER_PATH)
    print("SUCCESS_RAPIER_BRIDGE_EXPORT_AND_RENDER")


if __name__ == "__main__":
    main()
