"""
Generador en Blender del Módulo 5 (Final): Armamento Articulado de 3 Niveles
del Crucero LAC Rapier (USS Pensacola CA-24, 1942) y ensamblaje completo del buque.

Archivos generados en c:\\andreia\\Pixelfleet\\Pixelfleet-editor\\blender\\rapier\\:
  - weapon_model_AS_8in55_Blowhammer_Twin.glb    (Torreta Doble 8"/55cal #1 y #4 - 3 niveles)
  - weapon_model_AS_8in55_Blowhammer_Triple.glb  (Torreta Triple 8"/55cal #2 y #3 - 3 niveles)
  - weapon_model_AAH_5in25_WaveBreaker.glb       (Cañón AA/Secundario 5"/25cal - 3 niveles)
  - weapon_model_AAH_1_1in75_Stormfire_Quad.glb  (Montaje Cuádruple 1.1"/75cal Stormfire - 3 niveles)
  - rapier_master.blend                          (Crucero Rapier 100% ensamblado y artillado)
  - rapier_weapons_preview.png                   (Vista cercana de las baterías de proa y puente)
  - rapier_full_ship_preview.png                 (Vista general completa del crucero Rapier)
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
import build_albuquerque_weapons as abq_weapons
import build_rapier_hull as rapier_hull
import build_rapier_bridge as rapier_bridge
import build_rapier_engine as rapier_engine
import build_rapier_support as rapier_support

GLB_8IN_TWIN_PATH = os.path.join(BLENDER_DIR, "weapon_model_AS_8in55_Blowhammer_Twin.glb")
GLB_8IN_TRIPLE_PATH = os.path.join(BLENDER_DIR, "weapon_model_AS_8in55_Blowhammer_Triple.glb")
GLB_5IN25_PATH = os.path.join(BLENDER_DIR, "weapon_model_AAH_5in25_WaveBreaker.glb")
GLB_1_1IN_QUAD_PATH = os.path.join(BLENDER_DIR, "weapon_model_AAH_1_1in75_Stormfire_Quad.glb")

MASTER_BLEND_PATH = os.path.join(BLENDER_DIR, "rapier_master.blend")
WEAPONS_RENDER_PATH = os.path.join(BLENDER_DIR, "rapier_weapons_preview.png")
FULL_SHIP_RENDER_PATH = os.path.join(BLENDER_DIR, "rapier_full_ship_preview.png")

UV_WP_TOP = abq_weapons.UV_WP_TOP
UV_WP_SIDE = abq_weapons.UV_WP_SIDE
UV_WP_DARK = abq_weapons.UV_WP_DARK
UV_WP_BARREL = abq_weapons.UV_WP_BARREL
UV_WP_CANVAS = abq_weapons.UV_WP_CANVAS


def build_8in55_turret(is_triple: bool) -> bpy.types.Object:
    """
    Construye la Torreta Principal de 8"/55cal ("8' Blowhammer") del USS Pensacola en versión
    Doble (Torretas #1 y #4) o Triple Superfiring (Torretas #2 y #3), con jerarquía de 3 niveles:
      1. Root (Barbeta acorazada baja con Origin en 0,0,0)
      2. Turret_Cupola (Casamata facetada con glacis inclinado, orejas telemétricas traseras y techo)
      3. Barrel_01..02/03 (Cañones de 8"/55cal con fuelles de lona individuales y muzzles)
    """
    mat = abq_weapons.get_weapon_material()
    root_name = (
        "weapon_model_AS_8in55_Blowhammer_Triple"
        if is_triple
        else "weapon_model_AS_8in55_Blowhammer_Twin"
    )
    half_w = 0.44 if is_triple else 0.36
    barb_r = 0.42 if is_triple else 0.35

    # NIVEL 1: Barbeta circular acorazada (Origin en 0,0,0)
    bm_base = bmesh.new()
    uv_b = bm_base.loops.layers.uv.verify()
    abq_bridge.add_cylinder_part(
        bm_base, (0.0, 0.0, 0.00), (0.0, 0.0, 0.14), barb_r, barb_r * 0.96, 14, uv_b, UV_WP_DARK, UV_WP_DARK
    )
    base_obj = abq_weapons.create_mesh_obj(root_name, bm_base, mat)

    # NIVEL 2: Cúpula Acorazada de la Torreta (Hijo de Base, en Z = 0.14m)
    bm_cup = bmesh.new()
    uv_c = bm_cup.loops.layers.uv.verify()

    # Cuerpo principal facetado de la torreta de 8 pulgadas
    cup_profile = [
        (-(half_w * 0.68), -0.54),  # Frente estrecho biselado
        (-half_w,          -0.24),  # Hombro delantero estribor
        (-half_w,           0.46),  # Costado trasero estribor
        (-(half_w * 0.82),  0.58),  # Popa de la torreta estribor
        ((half_w * 0.82),   0.58),  # Popa de la torreta babor
        (half_w,            0.46),  # Costado trasero babor
        (half_w,           -0.24),  # Hombro delantero babor
        ((half_w * 0.68),  -0.54),  # Frente babor
    ]
    abq_bridge.add_prism_from_profile(
        bm_cup, cup_profile, 0.00, 0.32, uv_c, UV_WP_SIDE, UV_WP_TOP, cap_bottom=True
    )

    # Placa superior escalonada del techo y visores telemétricos laterales ("Rangefinder ears")
    roof_plate = [
        (-(half_w * 0.58), -0.36),
        (-(half_w * 0.78),  0.44),
        ((half_w * 0.78),   0.44),
        ((half_w * 0.58),  -0.36),
    ]
    abq_bridge.add_prism_from_profile(
        bm_cup, roof_plate, 0.32, 0.37, uv_c, UV_WP_SIDE, UV_WP_TOP
    )
    rf_ears = [
        (-(half_w + 0.09), 0.16),
        (-(half_w + 0.09), 0.38),
        ((half_w + 0.09),  0.38),
        ((half_w + 0.09),  0.16),
    ]
    abq_bridge.add_prism_from_profile(
        bm_cup, rf_ears, 0.18, 0.31, uv_c, UV_WP_DARK, UV_WP_TOP, cap_bottom=True
    )

    cupola_obj = abq_weapons.create_mesh_obj("Turret_Cupola", bm_cup, mat)
    cupola_obj.location = Vector((0.0, 0.0, 0.14))
    cupola_obj.parent = base_obj

    # NIVEL 3: Cañones de 8"/55cal (2 para Twin, 3 para Triple)
    x_offsets = (-0.21, 0.0, 0.21) if is_triple else (-0.14, 0.14)
    for idx, x_off in enumerate(x_offsets, start=1):
        bm_bar = bmesh.new()
        uv_br = bm_bar.loops.layers.uv.verify()

        # Fuelle guardapolvo de lona (Blast Bag) en la salida del escudo frontal
        bag_prof = [
            (-0.065, -0.14),
            (-0.065,  0.06),
            (0.065,   0.06),
            (0.065,  -0.14),
        ]
        abq_bridge.add_prism_from_profile(
            bm_bar, bag_prof, -0.055, 0.065, uv_br, UV_WP_CANVAS, UV_WP_CANVAS, cap_bottom=True
        )
        # Primer tramo grueso de la caña del cañón de 8"/55
        abq_bridge.add_cylinder_part(
            bm_bar, (0.0, -0.12, 0.0), (0.0, -0.58, 0.0), 0.050, 0.044, 8, uv_br, UV_WP_BARREL, UV_WP_DARK
        )
        # Segundo tramo ahusado hasta la boca de fuego (Largo total = 1.15m desde los muñones)
        abq_bridge.add_cylinder_part(
            bm_bar, (0.0, -0.58, 0.0), (0.0, -1.16, 0.0), 0.040, 0.032, 8, uv_br, UV_WP_BARREL, UV_WP_DARK
        )

        b_obj = abq_weapons.create_mesh_obj(f"Barrel_0{idx}", bm_bar, mat)
        b_obj.location = Vector((x_off, -0.46, 0.17))
        b_obj.rotation_euler = (math.radians(6.0), 0.0, 0.0)
        b_obj.parent = cupola_obj

        muz = bpy.data.objects.new(f"muzzle_0{idx}", None)
        muz.empty_display_type = "PLAIN_AXES"
        muz.empty_display_size = 0.12
        muz.location = Vector((0.0, -1.16, 0.0))
        bpy.context.collection.objects.link(muz)
        muz.parent = b_obj

    return base_obj


def build_5in25_wavebreaker() -> bpy.types.Object:
    """
    Construye el cañón antiaéreo pesado / secundario de cubierta abierta 5"/25cal Mk 10
    ("5' WaveBreaker") del USS Pensacola, con jerarquía de 3 niveles:
      1. weapon_model_AAH_5in25_WaveBreaker (Pedestal cónico fijo)
      2. Turret_Cupola (Cuna giratoria con cilindros recuperadores y asientos laterales)
      3. Barrel_01 (Cañón corto y grueso de 5"/25cal con recámara y muzzle_01)
    """
    mat = abq_weapons.get_weapon_material()

    # NIVEL 1: Pedestal base
    bm_base = bmesh.new()
    uv_b = bm_base.loops.layers.uv.verify()
    abq_bridge.add_cylinder_part(
        bm_base, (0.0, 0.0, 0.00), (0.0, 0.0, 0.05), 0.22, 0.22, 10, uv_b, UV_WP_SIDE, UV_WP_DARK
    )
    abq_bridge.add_cylinder_part(
        bm_base, (0.0, 0.0, 0.05), (0.0, 0.0, 0.18), 0.11, 0.09, 8, uv_b, UV_WP_DARK, UV_WP_DARK
    )
    base_obj = abq_weapons.create_mesh_obj("weapon_model_AAH_5in25_WaveBreaker", bm_base, mat)

    # NIVEL 2: Cuna giratoria y plataformas de apuntadores
    bm_cup = bmesh.new()
    uv_c = bm_cup.loops.layers.uv.verify()
    cradle_prof = [
        (-0.14, -0.10),
        (-0.14,  0.14),
        (0.14,   0.14),
        (0.14,  -0.10),
    ]
    abq_bridge.add_prism_from_profile(
        bm_cup, cradle_prof, 0.00, 0.12, uv_c, UV_WP_SIDE, UV_WP_TOP, cap_bottom=True
    )
    cupola_obj = abq_weapons.create_mesh_obj("Turret_Cupola", bm_cup, mat)
    cupola_obj.location = Vector((0.0, 0.0, 0.18))
    cupola_obj.parent = base_obj

    # NIVEL 3: Cañón de 5"/25cal + cilindro recuperador superior
    bm_bar = bmesh.new()
    uv_br = bm_bar.loops.layers.uv.verify()
    breech_prof = [
        (-0.045,  0.00),
        (-0.045,  0.16),
        (0.045,   0.16),
        (0.045,   0.00),
    ]
    abq_bridge.add_prism_from_profile(
        bm_bar, breech_prof, -0.04, 0.05, uv_br, UV_WP_DARK, UV_WP_TOP, cap_bottom=True
    )
    # Cilindro recuperador corto sobre el cañón
    abq_bridge.add_cylinder_part(
        bm_bar, (0.0, 0.02, 0.05), (0.0, -0.18, 0.05), 0.024, 0.022, 8, uv_br, UV_WP_SIDE, UV_WP_DARK
    )
    # Tubo de 5"/25cal apuntando hacia -Y
    abq_bridge.add_cylinder_part(
        bm_bar, (0.0, 0.0, 0.0), (0.0, -0.48, 0.0), 0.034, 0.026, 8, uv_br, UV_WP_BARREL, UV_WP_DARK
    )
    barrel_obj = abq_weapons.create_mesh_obj("Barrel_01", bm_bar, mat)
    barrel_obj.location = Vector((0.0, -0.04, 0.08))
    barrel_obj.rotation_euler = (math.radians(14.0), 0.0, 0.0)
    barrel_obj.parent = cupola_obj

    muz = bpy.data.objects.new("muzzle_01", None)
    muz.empty_display_type = "PLAIN_AXES"
    muz.empty_display_size = 0.09
    muz.location = Vector((0.0, -0.48, 0.0))
    bpy.context.collection.objects.link(muz)
    muz.parent = barrel_obj

    return base_obj


def build_1_1in75_stormfire_quad() -> bpy.types.Object:
    """
    Construye el montaje antiaéreo cuádruple de 1.1"/75cal ("75mm Stormfire / Chicago Piano")
    con jerarquía de 3 niveles:
      1. weapon_model_AAH_1_1in75_Stormfire_Quad (Base giratoria)
      2. Turret_Cupola (Afuste motorizado con escudo bajo)
      3. Barrel_01..04 (4 cañones paralelos refrigerados por agua con muzzles)
    """
    mat = abq_weapons.get_weapon_material()

    # NIVEL 1: Base
    bm_base = bmesh.new()
    uv_b = bm_base.loops.layers.uv.verify()
    abq_bridge.add_cylinder_part(
        bm_base, (0.0, 0.0, 0.00), (0.0, 0.0, 0.10), 0.18, 0.15, 10, uv_b, UV_WP_DARK, UV_WP_DARK
    )
    base_obj = abq_weapons.create_mesh_obj("weapon_model_AAH_1_1in75_Stormfire_Quad", bm_base, mat)

    # NIVEL 2: Cuna motorizada
    bm_cup = bmesh.new()
    uv_c = bm_cup.loops.layers.uv.verify()
    mount_prof = [
        (-0.16, -0.10),
        (-0.16,  0.14),
        (0.16,   0.14),
        (0.16,  -0.10),
    ]
    abq_bridge.add_prism_from_profile(
        bm_cup, mount_prof, 0.00, 0.12, uv_c, UV_WP_SIDE, UV_WP_TOP, cap_bottom=True
    )
    cupola_obj = abq_weapons.create_mesh_obj("Turret_Cupola", bm_cup, mat)
    cupola_obj.location = Vector((0.0, 0.0, 0.10))
    cupola_obj.parent = base_obj

    # NIVEL 3: 4 cañones paralelos de 1.1"/75cal
    for idx, x_off in enumerate((-0.09, -0.03, 0.03, 0.09), start=1):
        bm_bar = bmesh.new()
        uv_br = bm_bar.loops.layers.uv.verify()
        # Camisa de refrigeración por agua y tubo
        abq_bridge.add_cylinder_part(
            bm_bar, (0.0, 0.08, 0.0), (0.0, -0.14, 0.0), 0.022, 0.020, 8, uv_br, UV_WP_DARK, UV_WP_TOP
        )
        abq_bridge.add_cylinder_part(
            bm_bar, (0.0, -0.14, 0.0), (0.0, -0.38, 0.0), 0.014, 0.011, 8, uv_br, UV_WP_BARREL, UV_WP_DARK
        )
        b_obj = abq_weapons.create_mesh_obj(f"Barrel_0{idx}", bm_bar, mat)
        b_obj.location = Vector((x_off, -0.04, 0.10))
        b_obj.rotation_euler = (math.radians(20.0), 0.0, 0.0)
        b_obj.parent = cupola_obj

        muz = bpy.data.objects.new(f"muzzle_0{idx}", None)
        muz.empty_display_type = "PLAIN_AXES"
        muz.empty_display_size = 0.06
        muz.location = Vector((0.0, -0.38, 0.0))
        bpy.context.collection.objects.link(muz)
        muz.parent = b_obj

    return base_obj


def render_rapier_final_views(weapons_out: str, full_ship_out: str):
    os.makedirs(os.path.dirname(weapons_out), exist_ok=True)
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

    # 1. Vista cercana del armamento de proa (Torreta #1 Doble + Torreta #2 Triple Superfiring + Puente)
    cam_w_data = bpy.data.cameras.new(name="Cam_Rapier_Weapons")
    cam_w_data.lens = 38
    cam_w = bpy.data.objects.new(name="Cam_Rapier_Weapons", object_data=cam_w_data)
    cam_w.location = Vector((-6.2, -8.8, 3.4))
    dir_w = Vector((0.0, -5.2, 1.55)) - cam_w.location
    cam_w.rotation_euler = dir_w.to_track_quat("-Z", "Y").to_euler()
    bpy.context.collection.objects.link(cam_w)

    scene.camera = cam_w
    scene.render.filepath = weapons_out
    bpy.ops.render.render(write_still=True)

    # 2. Vista general completa del Crucero Rapier (USS Pensacola CA-24) 100% artillado
    cam_f_data = bpy.data.cameras.new(name="Cam_Rapier_Full_Ship")
    cam_f_data.lens = 35
    cam_f = bpy.data.objects.new(name="Cam_Rapier_Full_Ship", object_data=cam_f_data)
    cam_f.location = Vector((-13.2, -12.6, 5.8))
    dir_f = Vector((0.0, -0.2, 1.35)) - cam_f.location
    cam_f.rotation_euler = dir_f.to_track_quat("-Z", "Y").to_euler()
    bpy.context.collection.objects.link(cam_f)

    scene.camera = cam_f
    scene.render.filepath = full_ship_out
    bpy.ops.render.render(write_still=True)


def main():
    os.makedirs(BLENDER_DIR, exist_ok=True)
    rapier_hull.clear_scene()

    # 1. Construir y exportar Módulos 1 a 4 (Casco y Superestructuras)
    hull_obj = rapier_hull.build_rapier_hull()
    abq_bridge.export_object_hierarchy_glb(hull_obj, rapier_hull.EXPORT_GLB_PATH)

    bridge_obj = rapier_bridge.build_rapier_bridge()
    abq_bridge.export_object_hierarchy_glb(bridge_obj, rapier_bridge.BRIDGE_GLB_PATH)

    engine_obj = rapier_engine.build_rapier_engine()
    abq_bridge.export_object_hierarchy_glb(engine_obj, rapier_engine.ENGINE_GLB_PATH)

    support_obj = rapier_support.build_rapier_support()
    abq_bridge.export_object_hierarchy_glb(support_obj, rapier_support.SUPPORT_GLB_PATH)

    # 2. Construir y exportar Módulo 5 (Armamento de 3 niveles del Rapier)
    turret_8in_twin_1 = build_8in55_turret(is_triple=False)
    abq_bridge.export_object_hierarchy_glb(turret_8in_twin_1, GLB_8IN_TWIN_PATH)

    turret_8in_triple_2 = build_8in55_turret(is_triple=True)
    abq_bridge.export_object_hierarchy_glb(turret_8in_triple_2, GLB_8IN_TRIPLE_PATH)

    gun_5in25_master = build_5in25_wavebreaker()
    abq_bridge.export_object_hierarchy_glb(gun_5in25_master, GLB_5IN25_PATH)

    quad_1_1in_master = build_1_1in75_stormfire_quad()
    abq_bridge.export_object_hierarchy_glb(quad_1_1in_master, GLB_1_1IN_QUAD_PATH)

    # 3. Ensamblar Superestructuras sobre el Casco
    abq_weapons.place_on_slot(bridge_obj, "slot_Puente", hull_obj)
    abq_weapons.place_on_slot(engine_obj, "slot_Sala_de_maquinas", hull_obj)
    abq_weapons.place_on_slot(support_obj, "slot_Soporte", hull_obj)

    # 4. Ensamblar Batería Principal de 8"/55cal (2 Dobles + 2 Triples Superfiring = 10 cañones)
    turret_8in_triple_3 = abq_weapons.clone_hierarchy(turret_8in_triple_2, "Popa_3")
    turret_8in_twin_4 = abq_weapons.clone_hierarchy(turret_8in_twin_1, "Popa_4")

    abq_weapons.place_on_slot(turret_8in_twin_1, "slot_AS_Proa_1", hull_obj)
    abq_weapons.place_on_slot(turret_8in_triple_2, "slot_AS_Proa_2", hull_obj)
    abq_weapons.place_on_slot(turret_8in_triple_3, "slot_AS_Popa_3", hull_obj)
    abq_weapons.place_on_slot(turret_8in_twin_4, "slot_AS_Popa_4", hull_obj)

    # 5. Ensamblar Batería Secundaria/AA Pesada 5"/25cal WaveBreaker (10 montajes en Puente, Soporte y Popa)
    wavebreaker_slots = [
        ("slot_Bridge_AAH_Mid_Estribor", bridge_obj),
        ("slot_Bridge_AAH_Mid_Babor", bridge_obj),
        ("slot_Bridge_AAH_Popa_Estribor", bridge_obj),
        ("slot_Bridge_AAH_Popa_Babor", bridge_obj),
        ("slot_Support_AAH_Fwd_Estribor", support_obj),
        ("slot_Support_AAH_Fwd_Babor", support_obj),
        ("slot_Support_AAH_Aft_Estribor", support_obj),
        ("slot_Support_AAH_Aft_Babor", support_obj),
        ("slot_AL_Popa_Estribor", hull_obj),
        ("slot_AL_Popa_Babor", hull_obj),
    ]
    for idx, (s_name, parent_mod) in enumerate(wavebreaker_slots):
        inst = gun_5in25_master if idx == 0 else abq_weapons.clone_hierarchy(gun_5in25_master, f"0{idx+1}")
        abq_weapons.place_on_slot(inst, s_name, parent_mod)

    # 6. Ensamblar Batería Cuádruple 1.1"/75cal Stormfire (4 montajes en Proa del Puente y Aleta de Popa)
    stormfire_slots = [
        ("slot_Bridge_AAH_Proa_Estribor", bridge_obj),
        ("slot_Bridge_AAH_Proa_Babor", bridge_obj),
        ("slot_AAH_Popa_Estribor", hull_obj),
        ("slot_AAH_Popa_Babor", hull_obj),
    ]
    for idx, (s_name, parent_mod) in enumerate(stormfire_slots):
        inst = quad_1_1in_master if idx == 0 else abq_weapons.clone_hierarchy(quad_1_1in_master, f"0{idx+1}")
        abq_weapons.place_on_slot(inst, s_name, parent_mod)

    # 7. Guardar escena maestra completa (.blend)
    bpy.ops.wm.save_as_mainfile(filepath=MASTER_BLEND_PATH)

    # 8. Renderizar vistas finales (Detalle de Armas + Barco Completo)
    render_rapier_final_views(WEAPONS_RENDER_PATH, FULL_SHIP_RENDER_PATH)
    print("SUCCESS_RAPIER_ALL_WEAPONS_AND_FULL_SHIP_EXPORTED")


if __name__ == "__main__":
    main()
