"""
Generador en Blender del Módulo 5 (Final): Armamento Articulado de 3 Niveles y Objetos Navales
de la Fragata USS Albuquerque (PF-7) - Clase Tacoma, y ensamblaje completo del barco.

Archivos generados en c:\\andreia\\Pixelfleet\\Pixelfleet-editor\\blender\\albuquerque\\:
  - weapon_model_AL_3in50_Mk22.glb        (Cañón principal 3"/50 Mk 22 - Jerarquía 3 niveles)
  - weapon_model_AAH_40mm_Bofors_Twin.glb (Montaje doble 40mm Bofors - Jerarquía 3 niveles)
  - weapon_model_AAL_20mm_Oerlikon.glb    (Cañón ligero 20mm Oerlikon - Jerarquía 3 niveles)
  - object_ASW_Hedgehog_Mk10.glb          (Mortero antisubmarino Hedgehog Mk 10 de proa)
  - object_ASW_DepthChargeRacks_Stern.glb (Rieles dobles de cargas de profundidad de popa)
  - albuquerque_master.blend              (Barco 100% ensamblado con todos sus módulos)
  - albuquerque_weapons_preview.png       (Vista cercana del armamento)
  - albuquerque_full_ship_preview.png     (Vista general completa de la fragata USS Albuquerque)
"""

import math
import os
import sys
import bpy
import bmesh
from mathutils import Vector

PROJECT_ROOT = r"c:\andreia\Pixelfleet"
GODOT_ROOT = os.path.join(PROJECT_ROOT, "pixelfleet-towerDefense")
BLENDER_DIR = os.path.join(PROJECT_ROOT, "Pixelfleet-editor", "blender", "albuquerque")

SCRIPTS_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPTS_DIR not in sys.path:
    sys.path.append(SCRIPTS_DIR)

import build_albuquerque_hull as hull_builder
import build_albuquerque_bridge as bridge_builder
import build_albuquerque_engine as engine_builder
import build_albuquerque_support as support_builder

WEAPON_TEX_PATH = os.path.join(
    GODOT_ROOT, "Assets", "Material", "Weapons", "Weapon_texture_Measure1.png"
)

GLB_3IN50_PATH = os.path.join(BLENDER_DIR, "weapon_model_AL_3in50_Mk22.glb")
GLB_BOFORS_PATH = os.path.join(BLENDER_DIR, "weapon_model_AAH_40mm_Bofors_Twin.glb")
GLB_OERLIKON_PATH = os.path.join(BLENDER_DIR, "weapon_model_AAL_20mm_Oerlikon.glb")
GLB_HEDGEHOG_PATH = os.path.join(BLENDER_DIR, "object_ASW_Hedgehog_Mk10.glb")
GLB_DCRACKS_PATH = os.path.join(BLENDER_DIR, "object_ASW_DepthChargeRacks_Stern.glb")

MASTER_BLEND_PATH = os.path.join(BLENDER_DIR, "albuquerque_master.blend")
WEAPONS_RENDER_PATH = os.path.join(BLENDER_DIR, "albuquerque_weapons_preview.png")
FULL_SHIP_RENDER_PATH = os.path.join(BLENDER_DIR, "albuquerque_full_ship_preview.png")

# Regiones UV exactas en el interior seguro de cada placa de Weapon_texture_Measure1.png (0% cuadrícula azul)
UV_WP_TOP = ((0.04, 0.22), (0.958, 0.988))
UV_WP_SIDE = ((0.04, 0.28), (0.904, 0.925))
UV_WP_DARK = ((0.04, 0.28), (0.824, 0.852))
UV_WP_BARREL = ((0.415, 0.478), (0.825, 0.965))
UV_WP_SHIELD_SLOT = ((0.538, 0.620), (0.915, 0.982))
UV_WP_CANVAS = ((0.358, 0.462), (0.754, 0.776))


