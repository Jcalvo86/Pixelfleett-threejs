"""
Generador en Blender del Módulo 4: Plataforma de Soporte de Popa (SS_Support_x4_LAC_Albuquerque)
de la Fragata USS Albuquerque (PF-7) - Clase Tacoma.

Archivos generados/actualizados en c:\\andreia\\Pixelfleet\\Pixelfleet-editor\\blender\\albuquerque\\:
  - albuquerque_master.blend (Escena maestra con Casco + Puente + Sala de Máquinas + Soporte de Popa)
  - hull_x24_LAC_Albuquerque.glb
  - SS_Bridge_x4_LAC_Albuquerque.glb
  - SS_Engine_x3_LAC_Albuquerque.glb
  - SS_Support_x4_LAC_Albuquerque.glb (Módulo 4 con Origin en 0,0,0 de su base)
  - albuquerque_support_preview.png (Render de validación del Módulo 4 montado en la popa)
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

SUPPORT_GLB_PATH = os.path.join(BLENDER_DIR, "SS_Support_x4_LAC_Albuquerque.glb")
MASTER_BLEND_PATH = os.path.join(BLENDER_DIR, "albuquerque_master.blend")
SUPPORT_RENDER_PATH = os.path.join(BLENDER_DIR, "albuquerque_support_preview.png")


def build_albuquerque_support() -> bpy.types.Object:
    """
    Construye el Módulo 4: Plataforma de Soporte de Popa (SS_Support_x4_LAC_Albuquerque)
    con Origin en (0,0,0) de su base sobre slot_Soporte (Y = +1.85m, Z = 0.50m).
    Incluye:
      1. Caseta baja central de popa con pañoles y toldilla de soporte.
      2. Bastidores laterales de recarga de cargas de profundidad (franjas oscuras a Babor y Estribor en el plano).
      3. Tres mástiles/postes verticales delgados de maniobra y antenas.
      4. Plataforma elevada ("Bandstand") con estructura reticulada en X para el montaje Bofors 40mm (AAH).
      5. Dos emplazamientos laterales escalonados (morteros K-gun / 20mm AAL).
      6. Caseta y plataforma artillera elevada de popa con escudo curvo para el Cañón #3 de 3"/50.
    """
    mesh = bpy.data.meshes.new("SS_Support_x4_LAC_Albuquerque")
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.verify()

    UV_STEEL_WALL = ((0.03, 0.26), (0.45, 0.88))
    UV_DARK_DECK = ((0.58, 0.74), (0.64, 0.96))
    UV_BLACK_METAL = ((0.703, 0.719), (0.520, 0.590))
    UV_LATTICE = ((0.78, 0.96), (0.37, 0.49))

    # 1. CASETA BAJA CENTRAL DE SOPORTE (Y_local = -1.05 a +0.48m, Z = 0.00 a 0.32m)
    fwd_house = [
        (-0.32, -1.05),
        (-0.32,  0.48),
        (0.32,   0.48),
        (0.32,  -1.05),
    ]
    bridge_builder.add_prism_from_profile(
        bm, fwd_house, 0.00, 0.32, uv_layer, UV_STEEL_WALL, UV_DARK_DECK, cap_bottom=True
    )

    # Segundo nivel escalonado sobre la caseta central (Y_local = -0.95 a -0.45m y +0.05 a +0.45m)
    for y_a, y_b, z_top in ((-0.98, -0.48, 0.48), (0.02, 0.46, 0.46)):
        sub_box = [
            (-0.24, y_a),
            (-0.24, y_b),
            (0.24,  y_b),
            (0.24,  y_a),
        ]
        bridge_builder.add_prism_from_profile(
            bm, sub_box, 0.32, z_top, uv_layer, UV_STEEL_WALL, UV_DARK_DECK
        )

    # Pórticos/bastidores horizontales de toldo sobre la caseta baja (visibles en el perfil lateral)
    for y_frame in (-0.45, 0.02):
        bridge_builder.add_cylinder_part(
            bm,
            (-0.34, y_frame, 0.44),
            (0.34,  y_frame, 0.44),
            0.018,
            0.018,
            6,
            uv_layer,
            UV_STEEL_WALL,
            UV_BLACK_METAL,
        )

    # 2. BASTIDORES LATERALES LARGOS DE CARGAS DE PROFUNDIDAD (Babor y Estribor, Y_local = -0.92 a -0.05m)
    # En la vista en planta aparecen como dos bloques oscuros estriados pegados a las bordas
    for sign in (-1.0, 1.0):
        rack_base = [
            (sign * 0.44, -0.92),
            (sign * 0.68, -0.92),
            (sign * 0.68, -0.05),
            (sign * 0.44, -0.05),
        ]
        bridge_builder.add_prism_from_profile(
            bm, rack_base, 0.00, 0.22, uv_layer, UV_BLACK_METAL, UV_DARK_DECK, cap_bottom=True
        )
        # 4 rieles/cilindros longitudinales por banda simulando las hileras de cargas
        for r_idx in range(3):
            rx_pos = sign * (0.48 + r_idx * 0.08)
            bridge_builder.add_cylinder_part(
                bm,
                (rx_pos, -0.88, 0.24),
                (rx_pos, -0.09, 0.24),
                0.032,
                0.032,
                8,
                uv_layer,
                UV_BLACK_METAL,
                UV_STEEL_WALL,
            )

    # 3. TRES POSTES/MÁSTILES VERTICALES DELGADOS DE POPA MEDIA (Y_local = -0.92, -0.22, +0.42m)
    # Claramente visibles como 3 líneas verticales altas en el perfil lateral de la clase Tacoma
    pole_positions = [
        (0.0, -0.92, 0.48, 1.24),
        (0.0, -0.22, 0.32, 1.18),
        (0.0,  0.42, 0.46, 1.16),
    ]
    for px, py, pz0, pz1 in pole_positions:
        bridge_builder.add_cylinder_part(
            bm,
            (px, py, pz0),
            (px, py, pz1),
            0.022,
            0.016,
            8,
            uv_layer,
            UV_STEEL_WALL,
            UV_BLACK_METAL,
        )

    # 4. PLATAFORMA ANTIAÉREA ELEVADA ("BANDSTAND" CON ESTRUCTURA EN X) EN Y_local = +0.95m (Y_world = +2.80m)
    bs_y = 0.95
    # Pedestal central y 4 puntales diagonales cruzados en X (tal como muestra el plano lateral)
    bridge_builder.add_cylinder_part(
        bm,
        (0.0, bs_y, 0.00),
        (0.0, bs_y, 0.56),
        0.16,
        0.14,
        8,
        uv_layer,
        UV_STEEL_WALL,
        UV_DARK_DECK,
    )
    strut_offsets = [(-0.28, -0.26), (-0.28, 0.26), (0.28, -0.26), (0.28, 0.26)]
    for sx0, sy0 in strut_offsets:
        # Puntal diagonal cruzado hacia el lado opuesto superior
        bridge_builder.add_cylinder_part(
            bm,
            (sx0, bs_y + sy0, 0.00),
            (-sx0 * 0.6, bs_y - sy0 * 0.85, 0.56),
            0.026,
            0.024,
            6,
            uv_layer,
            UV_STEEL_WALL,
            UV_BLACK_METAL,
        )
        # Columna vertical exterior de soporte
        bridge_builder.add_cylinder_part(
            bm,
            (sx0, bs_y + sy0, 0.00),
            (sx0, bs_y + sy0, 0.56),
            0.028,
            0.028,
            6,
            uv_layer,
            UV_STEEL_WALL,
            UV_BLACK_METAL,
        )

    # Tina circular/octogonal superior del Bandstand (para el Bofors 40mm AAH)
    bridge_builder.add_cylinder_part(
        bm,
        (0.0, bs_y, 0.54),
        (0.0, bs_y, 0.80),
        0.37,
        0.40,
        10,
        uv_layer,
        UV_STEEL_WALL,
        UV_DARK_DECK,
    )
    # Anillo/pedestal central oscuro del montaje Bofors 40mm dentro del Bandstand
    bridge_builder.add_cylinder_part(
        bm,
        (0.0, bs_y, 0.80),
        (0.0, bs_y, 0.85),
        0.16,
        0.14,
        10,
        uv_layer,
        UV_BLACK_METAL,
        UV_BLACK_METAL,
    )

    # 5. EMPLAZAMIENTOS LATERALES ESCALONADOS (AAL / Morteros K-gun en Babor y Estribor)
    # En la planta del plano se ven dos emplazamientos con flechas en Estribor (Y_local=+0.65) y Babor (Y_local=+1.35)
    side_mounts = [
        (-0.46, 0.62),  # Estribor
        (0.46,  1.32),  # Babor (escalonado hacia popa según el plano en planta)
    ]
    for mx, my in side_mounts:
        bridge_builder.add_cylinder_part(
            bm,
            (mx, my, 0.00),
            (mx, my, 0.22),
            0.18,
            0.19,
            10,
            uv_layer,
            UV_STEEL_WALL,
            UV_DARK_DECK,
        )
        bridge_builder.add_cylinder_part(
            bm,
            (mx, my, 0.22),
            (mx, my, 0.27),
            0.06,
            0.05,
            8,
            uv_layer,
            UV_BLACK_METAL,
            UV_BLACK_METAL,
        )

    # 6. CASETA Y PLATAFORMA ARTILLERA ELEVADA DE POPA (Cañón #3 en Y_local = +2.40m, Y_world = +4.25m)
    # Caseta de munición delantera bajo la plataforma de popa (Y_local = +1.55 a +2.05m)
    aft_ammo_house = [
        (-0.34, 1.52),
        (-0.34, 2.02),
        (0.34,  2.02),
        (0.34,  1.52),
    ]
    bridge_builder.add_prism_from_profile(
        bm, aft_ammo_house, 0.00, 0.34, uv_layer, UV_STEEL_WALL, UV_DARK_DECK, cap_bottom=True
    )
    # Domo/director menor sobre la caseta de munición de popa
    bridge_builder.add_cylinder_part(
        bm,
        (0.0, 1.82, 0.34),
        (0.0, 1.82, 0.54),
        0.16,
        0.14,
        8,
        uv_layer,
        UV_STEEL_WALL,
        UV_DARK_DECK,
    )

    # Plataforma redonda/ovalada de popa donde asienta el Cañón #3 (Y_local = +2.02 a +2.82m, Z = 0.00 a 0.34m)
    aft_gun_deck = [
        (-0.46, 2.02),
        (-0.52, 2.35),
        (-0.44, 2.72),
        (0.00,  2.84),
        (0.44,  2.72),
        (0.52,  2.35),
        (0.46,  2.02),
    ]
    bridge_builder.add_prism_from_profile(
        bm, aft_gun_deck, 0.00, 0.34, uv_layer, UV_STEEL_WALL, UV_DARK_DECK, cap_bottom=True
    )

    # Parapeto/escudo antiesquirlas curvo alrededor del emplazamiento del Cañón #3 (Z = 0.34 a 0.54m)
    shield_segments = [
        (-0.46, 2.06, -0.52, 2.38),
        (-0.52, 2.38, -0.42, 2.70),
        (0.42,  2.70,  0.52, 2.38),
        (0.52,  2.38,  0.46, 2.06),
    ]
    for x0, y0, x1, y1 in shield_segments:
        dx = x1 - x0
        dy = y1 - y0
        length = math.hypot(dx, dy)
        nx = -dy / length * 0.06
        ny = dx / length * 0.06
        wall_quad = [
            (x0, y0),
            (x1, y1),
            (x1 + nx, y1 + ny),
            (x0 + nx, y0 + ny),
        ]
        bridge_builder.add_prism_from_profile(
            bm, wall_quad, 0.34, 0.54, uv_layer, UV_STEEL_WALL, UV_DARK_DECK
        )

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()

    mat_struct = bpy.data.materials.get("M_Atlas_Superstructure")
    if not mat_struct:
        mat_struct = hull_builder.create_pixel_material(
            "M_Atlas_Superstructure", bridge_builder.STRUCT_TEX_PATH, (0.38, 0.40, 0.42, 1.0)
        )
    mesh.materials.append(mat_struct)

    support_obj = bpy.data.objects.new("SS_Support_x4_LAC_Albuquerque", mesh)
    bpy.context.collection.objects.link(support_obj)

    # Sub-slots hijos de la Plataforma de Soporte (relativos a su Origin en Y=+1.85m, Z=0.50m)
    sub_slots = [
        ("slot_Soporte_AAH_Central",  (0.00,  0.95, 0.82), 180.0),
        ("slot_Soporte_AAL_Estribor", (-0.46, 0.62, 0.22), -90.0),
        ("slot_Soporte_AAL_Babor",    (0.46,  1.32, 0.22),  90.0),
        ("slot_Soporte_Artilleria_Popa", (0.00, 2.40, 0.34), 180.0),
    ]
    for s_name, s_loc, s_rot in sub_slots:
        emp = bpy.data.objects.new(s_name, None)
        emp.empty_display_type = "PLAIN_AXES"
        emp.empty_display_size = 0.22
        emp.location = Vector(s_loc)
        emp.rotation_euler = (0.0, 0.0, math.radians(s_rot))
        bpy.context.collection.objects.link(emp)
        emp.parent = support_obj

    return support_obj


def render_support_validation(out_path: str):
    """Renderiza una vista 3/4 de popa-estribor mostrando todo el barco ensamblado con énfasis en el Soporte de Popa."""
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

    cam_data = bpy.data.cameras.new(name="Validation_Cam_Support")
    cam_data.lens = 36
    cam_obj = bpy.data.objects.new(name="Validation_Cam_Support", object_data=cam_data)
    # Vista 3/4 desde estribor-popa enfocando el Módulo 4 (Soporte de Popa) y su relación con Chimenea y Puente
    cam_obj.location = Vector((-6.4, 5.8, 3.4))
    target = Vector((0.0, 1.65, 1.10))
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

    # 1. Módulo 1: Casco
    hull_obj = hull_builder.build_albuquerque_hull()
    bridge_builder.export_object_hierarchy_glb(hull_obj, hull_builder.EXPORT_GLB_PATH)

    # 2. Módulo 2: Puente de Mando
    bridge_obj = bridge_builder.build_albuquerque_bridge()
    bridge_builder.export_object_hierarchy_glb(bridge_obj, bridge_builder.BRIDGE_GLB_PATH)

    # 3. Módulo 3: Sala de Máquinas y Chimenea
    engine_obj = engine_builder.build_albuquerque_engine()
    bridge_builder.export_object_hierarchy_glb(engine_obj, engine_builder.ENGINE_GLB_PATH)

    # 4. Módulo 4: Plataforma de Soporte de Popa
    support_obj = build_albuquerque_support()
    bridge_builder.export_object_hierarchy_glb(support_obj, SUPPORT_GLB_PATH)

    # 5. Ensamblar los 3 módulos de superestructura en sus slots sobre el Casco
    slot_puente = bpy.data.objects.get("slot_Puente")
    bridge_obj.location = slot_puente.location.copy() if slot_puente else Vector((0.0, -1.95, 0.90))
    bridge_obj.parent = hull_obj

    slot_engine = bpy.data.objects.get("slot_Sala_de_maquinas")
    engine_obj.location = slot_engine.location.copy() if slot_engine else Vector((0.0, -0.25, 0.89))
    engine_obj.parent = hull_obj

    slot_support = bpy.data.objects.get("slot_Soporte")
    support_obj.location = slot_support.location.copy() if slot_support else Vector((0.0, 1.85, 0.50))
    support_obj.parent = hull_obj

    # 6. Guardar escena maestra .blend
    bpy.ops.wm.save_as_mainfile(filepath=MASTER_BLEND_PATH)

    # 7. Renderizar vista de validación del Módulo 4
    render_support_validation(SUPPORT_RENDER_PATH)
    print("SUCCESS_SUPPORT_EXPORT_AND_RENDER")


if __name__ == "__main__":
    main()
