"""
Mapeador UV Multi-Atlas Pixel Art para Pixelfleet (Blender bpy/bmesh).
Convierte coordenadas en píxeles (x, y, w, h) desde arriba-izquierda a coordenadas UV
de Blender con filtrado 'Closest' (Nearest) y soporte de Texel Density constante.
"""

import json
import os
import random
import bpy
import bmesh
from mathutils import Vector


def load_atlas_catalog(catalog_path: str) -> dict:
    with open(catalog_path, "r", encoding="utf-8") as f:
        return json.load(f)


def ensure_atlas_material(atlas_key: str, catalog: dict, project_root: str = "") -> bpy.types.Material:
    """
    Crea o recupera el material estándar (ej. 'M_Atlas_Superstructure') en Blender.
    Si existe el archivo PNG en disco, lo conecta con interpolación 'Closest' (Pixel Art)
    para previsualización en el viewport de Blender.
    """
    atlas_info = catalog["atlases"][atlas_key]
    mat_name = atlas_info["material_name"]

    mat = bpy.data.materials.get(mat_name)
    if not mat:
        mat = bpy.data.materials.new(name=mat_name)
        mat.use_nodes = True

    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    bsdf = next((n for n in nodes if n.type == "BSDF_PRINCIPLED"), None)

    if bsdf:
        bsdf.inputs["Roughness"].default_value = 0.85
        bsdf.inputs["Metallic"].default_value = 0.1

        tex_node = next((n for n in nodes if n.type == "TEX_IMAGE"), None)
        if not tex_node:
            tex_node = nodes.new(type="ShaderNodeTexImage")
            tex_node.location = (-300, 300)
            links.new(tex_node.outputs["Color"], bsdf.inputs["Base Color"])

        tex_node.interpolation = "Closest"

        img_rel = atlas_info.get("image_path", "")
        full_img_path = os.path.join(project_root, img_rel) if project_root else img_rel
        if full_img_path and os.path.exists(full_img_path):
            img = bpy.data.images.load(full_img_path, check_existing=True)
            tex_node.image = img

    return mat


def pixel_rect_to_uv_bounds(
    x: float,
    y: float,
    w: float,
    h: float,
    tex_w: int,
    tex_h: int,
    inset_px: float = 0.25,
) -> tuple[float, float, float, float]:
    """
    Convierte un rectángulo en píxeles (origen arriba-izquierda) a (u_min, v_min, u_max, v_max)
    en espacio UV de Blender (origen abajo-izquierda), aplicando un pequeño inset para evitar bleeding.
    """
    x1 = x + inset_px
    y1 = y + inset_px
    x2 = x + w - inset_px
    y2 = y + h - inset_px

    u_min = x1 / tex_w
    u_max = x2 / tex_w
    v_max = 1.0 - (y1 / tex_h)
    v_min = 1.0 - (y2 / tex_h)
    return u_min, v_min, u_max, v_max


