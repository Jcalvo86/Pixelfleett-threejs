"""
Generador en Blender del Módulo 1 (Casco / Hull) de la Fragata USS Albuquerque (PF-7) - Clase Tacoma.
Nombre en Pixelfleet TD: hull_x24_LAC_Albuquerque.glb (Categoría C - Escolta/Fragata LAC, 3 Hexágonos, 12m).
"""

import math
import os
import bpy
import bmesh
from mathutils import Vector

PROJECT_ROOT = r"c:\andreia\Pixelfleet"
GODOT_ROOT = os.path.join(PROJECT_ROOT, "pixelfleet-towerDefense")
BLENDER_DIR = os.path.join(PROJECT_ROOT, "Pixelfleet-editor", "blender", "albuquerque")

HULL_TEX_PATH = os.path.join(GODOT_ROOT, "Assets", "Material", "Hull", "Textures", "Hull_texture_LAC_Measure1.png")
DECK_TEX_PATH = os.path.join(GODOT_ROOT, "Assets", "Material", "Decks", "Textures", "Deck_texture_REFERENCE.png")

EXPORT_GLB_PATH = os.path.join(BLENDER_DIR, "hull_x24_LAC_Albuquerque.glb")
MASTER_BLEND_PATH = os.path.join(BLENDER_DIR, "albuquerque_master.blend")
RENDER_OUT_PATH = os.path.join(BLENDER_DIR, "albuquerque_hull_preview.png")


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


