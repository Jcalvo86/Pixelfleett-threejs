"""
Generador en Blender del Módulo 1 (Casco / Hull) del Crucero Pesado/Liviano LAC Rapier (USS Pensacola CA-24).
Nombre en Pixelfleet TD: hull_x40_LAC_Rapier.glb (Categoría E - Crucero LAC, 5 Hexágonos, 20.0m).

Archivos generados en c:\\andreia\\Pixelfleet\\Pixelfleet-editor\\blender\\rapier\\:
  - rapier_master.blend
  - hull_x40_LAC_Rapier.glb
  - rapier_hull_preview.png
"""

import math
import os
import bpy
import bmesh
from mathutils import Vector

PROJECT_ROOT = r"c:\andreia\Pixelfleet"
GODOT_ROOT = os.path.join(PROJECT_ROOT, "pixelfleet-towerDefense")
BLENDER_DIR = os.path.join(PROJECT_ROOT, "Pixelfleet-editor", "blender", "rapier")

HULL_TEX_PATH = os.path.join(
    GODOT_ROOT, "Assets", "Material", "Hull", "Textures", "Hull_texture_LAC_Measure1.png"
)
DECK_TEX_PATH = os.path.join(
    GODOT_ROOT, "Assets", "Material", "Decks", "Textures", "Deck_texture_REFERENCE.png"
)

EXPORT_GLB_PATH = os.path.join(BLENDER_DIR, "hull_x40_LAC_Rapier.glb")
MASTER_BLEND_PATH = os.path.join(BLENDER_DIR, "rapier_master.blend")
RENDER_OUT_PATH = os.path.join(BLENDER_DIR, "rapier_hull_preview.png")


def clear_scene():
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    for m in list(bpy.data.meshes):
        bpy.data.meshes.remove(m)
    for mat in list(bpy.data.materials):
        bpy.data.materials.remove(mat)


def create_pixel_material(name: str, tex_path: str, fallback_color=(0.3, 0.35, 0.4, 1.0)) -> bpy.types.Material:
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    bsdf = next((n for n in nodes if n.type == "BSDF_PRINCIPLED"), None)
    if bsdf:
        bsdf.inputs["Roughness"].default_value = 0.85
        bsdf.inputs["Metallic"].default_value = 0.05
        bsdf.inputs["Base Color"].default_value = fallback_color
        if os.path.exists(tex_path):
            tex_node = nodes.new(type="ShaderNodeTexImage")
            tex_node.image = bpy.data.images.load(tex_path, check_existing=True)
            tex_node.interpolation = "Closest"
            links.new(tex_node.outputs["Color"], bsdf.inputs["Base Color"])
    return mat


