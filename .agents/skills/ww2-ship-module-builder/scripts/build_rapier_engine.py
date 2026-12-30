"""
Generador en Blender del Módulo 3: Sala de Máquinas "Turbina Rapier-Peak" y Catapultas Centrales
(SS_Engine_x4_LAC_Rapier) del Crucero LAC Rapier (USS Pensacola CA-24, 1942).

Archivos generados/actualizados en c:\\andreia\\Pixelfleet\\Pixelfleet-editor\\blender\\rapier\\:
  - rapier_master.blend (Escena maestra con Casco + Puente Longeye + Sala de Máquinas Rapier-Peak)
  - hull_x40_LAC_Rapier.glb
  - SS_Bridge_x5_LAC_Rapier.glb
  - SS_Engine_x4_LAC_Rapier.glb (Módulo 3 con Origin en 0,0,0 de su base)
  - rapier_engine_preview.png (Render de validación del Módulo 3 montado en el barco)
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

ENGINE_GLB_PATH = os.path.join(BLENDER_DIR, "SS_Engine_x4_LAC_Rapier.glb")
MASTER_BLEND_PATH = os.path.join(BLENDER_DIR, "rapier_master.blend")
ENGINE_RENDER_PATH = os.path.join(BLENDER_DIR, "rapier_engine_preview.png")


def add_recon_floatplane(bm, cx, cy, z_base, uv_layer, body_uv, canopy_uv, dark_uv):
    """
    Construye un hidroavión de reconocimiento estilizado low-poly (OS2U Kingfisher / SOC Seagull)
    posado sobre la catapulta en (cx, cy, z_base), apuntando hacia Proa (-Y).
    """
    # 1. Flotador central único (Pontoon float bajo el fuselaje)
    pontoon_prof = [
        (cx,        cy - 0.38),
        (cx - 0.05, cy - 0.20),
        (cx - 0.05, cy + 0.24),
        (cx,        cy + 0.36),
        (cx + 0.05, cy + 0.24),
        (cx + 0.05, cy - 0.20),
    ]
    abq_bridge.add_prism_from_profile(
        bm, pontoon_prof, z_base, z_base + 0.08, uv_layer, body_uv, dark_uv, cap_bottom=True
    )

    # Puntales entre el flotador y el fuselaje
    for dy in (-0.12, 0.10):
        abq_bridge.add_cylinder_part(
            bm,
            (cx, cy + dy, z_base + 0.08),
            (cx, cy + dy, z_base + 0.15),
            0.020,
            0.020,
            6,
            uv_layer,
            dark_uv,
            dark_uv,
        )

    # 2. Fuselaje del hidroavión
    fus_prof = [
        (cx,        cy - 0.36),  # Morro / motor radial
        (cx - 0.06, cy - 0.22),
        (cx - 0.05, cy + 0.18),
        (cx - 0.02, cy + 0.42),  # Cola
        (cx + 0.02, cy + 0.42),
        (cx + 0.05, cy + 0.18),
        (cx + 0.06, cy - 0.22),
    ]
    abq_bridge.add_prism_from_profile(
        bm, fus_prof, z_base + 0.14, z_base + 0.25, uv_layer, body_uv, body_uv, cap_bottom=True
    )

    # Cabina acristalada azul (Canopy)
    canopy_prof = [
        (cx - 0.04, cy - 0.10),
        (cx - 0.04, cy + 0.12),
        (cx + 0.04, cy + 0.12),
        (cx + 0.04, cy - 0.10),
    ]
    abq_bridge.add_prism_from_profile(
        bm, canopy_prof, z_base + 0.25, z_base + 0.30, uv_layer, canopy_uv, canopy_uv
    )

    # 3. Alas principales transversales (envergadura X = cx ± 0.46m)
    wing_prof = [
        (cx - 0.46, cy - 0.08),
        (cx - 0.46, cy + 0.06),
        (cx + 0.46, cy + 0.06),
        (cx + 0.46, cy - 0.08),
    ]
    abq_bridge.add_prism_from_profile(
        bm, wing_prof, z_base + 0.20, z_base + 0.23, uv_layer, body_uv, body_uv, cap_bottom=True
    )

    # Flotadores menores bajo las puntas de las alas
    for sign in (-1.0, 1.0):
        tip_float = [
            (cx + sign * 0.38, cy - 0.07),
            (cx + sign * 0.38, cy + 0.05),
            (cx + sign * 0.43, cy + 0.05),
            (cx + sign * 0.43, cy - 0.07),
        ]
        abq_bridge.add_prism_from_profile(
            bm, tip_float, z_base + 0.13, z_base + 0.20, uv_layer, dark_uv, dark_uv, cap_bottom=True
        )

    # 4. Estabilizador horizontal y timón vertical de cola
    tail_wing = [
        (cx - 0.16, cy + 0.34),
        (cx - 0.16, cy + 0.42),
        (cx + 0.16, cy + 0.42),
        (cx + 0.16, cy + 0.34),
    ]
    abq_bridge.add_prism_from_profile(
        bm, tail_wing, z_base + 0.21, z_base + 0.24, uv_layer, body_uv, body_uv, cap_bottom=True
    )
    tail_fin = [
        (cx - 0.015, cy + 0.30),
        (cx - 0.015, cy + 0.42),
        (cx + 0.015, cy + 0.42),
        (cx + 0.015, cy + 0.30),
    ]
    abq_bridge.add_prism_from_profile(
        bm, tail_fin, z_base + 0.25, z_base + 0.36, uv_layer, body_uv, dark_uv
    )


def build_rapier_engine() -> bpy.types.Object:
    """
    Construye el Módulo 3: Sala de Máquinas "Turbina Rapier-Peak" y Catapultas Centrales
    (SS_Engine_x4_LAC_Rapier) con Origin en (0,0,0) de su base (sobre slot_Sala_de_maquinas: Y=-0.75m, Z=0.95m).
    Incluye (según el plano del USS Pensacola CA-24, 1942 - zonas ENGINE y PLANE):
      1. Casamata de calderas #1 con tomas de ventilación y botes auxiliares.
      2. Gran Chimenea Delantera #1 inclinada con deflector frontal negro y reflector lateral.
      3. Plataforma central de aviación con 2 catapultas giratorias transversales (Babor y Estribor),
         2 hidroaviones de reconocimiento (Explorador de Vanguardia) y grúa reticulada central.
    """
    mesh = bpy.data.meshes.new("SS_Engine_x4_LAC_Rapier")
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.verify()

    UV_STEEL_WALL = ((0.03, 0.26), (0.45, 0.88))
    UV_DARK_DECK = ((0.58, 0.74), (0.64, 0.96))
    UV_BLACK_CAP = ((0.703, 0.719), (0.520, 0.590))
    UV_BLUE_WINDOWS = ((0.319, 0.379), (0.946, 0.978))
    UV_LATTICE = ((0.77, 0.94), (0.37, 0.49))
    UV_BOAT_TAN = ((0.78, 0.94), (0.66, 0.94))

    # 1. CASAMATA DELANTERA DE CALDERAS BAJO CHIMENEA #1 (Y_local = -1.35 a +0.10m, Z = 0.00 a 0.44m)
    fwd_casing = [
        (-0.68, -1.35),
        (-0.68,  0.10),
        (0.68,   0.10),
        (0.68,  -1.35),
    ]
    abq_bridge.add_prism_from_profile(
        bm, fwd_casing, 0.00, 0.44, uv_layer, UV_STEEL_WALL, UV_DARK_DECK, cap_bottom=True
    )

    # Zócalo elevado de la Chimenea #1 (Y_local = -1.15 a -0.15m, Z = 0.44 a 0.68m)
    uptake_base = [
        (-0.48, -1.15),
        (-0.48, -0.15),
        (0.48,  -0.15),
        (0.48,  -1.15),
    ]
    abq_bridge.add_prism_from_profile(
        bm, uptake_base, 0.44, 0.68, uv_layer, UV_STEEL_WALL, UV_DARK_DECK
    )

    # 2. GRAN CHIMENEA DELANTERA #1 (Raked Heavy Cruiser Funnel, Z = 0.66 a 2.24m)
    abq_engine.add_elliptical_funnel(
        bm,
        p0=(0.0, -0.68, 0.66),
        p1=(0.0, -0.52, 2.22),
        rx=0.32,
        ry=0.46,
        segments=14,
        uv_layer=uv_layer,
        body_uv=UV_STEEL_WALL,
        cap_uv=UV_BLACK_CAP,
        deck_uv=UV_DARK_DECK,
    )
    # Deflector cortavientos frontal negro elevado (característico de la Chimenea #1 del Pensacola)
    baffle_prof = [
        (-0.22, -0.95),
        (-0.22, -0.76),
        (0.22,  -0.76),
        (0.22,  -0.95),
    ]
    abq_bridge.add_prism_from_profile(
        bm, baffle_prof, 2.18, 2.36, uv_layer, UV_BLACK_CAP, UV_BLACK_CAP
    )

    # Tuberías de vapor y plataforma de reflectores adosada a la Chimenea #1
    abq_bridge.add_cylinder_part(
        bm,
        (0.0, -1.14, 0.68),
        (0.0, -0.98, 2.08),
        0.036,
        0.032,
        8,
        uv_layer,
        UV_STEEL_WALL,
        UV_BLACK_CAP,
    )

    # Botes salvavidas estibados a Babor y Estribor junto a la Chimenea #1
    for sign in (-1.0, 1.0):
        abq_engine.add_ship_boat(
            bm, sign * 0.82, -0.68, 0.24, uv_layer, UV_STEEL_WALL, UV_BOAT_TAN
        )

    # 3. CUBIERTA CENTRAL DE AVIACIÓN Y CATAPULTAS ("PLANE", Y_local = +0.10 a +1.45m)
    aviation_house = [
        (-0.56, 0.10),
        (-0.56, 1.45),
        (0.56,  1.45),
        (0.56,  0.10),
    ]
    abq_bridge.add_prism_from_profile(
        bm, aviation_house, 0.00, 0.34, uv_layer, UV_STEEL_WALL, UV_DARK_DECK, cap_bottom=True
    )

    # Torres cilíndricas giratorias de las 2 Catapultas a Babor y Estribor (X = ±0.64m, Y_local = +0.52m)
    for sign in (-1.0, 1.0):
        cx_cat = sign * 0.64
        cy_cat = 0.52
        abq_bridge.add_cylinder_part(
            bm,
            (cx_cat, cy_cat, 0.00),
            (cx_cat, cy_cat, 0.46),
            0.22,
            0.20,
            10,
            uv_layer,
            UV_STEEL_WALL,
            UV_DARK_DECK,
        )
        # Riel reticulado de lanzamiento de la catapulta (orientado a 35° hacia fuera/proa o longitudinal)
        cat_track = [
            (cx_cat - 0.09, cy_cat - 0.52),
            (cx_cat - 0.09, cy_cat + 0.52),
            (cx_cat + 0.09, cy_cat + 0.52),
            (cx_cat + 0.09, cy_cat - 0.52),
        ]
        abq_bridge.add_prism_from_profile(
            bm, cat_track, 0.46, 0.56, uv_layer, UV_LATTICE, UV_DARK_DECK, cap_bottom=True
        )
        # Hidroavión de reconocimiento sobre cada catapulta
        add_recon_floatplane(
            bm, cx_cat, cy_cat, 0.56, uv_layer, UV_STEEL_WALL, UV_BLUE_WINDOWS, UV_BLACK_CAP
        )

    # Par adicional de cunas/alas de hidroaviones de reserva en Y_local = +1.18m (según planta del plano)
    for sign in (-1.0, 1.0):
        spare_wing = [
            (sign * 0.25, 1.08),
            (sign * 0.25, 1.24),
            (sign * 1.05, 1.24),
            (sign * 1.05, 1.08),
        ]
        abq_bridge.add_prism_from_profile(
            bm, spare_wing, 0.36, 0.42, uv_layer, UV_STEEL_WALL, UV_DARK_DECK, cap_bottom=True
        )

    # 4. GRÚA RETICULADA CENTRAL DE HIDROAVIONES (Aircraft Crane entre las chimeneas)
    # Columna base de la grúa en Y_local = +0.85m
    abq_bridge.add_cylinder_part(
        bm,
        (0.0, 0.85, 0.34),
        (0.0, 0.85, 0.92),
        0.09,
        0.07,
        8,
        uv_layer,
        UV_STEEL_WALL,
        UV_BLACK_CAP,
    )
    # Pluma diagonal reticulada de la grúa apuntando hacia arriba y proa (como en el perfil del Pensacola)
    abq_bridge.add_cylinder_part(
        bm,
        (0.0, 0.85, 0.86),
        (0.0, -0.10, 1.88),
        0.055,
        0.038,
        8,
        uv_layer,
        UV_LATTICE,
        UV_BLACK_CAP,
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

    engine_obj = bpy.data.objects.new("SS_Engine_x4_LAC_Rapier", mesh)
    bpy.context.collection.objects.link(engine_obj)

    sub_slots = [
        ("slot_Catapulta_Estribor", (-0.64,  0.52, 0.56),   0.0),
        ("slot_Catapulta_Babor",    (0.64,   0.52, 0.56),   0.0),
        ("slot_Humero_Chimenea_1",  (0.00,  -0.52, 2.22),   0.0),
    ]
    for s_name, s_loc, s_rot in sub_slots:
        emp = bpy.data.objects.new(s_name, None)
        emp.empty_display_type = "PLAIN_AXES"
        emp.empty_display_size = 0.25
        emp.location = Vector(s_loc)
        emp.rotation_euler = (0.0, 0.0, math.radians(s_rot))
        bpy.context.collection.objects.link(emp)
        emp.parent = engine_obj

    return engine_obj


def render_engine_validation(out_path: str):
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

    cam_data = bpy.data.cameras.new(name="Validation_Cam_Rapier_Engine")
    cam_data.lens = 36
    cam_obj = bpy.data.objects.new(name="Validation_Cam_Rapier_Engine", object_data=cam_data)
    cam_obj.location = Vector((-7.6, -4.2, 4.4))
    target = Vector((0.0, -1.5, 2.15))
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
    engine_obj = build_rapier_engine()
    abq_bridge.export_object_hierarchy_glb(engine_obj, ENGINE_GLB_PATH)

    # 4. Ensamblar sobre el Casco
    slot_puente = bpy.data.objects.get("slot_Puente")
    bridge_obj.location = slot_puente.location.copy() if slot_puente else Vector((0.0, -3.35, 0.96))
    bridge_obj.parent = hull_obj

    slot_engine = bpy.data.objects.get("slot_Sala_de_maquinas")
    engine_obj.location = slot_engine.location.copy() if slot_engine else Vector((0.0, -0.75, 0.95))
    engine_obj.parent = hull_obj

    # 5. Guardar escena maestra .blend
    bpy.ops.wm.save_as_mainfile(filepath=MASTER_BLEND_PATH)

    # 6. Renderizar vista de validación
    render_engine_validation(ENGINE_RENDER_PATH)
    print("SUCCESS_RAPIER_ENGINE_EXPORT_AND_RENDER")


if __name__ == "__main__":
    main()