def remap_bm_uvs_safe(bm, uv_layer):
    """Asegura que cualquier cara que haya quedado cerca del borde de su caja UV se mantenga en el centro seguro."""
    bm.normal_update()
    for f in bm.faces:
        us = [lp[uv_layer].uv.x for lp in f.loops]
        vs = [lp[uv_layer].uv.y for lp in f.loops]
        u_avg = sum(us) / len(us)
        v_avg = sum(vs) / len(vs)
        for lp in f.loops:
            u, v = lp[uv_layer].uv.x, lp[uv_layer].uv.y
            lp[uv_layer].uv = (
                u_avg + (u - u_avg) * 0.55,
                v_avg + (v - v_avg) * 0.55,
            )


def get_weapon_material() -> bpy.types.Material:
    mat = bpy.data.materials.get("M_Atlas_Weapons")
    if not mat:
        mat = hull_builder.create_pixel_material(
            "M_Atlas_Weapons", WEAPON_TEX_PATH, (0.32, 0.34, 0.36, 1.0)
        )
    return mat


def create_mesh_obj(name: str, bm, mat: bpy.types.Material) -> bpy.types.Object:
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.append(mat)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    return obj


def build_3in50_mk22() -> bpy.types.Object:
    """
    Construye el Cañón de Doble Propósito 3"/50 Mk 22 con jerarquía de 3 niveles:
      1. weapon_model_AL_3in50_Mk22 (Base / Pedestal fijo al slot, Origin en 0,0,0)
      2. Turret_Cupola (Cuna giratoria y escudo frontal/lateral abierto por detrás)
      3. Barrel_01 (Tubo del cañón de 8 lados con muñones en su origen local y Empty muzzle_01)
    """
    mat = get_weapon_material()

    # NIVEL 1: Base / Pedestal y tina baja antiesquirlas (Origin en 0,0,0)
    bm_base = bmesh.new()
    uv_b = bm_base.loops.layers.uv.verify()
    # Plataforma circular base y pedestal cónico central
    bridge_builder.add_cylinder_part(
        bm_base, (0.0, 0.0, 0.00), (0.0, 0.0, 0.06), 0.36, 0.36, 12, uv_b, UV_WP_SIDE, UV_WP_DARK
    )
    bridge_builder.add_cylinder_part(
        bm_base, (0.0, 0.0, 0.06), (0.0, 0.0, 0.24), 0.14, 0.11, 10, uv_b, UV_WP_DARK, UV_WP_DARK
    )
    base_obj = create_mesh_obj("weapon_model_AL_3in50_Mk22", bm_base, mat)

    # NIVEL 2: Cúpula / Escudo Artillero y Cuna Giratoria (Hijo de Base, en Z = 0.24m)
    bm_cup = bmesh.new()
    uv_c = bm_cup.loops.layers.uv.verify()
    # Bloque central de mecanismos y asientos de apuntadores
    mech_profile = [
        (-0.16, -0.14),
        (-0.16,  0.16),
        (0.16,   0.16),
        (0.16,  -0.14),
    ]
    bridge_builder.add_prism_from_profile(
        bm_cup, mech_profile, 0.00, 0.16, uv_c, UV_WP_DARK, UV_WP_TOP, cap_bottom=True
    )
    # Escudo frontal inclinado con ranura de elevación y aletas laterales (gun shield)
    shield_front = [
        (-0.22, -0.22),
        (-0.26, -0.05),
        (-0.20, -0.05),
        (-0.17, -0.17),
        (0.17,  -0.17),
        (0.20,  -0.05),
        (0.26,  -0.05),
        (0.22,  -0.22),
    ]
    bridge_builder.add_prism_from_profile(
        bm_cup, shield_front, -0.04, 0.22, uv_c, UV_WP_SIDE, UV_WP_TOP, cap_bottom=True
    )
    cupola_obj = create_mesh_obj("Turret_Cupola", bm_cup, mat)
    cupola_obj.location = Vector((0.0, 0.0, 0.24))
    cupola_obj.parent = base_obj

    # NIVEL 3: Cañón (Barrel_01) con Origin en los muñones (0, -0.10, 0.10 relativo a Turret_Cupola)
    bm_bar = bmesh.new()
    uv_br = bm_bar.loops.layers.uv.verify()
    # Recámara trasera (breech block)
    breech_prof = [
        (-0.055,  0.00),
        (-0.055,  0.22),
        (0.055,   0.22),
        (0.055,   0.00),
    ]
    bridge_builder.add_prism_from_profile(
        bm_bar, breech_prof, -0.045, 0.055, uv_br, UV_WP_DARK, UV_WP_DARK, cap_bottom=True
    )
    # Manguito recuperador y tubo largo de 3"/50 apuntando hacia -Y (Proa)
    bridge_builder.add_cylinder_part(
        bm_bar, (0.0, 0.0, 0.0), (0.0, -0.22, 0.0), 0.048, 0.042, 8, uv_br, UV_WP_CANVAS, UV_WP_DARK
    )
    bridge_builder.add_cylinder_part(
        bm_bar, (0.0, -0.22, 0.0), (0.0, -0.78, 0.0), 0.032, 0.022, 8, uv_br, UV_WP_BARREL, UV_WP_DARK
    )
    barrel_obj = create_mesh_obj("Barrel_01", bm_bar, mat)
    barrel_obj.location = Vector((0.0, -0.08, 0.10))
    barrel_obj.rotation_euler = (math.radians(8.0), 0.0, 0.0)  # Ligera elevación naval
    barrel_obj.parent = cupola_obj

    muzzle = bpy.data.objects.new("muzzle_01", None)
    muzzle.empty_display_type = "PLAIN_AXES"
    muzzle.empty_display_size = 0.12
    muzzle.location = Vector((0.0, -0.78, 0.0))
    bpy.context.collection.objects.link(muzzle)
    muzzle.parent = barrel_obj

    return base_obj