def build_rapier_hull() -> bpy.types.Object:
    """
    Construye el casco estilizado low-poly del Rapier (USS Pensacola CA-24) mirando hacia -Y (Proa).
    Largo total = 20.0 m (de Y = -10.0 a Y = +10.0, 5 Hexágonos).
    Ancho máximo (manga) = 2.24 m (semimanga = 1.12 m).
    Incluye:
      - Proa tipo clipper inclinada con arrufo suave (Z = 1.18m en roda a Z = 0.96m en cubierta principal).
      - Escalón de cubierta hacia la toldilla baja de popa (en Y = +3.60m, bajando de Z = 0.94m a Z = 0.72m)
        tal como se observa en el plano de perfil del USS Pensacola (CA-24).
      - Pedestales/barbetas elevadas (superfiring) para la Torreta #2 de proa (Y = -5.35m) y
        la Torreta #3 de popa (Y = +4.75m).
      - Cinturón acorazado lateral (armor belt) y timón/quillote en la obra viva de popa.
    """
    mesh = bpy.data.meshes.new("Hull_x40_LAC_Rapier")
    bm = bmesh.new()

    half_w = 1.12
    z_keel = -0.58
    z_wl = 0.0

    # Estaciones (y_top, y_wl, y_keel, w_deck, w_wl, w_keel, z_deck)
    stations = [
        # 0: Roda extrema de proa (clipper stem del USS Pensacola)
        (-10.00, -9.65, -9.20, 0.03, 0.02, 0.01, 1.18),
        # 1: Proa afilada (zona escobenes y cadenas de ancla)
        (-8.60,  -8.45, -8.20, 0.38, 0.28, 0.14, 1.08),
        # 2: Zona Torreta #1 de proa (8"/55 doble)
        (-6.80,  -6.75, -6.65, 0.74, 0.65, 0.42, 1.00),
        # 3: Zona Torreta #2 superfiring y frente del Puente
        (-4.60,  -4.60, -4.55, 0.94, 0.88, 0.66, 0.96),
        # 4: Centro proa (Chimenea #1 y catapultas)
        (-1.40,  -1.40, -1.40, 1.00, 0.96, 0.76, 0.95),
        # 5: Centro medio (Entre catapultas y Chimenea #2)
        (1.10,    1.10,  1.10, 1.00, 0.96, 0.76, 0.945),
        # 6: Centro popa (Chimenea #2 y mástil de popa, fin cubierta alta en Y = +3.60m)
        (3.60,    3.60,  3.60, 0.98, 0.94, 0.74, 0.94),
        # 7: Escalón hacia cubierta baja de popa (mismo Y = +3.60m, baja a Z = 0.72m)
        (3.60,    3.60,  3.60, 0.98, 0.94, 0.74, 0.72),
        # 7: Zona Torreta #3 superfiring de popa
        (5.20,    5.20,  5.20, 0.90, 0.84, 0.60, 0.72),
        # 8: Zona Torreta #4 de popa
        (7.20,    7.20,  7.15, 0.74, 0.66, 0.40, 0.70),
        # 9: Aleta de popa (baterías AA de popa)
        (9.00,    8.95,  8.75, 0.48, 0.40, 0.18, 0.70),
        # 10: Popa de crucero redondeada (cruiser stern)
        (10.00,   9.92,  9.50, 0.20, 0.14, 0.04, 0.72),
    ]

    rings = []
    for idx, (yt, yw, yk, w_d, w_w, w_k, zd) in enumerate(stations):
        xd = half_w * w_d
        xw = half_w * w_w
        xk = half_w * w_k

        if idx == 7:
            prev_ring = rings[6]
            v_pt_d = bm.verts.new((xd, yt, zd))
            v_st_d = bm.verts.new((-xd, yt, zd))
            rings.append({
                "pt_d": v_pt_d,
                "st_d": v_st_d,
                "pt_w": prev_ring["pt_w"],
                "st_w": prev_ring["st_w"],
                "pt_k": prev_ring["pt_k"],
                "st_k": prev_ring["st_k"],
                "z_deck": zd,
            })
        else:
            v_pt_d = bm.verts.new((xd, yt, zd))
            v_st_d = bm.verts.new((-xd, yt, zd))
            v_pt_w = bm.verts.new((xw, yw, z_wl))
            v_st_w = bm.verts.new((-xw, yw, z_wl))
            v_pt_k = bm.verts.new((xk, yk, z_keel))
            v_st_k = bm.verts.new((-xk, yk, z_keel))
            rings.append({
                "pt_d": v_pt_d,
                "st_d": v_st_d,
                "pt_w": v_pt_w,
                "st_w": v_st_w,
                "pt_k": v_pt_k,
                "st_k": v_st_k,
                "z_deck": zd,
            })

    uv_layer = bm.loops.layers.uv.verify()

    def map_hull_side_uv(face, is_upper: bool):
        for loop in face.loops:
            co = loop.vert.co
            u = 0.05 + ((co.y + 10.0) / 20.0) * 0.90
            if is_upper:
                z_norm = max(0.0, min(1.0, co.z / 1.48))
                v = 0.365 + z_norm * (0.90 - 0.365)
            else:
                z_norm = max(0.0, min(1.0, (co.z - z_keel) / (0.0 - z_keel)))
                v = 0.05 + z_norm * (0.345 - 0.05)
            loop[uv_layer].uv = (u, v)

    def map_deck_uv(face):
        ys = [lp.vert.co.y for lp in face.loops]
        y_min = min(ys)
        y_max = max(ys)
        dy = max(0.5, y_max - y_min)
        v_span = min(0.32, (dy / 3.2) * 0.32)
        for loop in face.loops:
            co = loop.vert.co
            u_norm = (co.x + half_w) / (2.0 * half_w)
            v_t = (co.y - y_min) / dy
            u = 0.02 + max(0.0, min(1.0, u_norm)) * (0.23 - 0.02)
            v = 0.64 + max(0.0, min(1.0, v_t)) * v_span
            loop[uv_layer].uv = (u, v)

    for i in range(len(rings) - 1):
        r0 = rings[i]
        r1 = rings[i + 1]

        if i == 6:
            f_step = bm.faces.new((r0["st_d"], r0["pt_d"], r1["pt_d"], r1["st_d"]))
            f_step.material_index = 0
            map_hull_side_uv(f_step, is_upper=True)
            continue

        # 1. Cubierta Superior (Surface 1 = M_Atlas_Deck)
        f_deck = bm.faces.new((r0["pt_d"], r0["st_d"], r1["st_d"], r1["pt_d"]))
        f_deck.material_index = 1
        map_deck_uv(f_deck)

        # 2. Francobordo Sobre Línea de Flotación (Surface 0 = M_Atlas_Hull)
        f_st_up = bm.faces.new((r0["st_d"], r0["st_w"], r1["st_w"], r1["st_d"]))
        f_st_up.material_index = 0
        map_hull_side_uv(f_st_up, is_upper=True)

        f_pt_up = bm.faces.new((r1["pt_d"], r1["pt_w"], r0["pt_w"], r0["pt_d"]))
        f_pt_up.material_index = 0
        map_hull_side_uv(f_pt_up, is_upper=True)

        # 3. Obra Viva Bajo Línea de Flotación (Surface 0 = M_Atlas_Hull)
        f_st_lo = bm.faces.new((r0["st_w"], r0["st_k"], r1["st_k"], r1["st_w"]))
        f_st_lo.material_index = 0
        map_hull_side_uv(f_st_lo, is_upper=False)

        f_pt_lo = bm.faces.new((r1["pt_w"], r1["pt_k"], r0["pt_k"], r0["pt_w"]))
        f_pt_lo.material_index = 0
        map_hull_side_uv(f_pt_lo, is_upper=False)

        # 4. Fondo de Quilla (Surface 0 = M_Atlas_Hull)
        f_bot = bm.faces.new((r0["st_k"], r0["pt_k"], r1["pt_k"], r1["st_k"]))
        f_bot.material_index = 0
        map_hull_side_uv(f_bot, is_upper=False)

    # Tapas de Roda (Proa) y Espejo de Popa
    r_bow = rings[0]
    f_bow_up = bm.faces.new((r_bow["pt_d"], r_bow["pt_w"], r_bow["st_w"], r_bow["st_d"]))
    f_bow_up.material_index = 0
    map_hull_side_uv(f_bow_up, is_upper=True)

    f_bow_lo = bm.faces.new((r_bow["pt_w"], r_bow["pt_k"], r_bow["st_k"], r_bow["st_w"]))
    f_bow_lo.material_index = 0
    map_hull_side_uv(f_bow_lo, is_upper=False)

    r_stern = rings[-1]
    f_stern_up = bm.faces.new((r_stern["st_d"], r_stern["st_w"], r_stern["pt_w"], r_stern["pt_d"]))
    f_stern_up.material_index = 0
    map_hull_side_uv(f_stern_up, is_upper=True)

    f_stern_lo = bm.faces.new((r_stern["st_w"], r_stern["st_k"], r_stern["pt_k"], r_stern["pt_w"]))
    f_stern_lo.material_index = 0
    map_hull_side_uv(f_stern_lo, is_upper=False)

    # Rompevientos (Breakwater) en V en la proa delante de la Torreta #1
    bw_z0 = 1.03
    bw_z1 = 1.16
    bw_pts = [
        (0.0,  -8.25),
        (0.48, -7.85),
        (0.42, -7.78),
        (0.0,  -8.12),
        (-0.42, -7.78),
        (-0.48, -7.85),
    ]
    bw_bot = [bm.verts.new((x, y, bw_z0)) for x, y in bw_pts]
    bw_top = [bm.verts.new((x, y, bw_z1)) for x, y in bw_pts]
    f_bw_top = bm.faces.new(bw_top)
    f_bw_top.material_index = 0
    for lp in f_bw_top.loops:
        lp[uv_layer].uv = (0.5, 0.72)
    for k in range(len(bw_pts)):
        kn = (k + 1) % len(bw_pts)
        f_side = bm.faces.new((bw_bot[k], bw_bot[kn], bw_top[kn], bw_top[k]))
        f_side.material_index = 0
        for lp in f_side.loops:
            lp[uv_layer].uv = (0.5, 0.65)

    # Barbeta / Casamata Superfiring delantera para Torreta #2 (Y = -5.95 a -4.55m, Z = 0.96 a 1.48m)
    sf_fwd_pts = [
        (0.00,  -6.05),
        (-0.48, -5.85),
        (-0.56, -5.35),
        (-0.56, -4.50),
        (0.56,  -4.50),
        (0.56,  -5.35),
        (0.48,  -5.85),
    ]
    sf_f_bot = [bm.verts.new((x, y, 0.96)) for x, y in sf_fwd_pts]
    sf_f_top = [bm.verts.new((x, y, 1.48)) for x, y in sf_fwd_pts]
    f_sff_deck = bm.faces.new(sf_f_top)
    f_sff_deck.material_index = 1
    map_deck_uv(f_sff_deck)
    for k in range(len(sf_fwd_pts)):
        kn = (k + 1) % len(sf_fwd_pts)
        f_s = bm.faces.new((sf_f_bot[k], sf_f_bot[kn], sf_f_top[kn], sf_f_top[k]))
        f_s.material_index = 0
        map_hull_side_uv(f_s, is_upper=True)

    # Barbeta / Casamata Superfiring trasera para Torreta #3 (Y = +3.60 a +5.45m, Z = 0.72 a 1.28m)
    sf_aft_pts = [
        (-0.56, 3.60),
        (-0.56, 4.75),
        (-0.46, 5.30),
        (0.00,  5.48),
        (0.46,  5.30),
        (0.56,  4.75),
        (0.56,  3.60),
    ]
    sf_a_bot = [bm.verts.new((x, y, 0.72)) for x, y in sf_aft_pts]
    sf_a_top = [bm.verts.new((x, y, 1.28)) for x, y in sf_aft_pts]
    f_sfa_deck = bm.faces.new(sf_a_top)
    f_sfa_deck.material_index = 1
    map_deck_uv(f_sfa_deck)
    for k in range(len(sf_aft_pts)):
        kn = (k + 1) % len(sf_aft_pts)
        f_s = bm.faces.new((sf_a_bot[k], sf_a_bot[kn], sf_a_top[kn], sf_a_top[k]))
        f_s.material_index = 0
        map_hull_side_uv(f_s, is_upper=True)

    # Timón de popa y talón de quilla (Skeg & Rudder) bajo la popa (como en el perfil rojo de Pensacola)
    rud_pts = [
        (-0.04, 8.20),
        (-0.04, 9.35),
        (0.04,  9.35),
        (0.04,  8.20),
    ]
    rud_bot = [bm.verts.new((x, y, -0.76)) for x, y in rud_pts]
    rud_top = [bm.verts.new((x, y, -0.20)) for x, y in rud_pts]
    f_rud_b = bm.faces.new(list(reversed(rud_bot)))
    f_rud_b.material_index = 0
    map_hull_side_uv(f_rud_b, is_upper=False)
    for k in range(len(rud_pts)):
        kn = (k + 1) % len(rud_pts)
        f_r = bm.faces.new((rud_bot[k], rud_bot[kn], rud_top[kn], rud_top[k]))
        f_r.material_index = 0
        map_hull_side_uv(f_r, is_upper=False)

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()

    mat_hull = create_pixel_material("M_Atlas_Hull", HULL_TEX_PATH, (0.235, 0.255, 0.275, 1.0))
    mat_deck = create_pixel_material("M_Atlas_Deck", DECK_TEX_PATH, (0.188, 0.215, 0.243, 1.0))
    mesh.materials.append(mat_hull)
    mesh.materials.append(mat_deck)

    hull_obj = bpy.data.objects.new("Hull_x40_LAC_Rapier", mesh)
    bpy.context.collection.objects.link(hull_obj)

    # Slots principales sobre el Casco del Rapier (alineados con las etiquetas del plano USS Pensacola)
    slots = [
        ("slot_AS_Proa_1",       (0.0, -7.10, 1.01),   0.0),   # Torreta #1 (8"/55 Doble)
        ("slot_AS_Proa_2",       (0.0, -5.30, 1.48),   0.0),   # Torreta #2 Superfiring (8"/55 Triple)
        ("slot_Puente",          (0.0, -3.35, 0.96),   0.0),   # Puente de mando Longeye
        ("slot_Sala_de_maquinas",(0.0, -0.75, 0.95),   0.0),   # Turbina Rapier-Peak + Catapultas
        ("slot_Soporte",         (0.0,  2.15, 0.94),   0.0),   # Plataforma Signal-Hub + Chimenea #2 + Mástil Popa
        ("slot_AS_Popa_3",       (0.0,  4.65, 1.28), 180.0),   # Torreta #3 Superfiring (8"/55 Triple)
        ("slot_AS_Popa_4",       (0.0,  6.55, 0.71), 180.0),   # Torreta #4 (8"/55 Doble)
        ("slot_AL_Popa_Estribor",(-0.36, 8.20, 0.70), 180.0),  # (2)AL de popa - Estribor
        ("slot_AL_Popa_Babor",   (0.36,  8.20, 0.70), 180.0),  # (2)AL de popa - Babor
        ("slot_AAH_Popa_Estribor",(-0.28, 9.10, 0.71), 180.0), # (2)AAH de popa - Estribor
        ("slot_AAH_Popa_Babor",   (0.28,  9.10, 0.71), 180.0), # (2)AAH de popa - Babor
    ]
    for s_name, s_loc, s_rot in slots:
        emp = bpy.data.objects.new(s_name, None)
        emp.empty_display_type = "PLAIN_AXES"
        emp.empty_display_size = 0.40
        emp.location = Vector(s_loc)
        emp.rotation_euler = (0.0, 0.0, math.radians(s_rot))
        bpy.context.collection.objects.link(emp)
        emp.parent = hull_obj

    return hull_obj