def build_albuquerque_hull() -> bpy.types.Object:
    """
    Construye la malla low-poly del casco del USS Albuquerque (PF-7) mirando hacia -Y (Proa).
    Largo total = 12.0 m (de Y = -6.0 a Y = +6.0).
    Ancho máximo (manga) = 1.68 m (semimanga = 0.84 m).
    """
    mesh = bpy.data.meshes.new("Hull_x24_LAC_Albuquerque")
    bm = bmesh.new()

    half_w = 0.84
    z_keel = -0.42
    z_wl = 0.0

    stations = [
        # 0: Roda extrema de proa (raked stem)
        (-6.00, -5.78, -5.50, 0.03, 0.02, 0.01, 1.06),
        # 1: Proa afilada (zona anclas)
        (-5.10, -5.00, -4.85, 0.42, 0.32, 0.16, 0.98),
        # 2: Proa cañón #1 (con pantoque/flare pronunciado)
        (-3.90, -3.85, -3.80, 0.78, 0.66, 0.42, 0.92),
        # 3: Frente del puente de mando
        (-2.40, -2.40, -2.40, 0.96, 0.88, 0.64, 0.90),
        # 4: Centro / Fin del castillo de proa (tras Sala de Máquinas, alto)
        (0.65,   0.65,  0.65, 1.00, 0.95, 0.72, 0.88),
        # 5: Centro / Inicio cubierta baja de popa (mismo Y=+0.65 pero Z=0.52)
        (0.65,   0.65,  0.65, 1.00, 0.95, 0.72, 0.52),
        # 6: Sección media-popa (zona soporte / 40mm Bofors)
        (2.40,   2.40,  2.40, 0.97, 0.92, 0.68, 0.50),
        # 7: Sección cañón #3 de popa
        (4.10,   4.10,  4.10, 0.84, 0.78, 0.50, 0.50),
        # 8: Aleta de popa (zona cargas de profundidad)
        (5.35,   5.35,  5.25, 0.58, 0.50, 0.24, 0.52),
        # 9: Espejo de popa (transom redondeado)
        (6.00,   5.95,  5.70, 0.32, 0.24, 0.08, 0.54),
    ]

    rings = []
    for idx, (yt, yw, yk, w_d, w_w, w_k, zd) in enumerate(stations):
        xd = half_w * w_d
        xw = half_w * w_w
        xk = half_w * w_k

        if idx == 5:
            prev_ring = rings[4]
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
        """
        Mapea por coordenadas 3D reales:
        - Eje U = Posición longitudinal Y (-6.0 a +6.0 -> u = 0.05 a 0.95)
        - Eje V = Altura Z:
          * Si is_upper (Z >= 0): Z=0.0 -> v=0.365 (franja negra boottopping), Z_top -> v=0.90 (gris naval 5-D)
          * Si not is_upper (Z <= 0): Z=-0.42 -> v=0.05 (rojo obra viva), Z=0.0 -> v=0.345 (borde rojo bajo línea negra)
        """
        for loop in face.loops:
            co = loop.vert.co
            u = 0.05 + ((co.y + 6.0) / 12.0) * 0.90
            if is_upper:
                z_norm = max(0.0, min(1.0, co.z / 1.06))
                v = 0.365 + z_norm * (0.90 - 0.365)
            else:
                z_norm = max(0.0, min(1.0, (co.z - z_keel) / (0.0 - z_keel)))
                v = 0.05 + z_norm * (0.345 - 0.05)
            loop[uv_layer].uv = (u, v)

    def map_deck_uv(face):
        """
        Mapea las caras superiores de cubierta a la columna Deck Blue (20-G) de Deck_texture_REFERENCE.png
        (u = 0.02..0.23, v = 0.63..0.98) manteniendo proporción de texels.
        """
        for loop in face.loops:
            co = loop.vert.co
            u_norm = (co.x + half_w) / (2.0 * half_w)
            v_norm = ((co.y + 6.0) / 12.0)
            u = 0.02 + u_norm * (0.23 - 0.02)
            v = 0.63 + (v_norm % 0.33) * (0.98 - 0.63) / 0.33
            loop[uv_layer].uv = (u, v)

    for i in range(len(rings) - 1):
        r0 = rings[i]
        r1 = rings[i + 1]

        if i == 4:
            f_step = bm.faces.new((r0["st_d"], r0["pt_d"], r1["pt_d"], r1["st_d"]))
            f_step.material_index = 0
            map_hull_side_uv(f_step, is_upper=True)
            continue

        # 1. Cubierta Superior (Surface 1 = Deck)
        f_deck = bm.faces.new((r0["pt_d"], r0["st_d"], r1["st_d"], r1["pt_d"]))
        f_deck.material_index = 1
        map_deck_uv(f_deck)

        # 2. Francobordo Sobre Línea de Flotación (Surface 0 = Hull)
        f_st_up = bm.faces.new((r0["st_d"], r0["st_w"], r1["st_w"], r1["st_d"]))
        f_st_up.material_index = 0
        map_hull_side_uv(f_st_up, is_upper=True)

        f_pt_up = bm.faces.new((r1["pt_d"], r1["pt_w"], r0["pt_w"], r0["pt_d"]))
        f_pt_up.material_index = 0
        map_hull_side_uv(f_pt_up, is_upper=True)

        # 3. Obra Viva Bajo Línea de Flotación (Surface 0 = Hull)
        f_st_lo = bm.faces.new((r0["st_w"], r0["st_k"], r1["st_k"], r1["st_w"]))
        f_st_lo.material_index = 0
        map_hull_side_uv(f_st_lo, is_upper=False)

        f_pt_lo = bm.faces.new((r1["pt_w"], r1["pt_k"], r0["pt_k"], r0["pt_w"]))
        f_pt_lo.material_index = 0
        map_hull_side_uv(f_pt_lo, is_upper=False)

        # 4. Fondo de Quilla (Surface 0 = Hull)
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

    # Rompevientos (Breakwater) en V en la proa
    bw_z0 = 0.94
    bw_z1 = 1.07
    bw_pts = [
        (0.0, -4.75),
        (0.42, -4.45),
        (0.36, -4.38),
        (0.0, -4.64),
        (-0.36, -4.38),
        (-0.42, -4.45),
    ]
    bw_bot = [bm.verts.new((x, y, bw_z0)) for x, y in bw_pts]
    bw_top = [bm.verts.new((x, y, bw_z1)) for x, y in bw_pts]
    f_bw_top = bm.faces.new(bw_top)
    f_bw_top.material_index = 0
    for loop in f_bw_top.loops:
        loop[uv_layer].uv = (0.5, 0.70)
    for k in range(len(bw_pts)):
        kn = (k + 1) % len(bw_pts)
        f_side = bm.faces.new((bw_bot[k], bw_bot[kn], bw_top[kn], bw_top[k]))
        f_side.material_index = 0
        for loop in f_side.loops:
            loop[uv_layer].uv = (0.5, 0.65)

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()

    mat_hull = create_pixel_material("M_Atlas_Hull", HULL_TEX_PATH, (0.235, 0.255, 0.275, 1.0))
    mat_deck = create_pixel_material("M_Atlas_Deck", DECK_TEX_PATH, (0.188, 0.215, 0.243, 1.0))
    mesh.materials.append(mat_hull)
    mesh.materials.append(mat_deck)

    hull_obj = bpy.data.objects.new("Hull_x24_LAC_Albuquerque", mesh)
    bpy.context.collection.objects.link(hull_obj)

    slots = [
        ("slot_Artilleria_Proa", (0.0, -4.00, 0.92), 0.0),
        ("slot_Hedgehog_Proa",   (0.0, -3.15, 0.91), 0.0),
        ("slot_Puente",          (0.0, -1.95, 0.90), 0.0),
        ("slot_Sala_de_maquinas",(0.0, -0.25, 0.89), 0.0),
        ("slot_Soporte",         (0.0,  1.85, 0.50), 0.0),
        ("slot_AA_Central",      (0.0,  2.80, 1.32), 180.0),
        ("slot_Artilleria_Popa", (0.0,  4.25, 0.84), 180.0),
        ("slot_Cargas_Popa",     (0.0,  5.45, 0.52), 180.0),
    ]
    for s_name, s_loc, s_rot in slots:
        emp = bpy.data.objects.new(s_name, None)
        emp.empty_display_type = "PLAIN_AXES"
        emp.empty_display_size = 0.35
        emp.location = Vector(s_loc)
        emp.rotation_euler = (0.0, 0.0, math.radians(s_rot))
        bpy.context.collection.objects.link(emp)
        emp.parent = hull_obj

    return hull_obj