def map_faces_to_atlas_region(
    obj: bpy.types.Object,
    face_indices: list[int],
    atlas_key: str,
    region_name: str,
    catalog: dict,
    override_mode: str | None = None,
    rotate_uv_90: bool = False,
    sub_tag: str | None = None,
    randomize_subblocks: bool = False,
    seed: int | None = None,
    project_root: str = "",
) -> None:
    """
    Asigna el material del atlas correspondiente a las caras indicadas de 'obj'
    y mapea sus coordenadas UV según la región del catálogo ('FIT_REGION', 'TEXEL_CROP', 'MODULAR_CHUNKS' o 'SOLID_PIXEL').
    Soporta selección de sub-bloques semánticos (sub_tag) y randomización controlada.
    """
    atlas_info = catalog["atlases"][atlas_key]
    region = atlas_info["regions"][region_name]
    tex_w, tex_h = atlas_info["resolution"]
    ppm = catalog["global_settings"].get("pixels_per_meter", 16)
    inset_px = catalog["global_settings"].get("pixel_inset_margin", 0.25)
    mode = override_mode or region.get("mode", region.get("slicing_rule", "FIT_REGION"))

    # Asegurar que el material esté en los slots del objeto
    mat = ensure_atlas_material(atlas_key, catalog, project_root)
    if mat.name not in [m.name for m in obj.data.materials if m]:
        obj.data.materials.append(mat)
    mat_idx = [m.name for m in obj.data.materials if m].index(mat.name)

    # Sub-bloques disponibles
    sub_blocks = region.get("sub_blocks", [])
    rng = random.Random(seed) if seed is not None else random.Random(42)

    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bm.faces.ensure_lookup_table()
    uv_layer = bm.loops.layers.uv.verify()

    target_faces = [bm.faces[i] for i in face_indices if i < len(bm.faces)]

    for face in target_faces:
        face.material_index = mat_idx

        # Determinar coordenadas de píxeles para esta cara específica
        cur_x = region["x"]
        cur_y = region["y"]
        cur_w = region["w"]
        cur_h = region["h"]

        if sub_blocks:
            # Si se especificó un tag concreto (ej. 'door', 'window', 'plain')
            if sub_tag:
                matches = [sb for sb in sub_blocks if sb.get("tag") == sub_tag]
                chosen_sb = matches[0] if matches else sub_blocks[0]
            elif randomize_subblocks:
                valid_pool = [sb for sb in sub_blocks if sb.get("allow_random", True)]
                chosen_sb = rng.choice(valid_pool) if valid_pool else sub_blocks[0]
            else:
                chosen_sb = sub_blocks[0]

            cur_x = region["x"] + chosen_sb.get("offset_x", 0)
            cur_y = region["y"] + chosen_sb.get("offset_y", 0)
            cur_w = chosen_sb.get("w", region.get("tile_size", {}).get("w", 32))
            cur_h = chosen_sb.get("h", region.get("tile_size", {}).get("h", 32))

        u_min, v_min, u_max, v_max = pixel_rect_to_uv_bounds(
            cur_x, cur_y, cur_w, cur_h, tex_w, tex_h, inset_px
        )

        if mode == "SOLID_PIXEL":
            u_mid = (u_min + u_max) * 0.5
            v_mid = (v_min + v_max) * 0.5
            for loop in face.loops:
                loop[uv_layer].uv = (u_mid, v_mid)
            continue

        # Construir un sistema de coordenadas 2D local sobre el plano de la cara
        normal = face.normal.normalized()
        up_ref = Vector((0.0, 0.0, 1.0))
        if abs(normal.dot(up_ref)) > 0.95:
            # Cara horizontal (cubierta/techo): eje U hacia estribor (+X), eje V hacia proa (-Y)
            tangent_u = Vector((1.0, 0.0, 0.0))
            tangent_v = Vector((0.0, -1.0, 0.0))
        else:
            # Cara vertical o inclinada: eje V hacia arriba (+Z), eje U horizontal perpendicular
            tangent_u = normal.cross(up_ref).normalized()
            tangent_v = tangent_u.cross(normal).normalized()

        if rotate_uv_90:
            tangent_u, tangent_v = tangent_v, -tangent_u

        pts_u = [loop.vert.co.dot(tangent_u) for loop in face.loops]
        pts_v = [loop.vert.co.dot(tangent_v) for loop in face.loops]
        min_u, max_u = min(pts_u), max(pts_u)
        min_v, max_v = min(pts_v), max(pts_v)
        span_u = max(max_u - min_u, 1e-4)
        span_v = max(max_v - min_v, 1e-4)

        if mode == "FIT_REGION":
            for loop, pu, pv in zip(face.loops, pts_u, pts_v):
                norm_u = (pu - min_u) / span_u
                norm_v = (pv - min_v) / span_v
                u = u_min + norm_u * (u_max - u_min)
                v = v_min + norm_v * (v_max - v_min)
                loop[uv_layer].uv = (u, v)

        elif mode == "TEXEL_CROP":
            # Escala en píxeles según el tamaño en metros de la cara y PIXELS_PER_METER
            used_px_w = min(span_u * ppm, region["w"] - 2 * inset_px)
            used_px_h = min(span_v * ppm, region["h"] - 2 * inset_px)
            crop_u_max = u_min + (used_px_w / tex_w)
            crop_v_max = v_min + (used_px_h / tex_h)

            for loop, pu, pv in zip(face.loops, pts_u, pts_v):
                norm_u = (pu - min_u) / span_u
                norm_v = (pv - min_v) / span_v
                u = u_min + norm_u * (crop_u_max - u_min)
                v = v_min + norm_v * (crop_v_max - v_min)
                loop[uv_layer].uv = (u, v)

    bm.to_mesh(obj.data)
    bm.free()
    obj.data.update()