def build_40mm_bofors_twin() -> bpy.types.Object:
    """
    Construye el montaje antiaéreo pesado Twin 40mm Bofors Mk 1 con jerarquía de 3 niveles:
      1. weapon_model_AAH_40mm_Bofors_Twin (Anillo base fijo)
      2. Turret_Cupola (Plataforma giratoria, escudo frontal y tolvas dobles de munición)
      3. Barrel_01 y Barrel_02 (Dos cañones paralelos con apagallamas cónicos y muzzles)
    """
    mat = get_weapon_material()

    # NIVEL 1: Base
    bm_base = bmesh.new()
    uv_b = bm_base.loops.layers.uv.verify()
    bridge_builder.add_cylinder_part(
        bm_base, (0.0, 0.0, 0.00), (0.0, 0.0, 0.10), 0.22, 0.19, 10, uv_b, UV_WP_DARK, UV_WP_DARK
    )
    base_obj = create_mesh_obj("weapon_model_AAH_40mm_Bofors_Twin", bm_base, mat)

    # NIVEL 2: Cuna giratoria + Escudo + Cargadores superiores
    bm_cup = bmesh.new()
    uv_c = bm_cup.loops.layers.uv.verify()
    carriage_prof = [
        (-0.18, -0.14),
        (-0.18,  0.18),
        (0.18,   0.18),
        (0.18,  -0.14),
    ]
    bridge_builder.add_prism_from_profile(
        bm_cup, carriage_prof, 0.00, 0.14, uv_c, UV_WP_SIDE, UV_WP_TOP, cap_bottom=True
    )
    # Escudo frontal antiaéreo
    shield_prof = [
        (-0.22, -0.16),
        (-0.22, -0.11),
        (0.22,  -0.11),
        (0.22,  -0.16),
    ]
    bridge_builder.add_prism_from_profile(
        bm_cup, shield_prof, 0.02, 0.24, uv_c, UV_WP_SIDE, UV_WP_TOP
    )
    cupola_obj = create_mesh_obj("Turret_Cupola", bm_cup, mat)
    cupola_obj.location = Vector((0.0, 0.0, 0.10))
    cupola_obj.parent = base_obj

    # NIVEL 3: Dos cañones gemelos (Barrel_01 y Barrel_02)
    for idx, x_off in enumerate((-0.065, 0.065), start=1):
        bm_bar = bmesh.new()
        uv_br = bm_bar.loops.layers.uv.verify()
        # Cajón de mecanismos y tolva vertical de clips de 40mm
        breech_box = [
            (-0.035, -0.04),
            (-0.035,  0.16),
            (0.035,   0.16),
            (0.035,  -0.04),
        ]
        bridge_builder.add_prism_from_profile(
            bm_bar, breech_box, -0.03, 0.09, uv_br, UV_WP_DARK, UV_WP_TOP, cap_bottom=True
        )
        # Tubo del cañón de 40mm + apagallamas (flash hider)
        bridge_builder.add_cylinder_part(
            bm_bar, (0.0, -0.04, 0.0), (0.0, -0.46, 0.0), 0.022, 0.015, 8, uv_br, UV_WP_BARREL, UV_WP_DARK
        )
        bridge_builder.add_cylinder_part(
            bm_bar, (0.0, -0.46, 0.0), (0.0, -0.52, 0.0), 0.015, 0.024, 8, uv_br, UV_WP_DARK, UV_WP_DARK
        )
        b_obj = create_mesh_obj(f"Barrel_0{idx}", bm_bar, mat)
        b_obj.location = Vector((x_off, -0.08, 0.12))
        b_obj.rotation_euler = (math.radians(18.0), 0.0, 0.0)
        b_obj.parent = cupola_obj

        muz = bpy.data.objects.new(f"muzzle_0{idx}", None)
        muz.empty_display_type = "PLAIN_AXES"
        muz.empty_display_size = 0.08
        muz.location = Vector((0.0, -0.52, 0.0))
        bpy.context.collection.objects.link(muz)
        muz.parent = b_obj

    return base_obj


