"""
Generador en Blender del Módulo 4: Plataforma de Mando "Signal-Hub", Chimenea #2 y Mástil de Popa
(SS_Support_x5_LAC_Rapier) del Crucero LAC Rapier (USS Pensacola CA-24, 1942).

Archivos generados/actualizados en c:\\andreia\\Pixelfleet\\Pixelfleet-editor\\blender\\rapier\\:
  - rapier_master.blend (Escena maestra con Casco + Puente + Sala de Máquinas + Soporte Signal-Hub)
  - hull_x40_LAC_Rapier.glb
  - SS_Bridge_x5_LAC_Rapier.glb
  - SS_Engine_x4_LAC_Rapier.glb
  - SS_Support_x5_LAC_Rapier.glb (Módulo 4 con Origin en 0,0,0 de su base)
  - rapier_support_preview.png (Render de validación del Módulo 4 montado en el barco)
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
import build_albuquerque_engine as abq_engine
import build_rapier_hull as rapier_hull
import build_rapier_bridge as rapier_bridge
import build_rapier_engine as rapier_engine

SUPPORT_GLB_PATH = os.path.join(BLENDER_DIR, "SS_Support_x5_LAC_Rapier.glb")
MASTER_BLEND_PATH = os.path.join(BLENDER_DIR, "rapier_master.blend")
SUPPORT_RENDER_PATH = os.path.join(BLENDER_DIR, "rapier_support_preview.png")


def build_rapier_support() -> bpy.types.Object:
    """
    Construye el Módulo 4: Plataforma de Mando "Signal-Hub" (SS_Support_x5_LAC_Rapier)
    con Origin en (0,0,0) de su base (sobre slot_Soporte: Y = +2.15m, Z = 0.94m).
    Incluye (según las secciones TOWER/ENGINE, (4)AAH y SUPPO/ARSENAL del plano USS Pensacola):
      1. Casamata de galerías antiaéreas con 4 emplazamientos laterales ((4)AAH / 5"/25cal).
      2. Segunda Chimenea Elíptica Inclinada (Chimenea #2) con capuchón negro.
      3. Superestructura central de radio y control "Signal-Hub" con mástil de antena alto.
      4. Torre trípode de dirección de tiro de popa (Mainmast / Aft Spotting Top) frente a la Torreta #3.
    """
    mesh = bpy.data.meshes.new("SS_Support_x5_LAC_Rapier")
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.verify()

    UV_STEEL_WALL = ((0.03, 0.26), (0.45, 0.88))
    UV_DARK_DECK = ((0.58, 0.74), (0.64, 0.96))
    UV_BLACK_CAP = ((0.703, 0.719), (0.520, 0.590))
    UV_BLUE_WINDOWS = ((0.319, 0.379), (0.946, 0.978))
    UV_BOAT_TAN = ((0.78, 0.94), (0.66, 0.94))

    # 1. CASAMATA PRINCIPAL DE SOPORTE Y GALERÍA AA (Y_local = -1.42 a +0.45m, Z = 0.00 a 0.48m)
    main_house = [
        (-0.56, -1.42),
        (-0.82, -1.15),
        (-0.82,  0.22),
        (-0.54,  0.48),
        (0.54,   0.48),
        (0.82,   0.22),
        (0.82,  -1.15),
        (0.56,  -1.42),
    ]
    abq_bridge.add_prism_from_profile(
        bm, main_house, 0.00, 0.48, uv_layer, UV_STEEL_WALL, UV_DARK_DECK, cap_bottom=True
    )

    # 2. CUATRO EMPLAZAMIENTOS LATERALES AA PESADOS ((4)AAH / 5"/25cal en Babor y Estribor)
    for sign in (-1.0, 1.0):
        for y_aa in (-0.96, -0.18):
            abq_bridge.add_cylinder_part(
                bm,
                (sign * 0.68, y_aa, 0.48),
                (sign * 0.68, y_aa, 0.70),
                0.24,
                0.25,
                10,
                uv_layer,
                UV_STEEL_WALL,
                UV_DARK_DECK,
            )

    # 3. SEGUNDA CHIMENEA ELÍPTICA INCLINADA (Chimenea #2 en Y_local = -0.92m, Z = 0.48 a 1.98m)
    abq_engine.add_elliptical_funnel(
        bm,
        p0=(0.0, -0.92, 0.46),
        p1=(0.0, -0.78, 1.98),
        rx=0.28,
        ry=0.40,
        segments=14,
        uv_layer=uv_layer,
        body_uv=UV_STEEL_WALL,
        cap_uv=UV_BLACK_CAP,
        deck_uv=UV_DARK_DECK,
    )
    # Tubería de vapor de la Chimenea #2
    abq_bridge.add_cylinder_part(
        bm,
        (0.0, -1.32, 0.48),
        (0.0, -1.18, 1.84),
        0.030,
        0.026,
        8,
        uv_layer,
        UV_STEEL_WALL,
        UV_BLACK_CAP,
    )

    # 4. CASETA ELEVADA DE RADIO Y COMUNICACIONES "SIGNAL-HUB" (Y_local = -0.45 a +0.35m, Z = 0.48 a 1.16m)
    signal_house = [
        (-0.42, -0.45),
        (-0.42,  0.35),
        (0.42,   0.35),
        (0.42,  -0.45),
    ]
    abq_bridge.add_prism_from_profile(
        bm, signal_house, 0.48, 0.96, uv_layer, UV_STEEL_WALL, UV_DARK_DECK
    )
    # Cabina superior de radio y reflectores (Z = 0.96 a 1.24m)
    radio_cab = [
        (-0.28, -0.28),
        (-0.28,  0.26),
        (0.28,   0.26),
        (0.28,  -0.28),
    ]
    abq_bridge.add_prism_from_profile(
        bm, radio_cab, 0.96, 1.24, uv_layer, UV_STEEL_WALL, UV_DARK_DECK
    )
    # Mástil alto de antena de radio y pabellón (visible detrás de la Chimenea #2 en el plano)
    abq_bridge.add_cylinder_part(
        bm,
        (0.0, 0.16, 1.24),
        (0.0, 0.24, 2.58),
        0.036,
        0.018,
        8,
        uv_layer,
        UV_STEEL_WALL,
        UV_BLACK_CAP,
    )
    # Cruceta de radio en Z = 2.15m
    abq_bridge.add_cylinder_part(
        bm,
        (-0.46, 0.21, 2.15),
        (0.46,  0.21, 2.15),
        0.018,
        0.018,
        6,
        uv_layer,
        UV_BLACK_CAP,
        UV_BLACK_CAP,
    )

    # 5. CASETA TRASERA Y TORRE TRÍPODE DE DIRECCIÓN DE POPA ("SUPPO/ARSENAL", Y_local = +0.48 a +1.40m)
    aft_deckhouse = [
        (-0.48, 0.48),
        (-0.48, 1.38),
        (0.48,  1.38),
        (0.48,  0.48),
    ]
    abq_bridge.add_prism_from_profile(
        bm, aft_deckhouse, 0.00, 0.42, uv_layer, UV_STEEL_WALL, UV_DARK_DECK, cap_bottom=True
    )

    # Botes auxiliares / lanchas motoras a Babor y Estribor de la caseta trasera (según el plano lateral)
    for sign in (-1.0, 1.0):
        abq_engine.add_ship_boat(
            bm, sign * 0.68, 0.82, 0.20, uv_layer, UV_STEEL_WALL, UV_BOAT_TAN
        )

    # Trípode y Torre de Control de Popa (Aft Tripod Control Tower en Y_local = +1.05m, Z = 0.42 a 1.88m)
    abq_bridge.add_cylinder_part(
        bm,
        (0.0, 1.08, 0.42),
        (0.0, 1.05, 1.36),
        0.12,
        0.10,
        8,
        uv_layer,
        UV_STEEL_WALL,
        UV_DARK_DECK,
    )
    for sign in (-1.0, 1.0):
        abq_bridge.add_cylinder_part(
            bm,
            (sign * 0.34, 0.72, 0.42),
            (sign * 0.12, 1.02, 1.34),
            0.055,
            0.045,
            8,
            uv_layer,
            UV_STEEL_WALL,
            UV_BLACK_CAP,
        )

    # Cofa de Dirección de Tiro de Popa (Aft Spotting Top, Z = 1.32 a 1.78m)
    aft_top = [
        (-0.28, 0.82),
        (-0.28, 1.28),
        (0.28,  1.28),
        (0.28,  0.82),
    ]
    abq_bridge.add_prism_from_profile(
        bm, aft_top, 1.32, 1.62, uv_layer, UV_STEEL_WALL, UV_DARK_DECK, cap_bottom=True
    )
    abq_bridge.add_prism_from_profile(
        bm, aft_top, 1.62, 1.74, uv_layer, UV_BLUE_WINDOWS, UV_DARK_DECK
    )
    # Director telemétrico superior de popa (Z = 1.74 a 1.98m)
    abq_bridge.add_cylinder_part(
        bm,
        (0.0, 1.05, 1.74),
        (0.0, 1.05, 1.98),
        0.16,
        0.14,
        8,
        uv_layer,
        UV_STEEL_WALL,
        UV_DARK_DECK,
    )

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()

    mat_struct = bpy.data.materials.get("M_Atlas_Superstructure")
    if not mat_struct:
        mat_struct = rapier_hull.create_pixel_material(
            "M_Atlas_Superstructure", rapier_bridge.STRUCT_TEX_PATH, (0.38, 0.40, 0.42, 1.0)
        )
    mesh.materials.append(mat_struct)

    support_obj = bpy.data.objects.new("SS_Support_x5_LAC_Rapier", mesh)
    bpy.context.collection.objects.link(support_obj)

    # Sub-slots hijos del Módulo de Soporte (4 baterías 5"/25cal / AAH + Director de Popa)
    sub_slots = [
        ("slot_Support_AAH_Fwd_Estribor", (-0.68, -0.96, 0.70), -90.0),
        ("slot_Support_AAH_Fwd_Babor",    (0.68,  -0.96, 0.70),  90.0),
        ("slot_Support_AAH_Aft_Estribor", (-0.68, -0.18, 0.70), -90.0),
        ("slot_Support_AAH_Aft_Babor",    (0.68,  -0.18, 0.70),  90.0),
        ("slot_Humero_Chimenea_2",        (0.00,  -0.78, 1.98),   0.0),
    ]
    for s_name, s_loc, s_rot in sub_slots:
        emp = bpy.data.objects.new(s_name, None)
        emp.empty_display_type = "PLAIN_AXES"
        emp.empty_display_size = 0.25
        emp.location = Vector(s_loc)
        emp.rotation_euler = (0.0, 0.0, math.radians(s_rot))
        bpy.context.collection.objects.link(emp)
        emp.parent = support_obj

    return support_obj


def render_support_validation(out_path: str):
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
    sun_obj.rotation_euler = (math.radians(48), math.radians(12), math.radians(-45))
    bpy.context.collection.objects.link(sun_obj)

    fill_data = bpy.data.lights.new(name="Sun_Fill", type="SUN")
    fill_data.energy = 2.0
    fill_obj = bpy.data.objects.new(name="Sun_Fill", object_data=fill_data)
    fill_obj.rotation_euler = (math.radians(60), math.radians(-20), math.radians(135))
    bpy.context.collection.objects.link(fill_obj)

    cam_data = bpy.data.cameras.new(name="Validation_Cam_Rapier_Support")
    cam_data.lens = 36
    cam_obj = bpy.data.objects.new(name="Validation_Cam_Rapier_Support", object_data=cam_data)
    cam_obj.location = Vector((-8.4, 6.2, 4.4))
    target = Vector((0.0, 1.0, 1.85))
    direction = target - cam_obj.location
    cam_obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    bpy.context.collection.objects.link(cam_obj)
    scene.camera = cam_obj

    scene.render.filepath = out_path
    bpy.ops.render.render(write_still=True)


def main():
    os.makedirs(BLENDER_DIR, exist_ok=True)
    rapier_hull.clear_scene()

    # 1. Módulo 1: Casco
    hull_obj = rapier_hull.build_rapier_hull()
    abq_bridge.export_object_hierarchy_glb(hull_obj, rapier_hull.EXPORT_GLB_PATH)

    # 2. Módulo 2: Puente Longeye
    bridge_obj = rapier_bridge.build_rapier_bridge()
    abq_bridge.export_object_hierarchy_glb(bridge_obj, rapier_bridge.BRIDGE_GLB_PATH)

    # 3. Módulo 3: Sala de Máquinas Rapier-Peak y Catapultas Centrales
    engine_obj = rapier_engine.build_rapier_engine()
    abq_bridge.export_object_hierarchy_glb(engine_obj, rapier_engine.ENGINE_GLB_PATH)

    # 4. Módulo 4: Plataforma de Mando Signal-Hub, Chimenea #2 y Torre de Popa
    support_obj = build_rapier_support()
    abq_bridge.export_object_hierarchy_glb(support_obj, SUPPORT_GLB_PATH)

    # 5. Ensamblar los 3 módulos de superestructura en sus slots sobre el Casco
    slot_puente = bpy.data.objects.get("slot_Puente")
    bridge_obj.location = slot_puente.location.copy() if slot_puente else Vector((0.0, -3.35, 0.96))
    bridge_obj.parent = hull_obj

    slot_engine = bpy.data.objects.get("slot_Sala_de_maquinas")
    engine_obj.location = slot_engine.location.copy() if slot_engine else Vector((0.0, -0.75, 0.95))
    engine_obj.parent = hull_obj

    slot_support = bpy.data.objects.get("slot_Soporte")
    support_obj.location = slot_support.location.copy() if slot_support else Vector((0.0, 2.15, 0.94))
    support_obj.parent = hull_obj

    # 6. Guardar escena maestra .blend
    bpy.ops.wm.save_as_mainfile(filepath=MASTER_BLEND_PATH)

    # 7. Renderizar vista de validación
    render_support_validation(SUPPORT_RENDER_PATH)
    print("SUCCESS_RAPIER_SUPPORT_EXPORT_AND_RENDER")


if __name__ == "__main__":
    main()