def render_validation_views(out_path: str):
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE_NEXT" if "BLENDER_EEVEE_NEXT" in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items.keys() else "BLENDER_EEVEE"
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
    sun_data.energy = 4.0
    sun_obj = bpy.data.objects.new(name="Sun_Main", object_data=sun_data)
    sun_obj.rotation_euler = (math.radians(45), math.radians(10), math.radians(-45))
    bpy.context.collection.objects.link(sun_obj)

    fill_data = bpy.data.lights.new(name="Sun_Fill", type="SUN")
    fill_data.energy = 1.8
    fill_obj = bpy.data.objects.new(name="Sun_Fill", object_data=fill_data)
    fill_obj.rotation_euler = (math.radians(65), math.radians(-25), math.radians(135))
    bpy.context.collection.objects.link(fill_obj)

    cam_data = bpy.data.cameras.new(name="Validation_Cam")
    cam_data.lens = 38
    cam_obj = bpy.data.objects.new(name="Validation_Cam", object_data=cam_data)
    cam_obj.location = Vector((-9.2, -9.8, 4.6))
    direction = Vector((0.0, 0.0, 0.25)) - cam_obj.location
    rot_quat = direction.to_track_quat("-Z", "Y")
    cam_obj.rotation_euler = rot_quat.to_euler()
    bpy.context.collection.objects.link(cam_obj)
    scene.camera = cam_obj

    scene.render.filepath = out_path
    bpy.ops.render.render(write_still=True)


def main():
    clear_scene()
    hull_obj = build_albuquerque_hull()

    os.makedirs(os.path.dirname(MASTER_BLEND_PATH), exist_ok=True)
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
    print("SUCCESS_HULL_EXPORT_AND_RENDER")


if __name__ == "__main__":
    main()