def build_20mm_oerlikon() -> bpy.types.Object:
    """
    Construye el cañón antiaéreo ligero 20mm Oerlikon Mk 4 con jerarquía de 3 niveles:
      1. weapon_model_AAL_20mm_Oerlikon (Pedestal cónico fijo)
      2. Turret_Cupola (Horquilla giratoria y escudo protector)
      3. Barrel_01 (Cañón de 20mm con tambor cilíndrico de munición y muzzle_01)
    """
    mat = get_weapon_material()

    # NIVEL 1: Pedestal cónico
    bm_base = bmesh.new()
    uv_b = bm_base.loops.layers.uv.verify()
    bridge_builder.add_cylinder_part(
        bm_base, (0.0, 0.0, 0.00), (0.0, 0.0, 0.14), 0.060, 0.042, 8, uv_b, UV_WP_DARK, UV_WP_DARK
    )
    base_obj = create_mesh_obj("weapon_model_AAL_20mm_Oerlikon", bm_base, mat)

    # NIVEL 2: Escudo y horquilla giratoria
    bm_cup = bmesh.new()
    uv_c = bm_cup.loops.layers.uv.verify()
    shield_prof = [
        (-0.11, -0.06),
        (-0.11, -0.03),
        (0.11,  -0.03),
        (0.11,  -0.06),
    ]
    bridge_builder.add_prism_from_profile(
        bm_cup, shield_prof, -0.02, 0.14, uv_c, UV_WP_SIDE, UV_WP_TOP, cap_bottom=True
    )
    cupola_obj = create_mesh_obj("Turret_Cupola", bm_cup, mat)
    cupola_obj.location = Vector((0.0, 0.0, 0.14))
    cupola_obj.parent = base_obj

    # NIVEL 3: Tubo de 20mm + Tambor de 60 proyectiles + apoyahombros
    bm_bar = bmesh.new()
    uv_br = bm_bar.loops.layers.uv.verify()
    # Cajón y apoyahombros traseros
    rec_prof = [
        (-0.022, -0.02),
        (-0.022,  0.14),
        (0.022,   0.14),
        (0.022,  -0.02),
    ]
    bridge_builder.add_prism_from_profile(
        bm_bar, rec_prof, -0.02, 0.03, uv_br, UV_WP_DARK, UV_WP_DARK, cap_bottom=True
    )
    # Tambor de munición superior
    bridge_builder.add_cylinder_part(
        bm_bar, (0.0, 0.02, 0.03), (0.0, 0.02, 0.09), 0.042, 0.042, 8, uv_br, UV_WP_DARK, UV_WP_SIDE
    )
    # Tubo del cañón hacia -Y
    bridge_builder.add_cylinder_part(
        bm_bar, (0.0, -0.02, 0.01), (0.0, -0.32, 0.01), 0.014, 0.010, 8, uv_br, UV_WP_BARREL, UV_WP_DARK
    )
    barrel_obj = create_mesh_obj("Barrel_01", bm_bar, mat)
    barrel_obj.location = Vector((0.0, 0.0, 0.05))
    barrel_obj.rotation_euler = (math.radians(15.0), 0.0, 0.0)
    barrel_obj.parent = cupola_obj

    muz = bpy.data.objects.new("muzzle_01", None)
    muz.empty_display_type = "PLAIN_AXES"
    muz.empty_display_size = 0.06
    muz.location = Vector((0.0, -0.32, 0.01))
    bpy.context.collection.objects.link(muz)
    muz.parent = barrel_obj

    return base_obj