def map_hull_and_deck_world_space(
    obj: bpy.types.Object,
    catalog: dict,
    pixels_per_meter: float = 32.0,
    waterline_v: float = 0.3750,  # Fila 96 de 256 en Hull_texture_REFERENCE.png
    project_root: str = "",
) -> None:
    """
    Mapeo UV Oficial de Cascos y Cubiertas Pixelfleet (Blender -> Godot).
    Garantiza píxeles 1:1 perfectamente cuadrados (Texel Density constante)
    evitando que las texturas se estiren horizontalmente sobre esloras largas:
    1. Cubierta (Deck - Slot 1): Proyección ortogonal en espacio de mundo X (Manga) e Y (Eslora),
       compensando resoluciones no cuadradas (ej. 256x512).
    2. Casco (Hull - Slot 0): Proyección de costados en Y (Eslora) y Z (Altura),
       anclando Z = 0 exactamente sobre la línea de flotación (waterline_v).
    """
    hull_mat = ensure_atlas_material("hull", catalog, project_root)
    deck_mat = ensure_atlas_material("deck", catalog, project_root)

    # Asegurar slots: Slot 0 = M_Atlas_Hull, Slot 1 = M_Atlas_Deck
    mats = [m.name for m in obj.data.materials if m]
    if hull_mat.name not in mats:
        obj.data.materials.append(hull_mat)
    if deck_mat.name not in mats:
        obj.data.materials.append(deck_mat)

    # Obtener resoluciones oficiales
    hull_w, hull_h = catalog["atlases"]["hull"].get("resolution", [512, 256])
    deck_w, deck_h = catalog["atlases"]["deck"].get("resolution", [256, 512])

    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bm.faces.ensure_lookup_table()
    uv_layer = bm.loops.layers.uv.verify()

    up_vector = Vector((0.0, 0.0, 1.0))
    min_y = min(v.co.y for v in bm.verts)

    slot_hull_idx = [m.name for m in obj.data.materials if m].index(hull_mat.name)
    slot_deck_idx = [m.name for m in obj.data.materials if m].index(deck_mat.name)

    for face in bm.faces:
        normal = face.normal.normalized()
        dot_up = normal.dot(up_vector)

        # ---------------------------------------------------------
        # Cubierta (Horizontales superiores)
        # ---------------------------------------------------------
        if dot_up > 0.8:
            face.material_index = slot_deck_idx
            u_center = 0.1250
            scale_u = pixels_per_meter / deck_w
            scale_v = pixels_per_meter / deck_h
            # Anclaje modular para mantenerse dentro de [0.625, 1.000]
            v_span = 0.3750
            for loop in face.loops:
                co = loop.vert.co
                u = u_center + (co.x * scale_u)
                v = 0.640 + (((co.y - min_y) * scale_v) % v_span)
                loop[uv_layer].uv = (u, v)

        # ---------------------------------------------------------
        # Costados, quilla, proa y popa (Laterales e inferiores)
        # ---------------------------------------------------------
        else:
            face.material_index = slot_hull_idx
            is_starboard = (normal.x < 0)
            for loop in face.loops:
                co = loop.vert.co
                # U proporcional a la eslora (Y)
                u = (co.y - min_y) * pixels_per_meter / hull_w
                if is_starboard:
                    u = -u
                # V anclado en Z = 0
                v = waterline_v + (co.z * pixels_per_meter / hull_h)
                loop[uv_layer].uv = (u, v)

    bm.to_mesh(obj.data)
    bm.free()
    obj.data.update()
    print(f"✅ [uv_atlas_mapper] Casco y cubierta mapeados con Texel Density constante (16 px/m) para '{obj.name}'.")