def render_validation_views(out_path: str):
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
    sun_obj.rotation_euler = (math.radians(46), math.radians(12), math.radians(-45))
    bpy.context.collection.objects.link(sun_obj)

    fill_data = bpy.data.lights.new(name="Sun_Fill", type="SUN")
    fill_data.energy = 1.9
    fill_obj = bpy.data.objects.new(name="Sun_Fill", object_data=fill_data)
    fill_obj.rotation_euler = (math.radians(62), math.radians(-22), math.radians(135))
    bpy.context.collection.objects.link(fill_obj)

    cam_data = bpy.data.cameras.new(name="Validation_Cam_Rapier_Hull")
    cam_data.lens = 36
    cam_obj = bpy.data.objects.new(name="Validation_Cam_Rapier_Hull", object_data=cam_data)
    cam_obj.location = Vector((-13.5, -14.2, 5.8))
    direction = Vector((0.0, -0.3, 0.4)) - cam_obj.location
    cam_obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    bpy.context.collection.objects.link(cam_obj)
    scene.camera = cam_obj

    scene.render.filepath = out_path
    bpy.ops.render.render(write_still=True)


def main():
    os.makedirs(BLENDER_DIR, exist_ok=True)
    clear_scene()
    hull_obj = build_rapier_hull()

    bpy.ops.wm.save_as_mainfile(filepath=MASTER_BLEND_PATH)

    bpy.ops.object.select_all(action="DESELECT")
    hull_obj.select_set(True)
    for ch in hull_obj.children_recursive:
        ch.select_set(True)
    bpy.context.view_layer.objects.active = hull_obj

    bpy.ops.export_scene.gltf(
        filepath=EXPORT_GLB_PATH,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=True,
        export_materials="EXPORT",
        export_image_format="NONE",
        export_cameras=False,
        export_lights=False,
    )

    render_validation_views(RENDER_OUT_PATH)
    print("SUCCESS_RAPIER_HULL_EXPORT_AND_RENDER")


if __name__ == "__main__":
    main()