def build_hedgehog_mk10() -> bpy.types.Object:
    """
    Construye el mortero antisubmarino de proa Hedgehog Mk 10 (24 espigas en 4 filas de 6)
    con su tina/parapeto protector frente al puente.
    """
    mat = get_weapon_material()
    bm = bmesh.new()
    uv_l = bm.loops.layers.uv.verify()

    # Parapeto circular/ovalado bajo del emplazamiento Hedgehog
    bridge_builder.add_cylinder_part(
        bm, (0.0, 0.0, 0.00), (0.0, 0.0, 0.16), 0.24, 0.25, 10, uv_l, UV_WP_SIDE, UV_WP_TOP
    )
    # Cajón inclinado de lanzamiento (24 proyectiles en matriz 4x6)
    cradle_prof = [
        (-0.15, -0.10),
        (-0.15,  0.10),
        (0.15,   0.10),
        (0.15,  -0.10),
    ]
    bridge_builder.add_prism_from_profile(
        bm, cradle_prof, 0.14, 0.24, uv_l, UV_WP_DARK, UV_WP_DARK
    )
    for r_x in (-0.10, -0.035, 0.035, 0.10):
        for r_y in (-0.06, 0.0, 0.06):
            bridge_builder.add_cylinder_part(
                bm,
                (r_x, r_y, 0.24),
                (r_x, r_y - 0.04, 0.34),
                0.016,
                0.012,
                6,
                uv_l,
                UV_WP_BARREL,
                UV_WP_DARK,
            )

    return create_mesh_obj("object_ASW_Hedgehog_Mk10", bm, mat)


def build_stern_depth_charge_racks() -> bpy.types.Object:
    """
    Construye los dos rieles de lanzamiento de cargas de profundidad de popa (Depth Charge Tracks)
    que sobresalen ligeramente por el espejo de popa en el plano del USS Albuquerque.
    """
    mat = get_weapon_material()
    bm = bmesh.new()
    uv_l = bm.loops.layers.uv.verify()

    for sign in (-1.0, 1.0):
        cx = sign * 0.18
        # Estructura metálica del riel (de Y = -0.32 a +0.42m)
        rack_prof = [
            (cx - 0.06, -0.32),
            (cx - 0.06,  0.42),
            (cx + 0.06,  0.42),
            (cx + 0.06, -0.32),
        ]
        bridge_builder.add_prism_from_profile(
            bm, rack_prof, 0.00, 0.14, uv_l, UV_WP_SIDE, UV_WP_DARK, cap_bottom=True
        )
        # Cargas de profundidad cilíndricas alojadas dentro del riel
        for cy in (-0.22, -0.04, 0.14, 0.32):
            bridge_builder.add_cylinder_part(
                bm,
                (cx - 0.05, cy, 0.09),
                (cx + 0.05, cy, 0.09),
                0.045,
                0.045,
                8,
                uv_l,
                UV_WP_DARK,
                UV_WP_TOP,
            )

    return create_mesh_obj("object_ASW_DepthChargeRacks_Stern", bm, mat)


