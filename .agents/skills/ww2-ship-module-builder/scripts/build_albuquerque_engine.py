"""
Generador en Blender del Módulo 3: Sala de Máquinas y Chimenea (SS_Engine_x3_LAC_Albuquerque)
de la Fragata USS Albuquerque (PF-7) - Clase Tacoma.

Archivos generados/actualizados en c:\\andreia\\Pixelfleet\\Pixelfleet-editor\\blender\\albuquerque\\:
  - albuquerque_master.blend (Escena maestra con Casco + Puente + Sala de Máquinas)
  - hull_x24_LAC_Albuquerque.glb
  - SS_Bridge_x4_LAC_Albuquerque.glb
  - SS_Engine_x3_LAC_Albuquerque.glb (Módulo 3 con Origin en 0,0,0 de su base)
  - albuquerque_engine_preview.png (Render de validación del Módulo 3 montado en el barco)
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

ENGINE_GLB_PATH = os.path.join(BLENDER_DIR, "SS_Engine_x3_LAC_Albuquerque.glb")
MASTER_BLEND_PATH = os.path.join(BLENDER_DIR, "albuquerque_master.blend")
ENGINE_RENDER_PATH = os.path.join(BLENDER_DIR, "albuquerque_engine_preview.png")


def add_elliptical_funnel(bm, p0, p1, rx, ry, segments, uv_layer, body_uv, cap_uv, deck_uv):
    """
    Construye una chimenea elíptica inclinada (raked funnel) desde p0 hasta p1,
    con cuerpo metálico inferior, capuchón negro superior (black soot cap) y boca hueca/rejilla.
    """
    v0 = Vector(p0)
    v1 = Vector(p1)
    # 78% cuerpo gris acero, 22% capuchón negro superior
    v_split = v0.lerp(v1, 0.78)
    v_inner = v0.lerp(v1, 0.90)

    levels = [
        (v0, 1.00),
        (v_split, 0.96),
        (v1, 0.93),
    ]
    rings = []
    for center, scale in levels:
        ring = []
        for i in range(segments):
            ang = (2.0 * math.pi * i) / segments
            x = center.x + math.cos(ang) * rx * scale
            y = center.y + math.sin(ang) * ry * scale
            ring.append(bm.verts.new((x, y, center.z)))
        rings.append(ring)

    # Anillo interno del borde superior para dar grosor a la boca de la chimenea
    inner_top_ring = []
    inner_bot_ring = []
    for i in range(segments):
        ang = (2.0 * math.pi * i) / segments
        x = v1.x + math.cos(ang) * rx * 0.76
        y = v1.y + math.sin(ang) * ry * 0.76
        inner_top_ring.append(bm.verts.new((x, y, v1.z)))
        inner_bot_ring.append(bm.verts.new((x, y, v_inner.z)))

    # Caras del cuerpo inferior (gris acero)
    u0, u1 = body_uv[0]
    v0_uv, v1_uv = body_uv[1]
    for i in range(segments):
        inext = (i + 1) % segments
        f_body = bm.faces.new((rings[0][i], rings[0][inext], rings[1][inext], rings[1][i]))
        ua = u0 + (i / segments) * (u1 - u0)
        ub = u0 + ((i + 1) / segments) * (u1 - u0)
        loops = f_body.loops
        loops[0][uv_layer].uv = (ua, v0_uv)
        loops[1][uv_layer].uv = (ub, v0_uv)
        loops[2][uv_layer].uv = (ub, v1_uv)
        loops[3][uv_layer].uv = (ua, v1_uv)

    # Caras del capuchón negro superior (black soot cap) + labio y hueco interno
    cu0, cu1 = cap_uv[0]
    cv0, cv1 = cap_uv[1]
    for i in range(segments):
        inext = (i + 1) % segments
        f_cap = bm.faces.new((rings[1][i], rings[1][inext], rings[2][inext], rings[2][i]))
        f_lip = bm.faces.new((rings[2][i], rings[2][inext], inner_top_ring[inext], inner_top_ring[i]))
        f_in = bm.faces.new((inner_top_ring[i], inner_top_ring[inext], inner_bot_ring[inext], inner_bot_ring[i]))
        for f in (f_cap, f_lip, f_in):
            for lp in f.loops:
                lp[uv_layer].uv = ((cu0 + cu1) * 0.5, (cv0 + cv1) * 0.5)

    f_grate = bm.faces.new(inner_bot_ring)
    bridge_builder.uv_box_map(bm, [f_grate], uv_layer, cap_uv[0], cap_uv[1])
    f_base = bm.faces.new(list(reversed(rings[0])))
    bridge_builder.uv_box_map(bm, [f_base], uv_layer, deck_uv[0], deck_uv[1])


def add_ship_boat(bm, cx, cy, z0, uv_layer, hull_uv, cover_uv):
    """Construye un bote salvavidas (whaleboat) estilizado en pescantes laterales."""
    boat_profile = [
        (cx,          cy - 0.36),  # Proa del bote
        (cx - 0.11,   cy - 0.18),
        (cx - 0.12,   cy + 0.18),
        (cx,          cy + 0.36),  # Popa del bote
        (cx + 0.12,   cy + 0.18),
        (cx + 0.11,   cy - 0.18),
    ]
    bridge_builder.add_prism_from_profile(
        bm, boat_profile, z0, z0 + 0.14, uv_layer, hull_uv, cover_uv, cap_bottom=True
    )


def build_albuquerque_engine() -> bpy.types.Object:
    """
    Construye el Módulo 3: Sala de Máquinas y Chimenea (SS_Engine_x3_LAC_Albuquerque)
    con Origin en (0,0,0) de su base (sobre slot_Sala_de_maquinas: Y=-0.25m, Z=0.89m).
    Abarca desde Y_local = -0.82m (tras el Puente) hasta Y_local = +0.86m (borde del castillo de proa).
    """
    mesh = bpy.data.meshes.new("SS_Engine_x3_LAC_Albuquerque")
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.verify()

    UV_STEEL_WALL = ((0.03, 0.26), (0.45, 0.88))
    UV_DARK_DECK = ((0.58, 0.74), (0.64, 0.96))
    UV_BLACK_CAP = ((0.703, 0.719), (0.520, 0.590))
    UV_BOAT_TAN = ((0.78, 0.94), (0.66, 0.94))

    # 1. ZÓCALO DE CALDERAS BAJO LA CHIMENEA (Y = -0.82 a -0.16m, Z = 0.00 a 0.36m)
    uptake_profile = [
        (-0.42, -0.82),
        (-0.48, -0.68),
        (-0.48, -0.16),
        (0.48,  -0.16),
        (0.48,  -0.68),
        (0.42,  -0.82),
    ]
    bridge_builder.add_prism_from_profile(
        bm, uptake_profile, 0.00, 0.36, uv_layer, UV_STEEL_WALL, UV_DARK_DECK, cap_bottom=True
    )

    # 2. TOMAS DE VENTILACIÓN LATERALES JUNTO A LA CHIMENEA (Babor y Estribor)
    for sign in (-1.0, 1.0):
        vent_box = [
            (sign * 0.36, -0.64),
            (sign * 0.54, -0.64),
            (sign * 0.54, -0.34),
            (sign * 0.36, -0.34),
        ]
        bridge_builder.add_prism_from_profile(
            bm, vent_box, 0.36, 0.54, uv_layer, UV_STEEL_WALL, UV_DARK_DECK
        )

    # 3. CHIMENEA ELÍPTICA INCLINADA (Raked Funnel clase Tacoma)
    add_elliptical_funnel(
        bm,
        p0=(0.0, -0.50, 0.34),
        p1=(0.0, -0.38, 1.48),
        rx=0.23,
        ry=0.34,
        segments=12,
        uv_layer=uv_layer,
        body_uv=UV_STEEL_WALL,
        cap_uv=UV_BLACK_CAP,
        deck_uv=UV_DARK_DECK,
    )

    # Tubería de vapor adosada al frente y dorso de la chimenea
    bridge_builder.add_cylinder_part(
        bm,
        (0.0, -0.85, 0.36),
        (0.0, -0.71, 1.38),
        0.030,
        0.028,
        8,
        uv_layer,
        UV_STEEL_WALL,
        UV_BLACK_CAP,
    )

    # 4. CASETA PRINCIPAL DE SALA DE MÁQUINAS / CUBIERTA DE BOTES (Y = -0.16 a +0.86m, Z = 0.00 a 0.50m)
    engine_house_profile = [
        (-0.56, -0.16),
        (-0.56,  0.86),
        (0.56,   0.86),
        (0.56,  -0.16),
    ]
    bridge_builder.add_prism_from_profile(
        bm, engine_house_profile, 0.00, 0.50, uv_layer, UV_STEEL_WALL, UV_DARK_DECK, cap_bottom=True
    )

    # 5. DOS TINAS ANTIAÉREAS ELEVADAS (2x 20mm Oerlikon) SOBRE LA SALA DE MÁQUINAS
    # En el plano superior se ven claramente las dos flechas apuntando a proa detrás de la chimenea
    for sign in (-1.0, 1.0):
        bridge_builder.add_cylinder_part(
            bm,
            (sign * 0.36, 0.14, 0.50),
            (sign * 0.36, 0.14, 0.70),
            0.20,
            0.21,
            10,
            uv_layer,
            UV_STEEL_WALL,
            UV_DARK_DECK,
        )
        # Pedestal central Oerlikon 20mm
        bridge_builder.add_cylinder_part(
            bm,
            (sign * 0.36, 0.14, 0.70),
            (sign * 0.36, 0.14, 0.75),
            0.065,
            0.055,
            8,
            uv_layer,
            UV_BLACK_CAP,
            UV_BLACK_CAP,
        )

    # 6. LUMBRERAS CENTRALES (Skylights) Y BALSAS CARLEY EN EL TECHO CENTRAL (Y = +0.34 a +0.62m)
    skylight_profile = [
        (-0.22, 0.32),
        (-0.22, 0.62),
        (0.22,  0.62),
        (0.22,  0.32),
    ]
    bridge_builder.add_prism_from_profile(
        bm, skylight_profile, 0.50, 0.64, uv_layer, UV_STEEL_WALL, UV_DARK_DECK
    )

    # 7. TORRETA / POSTE DE VENTILACIÓN Y GRÚA DE POPA DE SALA DE MÁQUINAS (Y = +0.66 a +0.84m, Z = 0.50 a 1.18m)
    # Visible en el perfil lateral justo en el escalón donde termina el castillo de proa
    aft_vent_tower = [
        (-0.26, 0.64),
        (-0.26, 0.84),
        (0.26,  0.84),
        (0.26,  0.64),
    ]
    bridge_builder.add_prism_from_profile(
        bm, aft_vent_tower, 0.50, 1.06, uv_layer, UV_STEEL_WALL, UV_DARK_DECK
    )
    # Sombrerete negro / rejilla superior y mástil corto de señales en la torre trasera
    bridge_builder.add_prism_from_profile(
        bm, aft_vent_tower, 1.06, 1.16, uv_layer, UV_BLACK_CAP, UV_BLACK_CAP
    )
    bridge_builder.add_cylinder_part(
        bm,
        (0.0, 0.74, 1.16),
        (0.0, 0.74, 1.44),
        0.025,
        0.018,
        8,
        uv_layer,
        UV_STEEL_WALL,
        UV_BLACK_CAP,
    )

    # 8. BOTES SALVAVIDAS (Whaleboats) Y PESCANTES EN BABOR Y ESTRIBOR (X = ±0.66m, Y = -0.32m)
    for sign in (-1.0, 1.0):
        add_ship_boat(bm, sign * 0.66, -0.28, 0.32, uv_layer, UV_STEEL_WALL, UV_BOAT_TAN)
        # Pescantes (Davits) delantero y trasero de cada bote
        for dy in (-0.56, 0.00):
            bridge_builder.add_cylinder_part(
                bm,
                (sign * 0.54, dy, 0.05),
                (sign * 0.66, dy, 0.52),
                0.025,
                0.020,
                6,
                uv_layer,
                UV_STEEL_WALL,
                UV_BLACK_CAP,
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

    engine_obj = bpy.data.objects.new("SS_Engine_x3_LAC_Albuquerque", mesh)
    bpy.context.collection.objects.link(engine_obj)

    # Sub-slots hijos de la Sala de Máquinas (2x 20mm Oerlikon AA)
    sub_slots = [
        ("slot_Engine_AA_Estribor", (-0.36, 0.14, 0.50), -90.0),
        ("slot_Engine_AA_Babor",    (0.36,  0.14, 0.50),  90.0),
        ("slot_Humero_Chimenea",    (0.00, -0.38, 1.48),   0.0),
    ]
    for s_name, s_loc, s_rot in sub_slots:
        emp = bpy.data.objects.new(s_name, None)
        emp.empty_display_type = "PLAIN_AXES"
        emp.empty_display_size = 0.20
        emp.location = Vector(s_loc)
        emp.rotation_euler = (0.0, 0.0, math.radians(s_rot))
        bpy.context.collection.objects.link(emp)
        emp.parent = engine_obj

    return engine_obj


def render_engine_validation(out_path: str):
    """Renderiza una vista 3/4 central mostrando Puente + Sala de Máquinas/Chimenea sobre el casco."""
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

    cam_data = bpy.data.cameras.new(name="Validation_Cam_Engine")
    cam_data.lens = 36
    cam_obj = bpy.data.objects.new(name="Validation_Cam_Engine", object_data=cam_data)
    # Vista 3/4 desde estribor-popa media enfocando la Chimenea, Sala de Máquinas y su unión con el Puente
    cam_obj.location = Vector((-6.2, -3.4, 3.5))
    target = Vector((0.0, -0.75, 1.65))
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

    # 1. Módulo 1: Casco actualizado con el escalón del castillo de proa exacto tras Sala de Máquinas
    hull_obj = hull_builder.build_albuquerque_hull()
    bridge_builder.export_object_hierarchy_glb(hull_obj, hull_builder.EXPORT_GLB_PATH)

    # 2. Módulo 2: Puente de Mando
    bridge_obj = bridge_builder.build_albuquerque_bridge()
    bridge_builder.export_object_hierarchy_glb(bridge_obj, bridge_builder.BRIDGE_GLB_PATH)

    # 3. Módulo 3: Sala de Máquinas y Chimenea
    engine_obj = build_albuquerque_engine()
    bridge_builder.export_object_hierarchy_glb(engine_obj, ENGINE_GLB_PATH)

    # 4. Ensamblar ambos módulos en sus slots correspondientes del Casco
    slot_puente = bpy.data.objects.get("slot_Puente")
    bridge_obj.location = slot_puente.location.copy() if slot_puente else Vector((0.0, -1.95, 0.90))
    bridge_obj.parent = hull_obj

    slot_engine = bpy.data.objects.get("slot_Sala_de_maquinas")
    engine_obj.location = slot_engine.location.copy() if slot_engine else Vector((0.0, -0.25, 0.89))
    engine_obj.parent = hull_obj

    # 5. Guardar escena maestra .blend actualizada
    bpy.ops.wm.save_as_mainfile(filepath=MASTER_BLEND_PATH)

    # 6. Renderizar vista de validación del Módulo 3
    render_engine_validation(ENGINE_RENDER_PATH)
    print("SUCCESS_ENGINE_EXPORT_AND_RENDER")


if __name__ == "__main__":
    main()