def clone_hierarchy(root_obj: bpy.types.Object, suffix: str) -> bpy.types.Object:
    """Clona recursivamente una jerarquía de objetos (como una torreta de 3 niveles) compartiendo mallas."""
    new_obj = bpy.data.objects.new(f"{root_obj.name}_{suffix}", root_obj.data)
    new_obj.empty_display_type = root_obj.empty_display_type
    new_obj.empty_display_size = root_obj.empty_display_size
    new_obj.location = root_obj.location.copy()
    new_obj.rotation_euler = root_obj.rotation_euler.copy()
    new_obj.scale = root_obj.scale.copy()
    bpy.context.collection.objects.link(new_obj)

    for ch in root_obj.children:
        ch_clone = clone_hierarchy(ch, suffix)
        ch_clone.parent = new_obj
    return new_obj


def place_on_slot(obj: bpy.types.Object, slot_name: str, fallback_parent: bpy.types.Object):
    """Coloca un objeto (o jerarquía) exactamente en la posición y rotación del Empty slot indicado."""
    slot_emp = bpy.data.objects.get(slot_name)
    if slot_emp:
        obj.parent = slot_emp.parent if slot_emp.parent else fallback_parent
        obj.location = slot_emp.location.copy()
        obj.rotation_euler = slot_emp.rotation_euler.copy()
    else:
        obj.parent = fallback_parent


def render_validation_cameras(weapons_out: str, full_ship_out: str):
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

    # 1. Cámara cercana de validación de armamento (Proa + Puente con Cañón 3"/50, Hedgehog y Oerlikons)
    cam_w_data = bpy.data.cameras.new(name="Cam_Weapons_Closeup")
    cam_w_data.lens = 40
    cam_w = bpy.data.objects.new(name="Cam_Weapons_Closeup", object_data=cam_w_data)
    cam_w.location = Vector((-4.6, -5.8, 2.55))
    dir_w = Vector((0.0, -2.95, 1.25)) - cam_w.location
    cam_w.rotation_euler = dir_w.to_track_quat("-Z", "Y").to_euler()
    bpy.context.collection.objects.link(cam_w)

    scene.camera = cam_w
    scene.render.filepath = weapons_out
    bpy.ops.render.render(write_still=True)

    # 2. Cámara general del barco completo (USS Albuquerque 100% ensamblado)
    cam_f_data = bpy.data.cameras.new(name="Cam_Full_Ship")
    cam_f_data.lens = 36
    cam_f = bpy.data.objects.new(name="Cam_Full_Ship", object_data=cam_f_data)
    cam_f.location = Vector((-9.4, -8.8, 4.4))
    dir_f = Vector((0.0, 0.15, 0.95)) - cam_f.location
    cam_f.rotation_euler = dir_f.to_track_quat("-Z", "Y").to_euler()
    bpy.context.collection.objects.link(cam_f)

    scene.camera = cam_f
    scene.render.filepath = full_ship_out
    bpy.ops.render.render(write_still=True)


def main():
    os.makedirs(BLENDER_DIR, exist_ok=True)
    hull_builder.clear_scene()

    # 1. Construir y exportar Módulos 1 a 4 (Casco y Superestructuras)
    hull_obj = hull_builder.build_albuquerque_hull()
    bridge_builder.export_object_hierarchy_glb(hull_obj, hull_builder.EXPORT_GLB_PATH)

    bridge_obj = bridge_builder.build_albuquerque_bridge()
    bridge_builder.export_object_hierarchy_glb(bridge_obj, bridge_builder.BRIDGE_GLB_PATH)

    engine_obj = engine_builder.build_albuquerque_engine()
    bridge_builder.export_object_hierarchy_glb(engine_obj, engine_builder.ENGINE_GLB_PATH)

    support_obj = support_builder.build_albuquerque_support()
    bridge_builder.export_object_hierarchy_glb(support_obj, support_builder.SUPPORT_GLB_PATH)

    # 2. Construir y exportar Módulo 5 (Armamento de 3 niveles y Objetos ASW)
    gun_3in_proa = build_3in50_mk22()
    bridge_builder.export_object_hierarchy_glb(gun_3in_proa, GLB_3IN50_PATH)

    bofors_twin = build_40mm_bofors_twin()
    bridge_builder.export_object_hierarchy_glb(bofors_twin, GLB_BOFORS_PATH)

    oerlikon_master = build_20mm_oerlikon()
    bridge_builder.export_object_hierarchy_glb(oerlikon_master, GLB_OERLIKON_PATH)

    hedgehog_obj = build_hedgehog_mk10()
    bridge_builder.export_object_hierarchy_glb(hedgehog_obj, GLB_HEDGEHOG_PATH)

    dc_racks_obj = build_stern_depth_charge_racks()
    bridge_builder.export_object_hierarchy_glb(dc_racks_obj, GLB_DCRACKS_PATH)

    # 3. Ensamblar Superestructuras sobre el Casco
    place_on_slot(bridge_obj, "slot_Puente", hull_obj)
    place_on_slot(engine_obj, "slot_Sala_de_maquinas", hull_obj)
    place_on_slot(support_obj, "slot_Soporte", hull_obj)

    # 4. Ensamblar Armamento y Objetos sobre todos los slots del barco
    # 4a. Cañones de 3"/50 en Proa (#1) y Popa (#3)
    gun_3in_popa = clone_hierarchy(gun_3in_proa, "Popa")
    place_on_slot(gun_3in_proa, "slot_Artilleria_Proa", hull_obj)
    place_on_slot(gun_3in_popa, "slot_Artilleria_Popa", hull_obj)

    # 4b. Montaje doble 40mm Bofors en el Bandstand central de popa
    place_on_slot(bofors_twin, "slot_AA_Central", hull_obj)

    # 4c. 6 Cañones antiaéreos ligeros 20mm Oerlikon en Puente, Sala de Máquinas y Soporte
    oerlikon_slots = [
        ("slot_AA_Estribor", bridge_obj, 0.20),
        ("slot_AA_Babor", bridge_obj, 0.20),
        ("slot_Engine_AA_Estribor", engine_obj, 0.20),
        ("slot_Engine_AA_Babor", engine_obj, 0.20),
        ("slot_Soporte_AAL_Estribor", support_obj, 0.00),
        ("slot_Soporte_AAL_Babor", support_obj, 0.00),
    ]
    for idx, (s_name, parent_mod, z_lift) in enumerate(oerlikon_slots):
        if idx == 0:
            oer_inst = oerlikon_master
        else:
            oer_inst = clone_hierarchy(oerlikon_master, f"0{idx+1}")
        place_on_slot(oer_inst, s_name, parent_mod)
        oer_inst.location.z += z_lift

    # 4d. Mortero antisubmarino Hedgehog en Proa y Rieles de Cargas de Profundidad en Popa
    place_on_slot(hedgehog_obj, "slot_Hedgehog_Proa", hull_obj)
    place_on_slot(dc_racks_obj, "slot_Cargas_Popa", hull_obj)

    # 5. Guardar escena maestra completa (.blend)
    bpy.ops.wm.save_as_mainfile(filepath=MASTER_BLEND_PATH)

    # 6. Renderizar vistas de validación (Detalle de Armas + Barco Completo)
    render_validation_cameras(WEAPONS_RENDER_PATH, FULL_SHIP_RENDER_PATH)
    print("SUCCESS_ALL_WEAPONS_AND_FULL_SHIP_EXPORTED")


if __name__ == "__main__":
    main()
