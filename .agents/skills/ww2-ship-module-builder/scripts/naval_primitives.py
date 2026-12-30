"""
Librería de primitivas constructivas navales Low-Poly Estilizadas para Pixelfleet TD (Blender -> Godot 4.x).
Diseñada para ejecutarse en Blender (bpy / bmesh) vía Blender MCP o Scripting.

Convenciones obligatorias de Pixelfleet TD:
- Escala modular: 2 unidades modulares (u) = 1.0 metro en Blender/Godot (1 u = 0.5m).
- Proa (Forward) = -Y en Blender (-> +Z en Godot glTF).
- Arriba (Up) = +Z en Blender (-> +Y en Godot glTF).
- Cascos (Hulls): Surface 0 = 'M_Atlas_Hull' (laterales/obra viva), Surface 1 = 'M_Atlas_Deck' (cubierta superior).
- Cañones = 8 lados | Barbetas y Chimeneas = 12 a 16 lados.
- Torretas = Jerarquía de 3 niveles: Barbette -> Turret_Cupola -> Barrel_01..N -> muzzle_01..N.
"""

import math
import bpy
import bmesh
from mathutils import Matrix, Vector


def create_empty_socket(
    name: str,
    location: tuple[float, float, float],
    parent: bpy.types.Object | None = None,
    rotation_z_deg: float = 0.0,
    size: float = 0.35,
) -> bpy.types.Object:
    """
    Crea un nodo Empty (Marker3D / InstalledSlotResource en Godot) para slots de casco,
    sub-slots de superestructuras o bocas de fuego (muzzles).
    """
    empty = bpy.data.objects.new(name, None)
    empty.empty_display_type = "PLAIN_AXES"
    empty.empty_display_size = size
    empty.location = Vector(location)
    if abs(rotation_z_deg) > 1e-3:
        empty.rotation_euler = (0.0, 0.0, math.radians(rotation_z_deg))
    bpy.context.collection.objects.link(empty)
    if parent:
        empty.parent = empty.parent or parent
    return empty


def build_hull_module(
    module_name: str,
    size_u: int = 24,
    hull_width: float = 2.4,
    deck_height: float = 0.5,
    draft_depth: float = 0.45,
    bow_taper_ratio: float = 0.28,
    stern_taper_ratio: float = 0.18,
    flare_top: float = 1.12,
    slots_spec: list[dict] | None = None,
) -> bpy.types.Object:
    """
    Construye un casco naval low-poly estilizado con:
    - Largo total en metros = size_u * 0.5m (centrado en Y=0, Proa en -Y, Popa en +Y).
    - Cubierta principal a altura Z = deck_height (por defecto 0.5m) y quilla en Z = -draft_depth.
    - 2 ranuras de material obligatorias:
      * Surface 0 ('M_Atlas_Hull'): Francobordo, pantoque y espejo de popa.
      * Surface 1 ('M_Atlas_Deck'): Caras superiores de la cubierta principal.
    - Empties hijos 'slot_<slot_id>' para anclar Puente, Sala de máquinas, Soporte y Armas.
    """
    length_m = size_u * 0.5
    half_l = length_m * 0.5
    half_w = hull_width * 0.5

    y_bow_tip = -half_l
    y_bow_shoulder = -half_l + (length_m * bow_taper_ratio)
    y_stern_shoulder = half_l - (length_m * stern_taper_ratio)
    y_stern_transom = half_l

    # Estaciones longitudinales (Y, ancho relativo en base, ancho relativo en cubierta)
    stations = [
        (y_bow_tip, 0.04, 0.06),
        ((y_bow_tip + y_bow_shoulder) * 0.5, 0.48, 0.58 * flare_top),
        (y_bow_shoulder, 0.92, 1.0 * flare_top),
        (0.0, 1.0, 1.05 * flare_top),
        (y_stern_shoulder, 0.90, 0.98 * flare_top),
        (y_stern_transom, 0.52, 0.62 * flare_top),
    ]

    mesh = bpy.data.meshes.new(f"{module_name}_mesh")
    bm = bmesh.new()

    ring_verts = []
    for y_pos, w_bot, w_top in stations:
        xb = half_w * w_bot
        xt = half_w * w_top
        # 4 vértices por sección transversal: Babor Cubierta, Estribor Cubierta, Estribor Quilla, Babor Quilla
        v_port_top = bm.verts.new((xt, y_pos, deck_height))
        v_star_top = bm.verts.new((-xt, y_pos, deck_height))
        v_star_bot = bm.verts.new((-xb, y_pos, -draft_depth))
        v_port_bot = bm.verts.new((xb, y_pos, -draft_depth))
        ring_verts.append((v_port_top, v_star_top, v_star_bot, v_port_bot))

    # Crear caras entre estaciones y asignar material_index:
    # 0 = M_Atlas_Hull (laterales, fondo, proa, popa)
    # 1 = M_Atlas_Deck (cubierta superior)
    for i in range(len(ring_verts) - 1):
        p0_pt, p0_st, p0_sb, p0_pb = ring_verts[i]
        p1_pt, p1_st, p1_sb, p1_pb = ring_verts[i + 1]

        # Cubierta superior (Material Slot 1: Deck)
        f_deck = bm.faces.new((p0_pt, p0_st, p1_st, p1_pt))
        f_deck.material_index = 1

        # Costado Estribor (-X), Fondo y Costado Babor (+X) (Material Slot 0: Hull)
        for verts in [
            (p0_st, p0_sb, p1_sb, p1_st),
            (p0_sb, p0_pb, p1_pb, p1_sb),
            (p0_pb, p0_pt, p1_pt, p1_pb),
        ]:
            f_side = bm.faces.new(verts)
            f_side.material_index = 0

    # Tapas de roda (proa) y espejo (popa) -> Material Slot 0 (Hull)
    f_bow = bm.faces.new(reversed(ring_verts[0]))
    f_bow.material_index = 0
    f_stern = bm.faces.new(ring_verts[-1])
    f_stern.material_index = 0

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()

    # Asegurar las 2 ranuras de material estándar en el casco
    for mat_name in ("M_Atlas_Hull", "M_Atlas_Deck"):
        mat = bpy.data.materials.get(mat_name) or bpy.data.materials.new(name=mat_name)
        mesh.materials.append(mat)

    hull_obj = bpy.data.objects.new(module_name, mesh)
    bpy.context.collection.objects.link(hull_obj)

    # Crear Empties de slots si se especificaron
    if slots_spec:
        for sp in slots_spec:
            slot_id = sp["slot_id"]
            loc = sp.get("location", (0.0, 0.0, deck_height))
            rot_z = sp.get("rotation_z_deg", 0.0)
            create_empty_socket(f"slot_{slot_id}", loc, parent=hull_obj, rotation_z_deg=rot_z)

    return hull_obj


def build_turret_module(
    module_name: str,
    barbette_radius: float = 0.65,
    barbette_height: float = 0.35,
    barbette_sides: int = 12,
    cupola_width: float = 1.4,
    cupola_length: float = 1.6,
    cupola_height: float = 0.65,
    front_slope: float = 0.25,
    side_bevel: float = 0.2,
    barrel_count: int = 2,
    barrel_length: float = 1.8,
    barrel_radius: float = 0.10,
    barrel_spacing: float = 0.38,
    barrel_sides: int = 8,
) -> dict[str, bpy.types.Object]:
    """
    Construye una torreta naval low-poly estilizada/arcade con jerarquía de 3 niveles:
    1. Root (Barbette): Cilindro de 12-16 lados con origen en (0, 0, 0) base inferior.
    2. Hijo (Turret_Cupola): Casamata blindada facetada con origen en (0, 0, barbette_height).
    3. Nietos (Barrel_01..N): Cañones de 8 lados independientes con origen en los muñones
       y Empties 'muzzle_01..N' en la punta mirando hacia -Y (Proa).
    """
    mat_weapons = bpy.data.materials.get("M_Atlas_Weapons") or bpy.data.materials.new(name="M_Atlas_Weapons")

    # --- NIVEL 1: BARBETA (Raíz fija al slot) ---
    barb_mesh = bpy.data.meshes.new(f"{module_name}_barbette_mesh")
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        cap_tris=False,
        segments=barbette_sides,
        radius1=barbette_radius,
        radius2=barbette_radius,
        depth=barbette_height,
        matrix=Matrix.Translation((0.0, 0.0, barbette_height * 0.5)),
    )
    bm.to_mesh(barb_mesh)
    bm.free()
    barb_mesh.materials.append(mat_weapons)

    barb_obj = bpy.data.objects.new(module_name, barb_mesh)
    bpy.context.collection.objects.link(barb_obj)

    # --- NIVEL 2: CÚPULA / TURRET HEAD (Gira en Z en Blender / Y en Godot) ---
    cupola_mesh = bpy.data.meshes.new(f"{module_name}_cupola_mesh")
    bm = bmesh.new()

    hw = cupola_width * 0.5
    hl = cupola_length * 0.5
    h = cupola_height

    v_fl = bm.verts.new((-hw + side_bevel, -hl, 0.0))
    v_fr = bm.verts.new((hw - side_bevel, -hl, 0.0))
    v_ml = bm.verts.new((-hw, -hl + side_bevel, 0.0))
    v_mr = bm.verts.new((hw, -hl + side_bevel, 0.0))
    v_bl = bm.verts.new((-hw + side_bevel * 0.5, hl, 0.0))
    v_br = bm.verts.new((hw - side_bevel * 0.5, hl, 0.0))

    v_fl_t = bm.verts.new((-hw + side_bevel, -hl + front_slope, h))
    v_fr_t = bm.verts.new((hw - side_bevel, -hl + front_slope, h))
    v_ml_t = bm.verts.new((-hw + 0.06, -hl + side_bevel + front_slope * 0.5, h))
    v_mr_t = bm.verts.new((hw - 0.06, -hl + side_bevel + front_slope * 0.5, h))
    v_bl_t = bm.verts.new((-hw + side_bevel * 0.5, hl - 0.1, h * 0.92))
    v_br_t = bm.verts.new((hw - side_bevel * 0.5, hl - 0.1, h * 0.92))

    bm.faces.new((v_fl, v_fr, v_mr, v_br, v_bl, v_ml))
    bm.faces.new((v_fl_t, v_ml_t, v_bl_t, v_br_t, v_mr_t, v_fr_t))
    bm.faces.new((v_fl, v_fr, v_fr_t, v_fl_t))
    bm.faces.new((v_fr, v_mr, v_mr_t, v_fr_t))
    bm.faces.new((v_mr, v_br, v_br_t, v_mr_t))
    bm.faces.new((v_br, v_bl, v_bl_t, v_br_t))
    bm.faces.new((v_bl, v_ml, v_ml_t, v_bl_t))
    bm.faces.new((v_ml, v_fl, v_fl_t, v_ml_t))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(cupola_mesh)
    bm.free()
    cupola_mesh.materials.append(mat_weapons)

    cupola_obj = bpy.data.objects.new("Turret_Cupola", cupola_mesh)
    cupola_obj.location = Vector((0.0, 0.0, barbette_height))
    bpy.context.collection.objects.link(cupola_obj)
    cupola_obj.parent = barb_obj

    # --- NIVEL 3: CAÑONES INDEPENDIENTES (Barrel_01..N) + MUZZLES ---
    barrels = []
    muzzles = []
    trunnion_y = -hl + front_slope * 0.5
    trunnion_z = h * 0.55

    start_x = -0.5 * (barrel_count - 1) * barrel_spacing

    for i in range(barrel_count):
        idx = i + 1
        bx = start_x + i * barrel_spacing

        b_mesh = bpy.data.meshes.new(f"{module_name}_barrel_{idx:02d}_mesh")
        bm = bmesh.new()
        rot_x = Matrix.Rotation(math.radians(90.0), 4, "X")
        trans_y = Matrix.Translation((0.0, -barrel_length * 0.5, 0.0))
        bmesh.ops.create_cone(
            bm,
            cap_ends=True,
            cap_tris=False,
            segments=barrel_sides,
            radius1=barrel_radius * 0.82,
            radius2=barrel_radius * 1.15,
            depth=barrel_length,
            matrix=trans_y @ rot_x,
        )
        bm.to_mesh(b_mesh)
        bm.free()
        b_mesh.materials.append(mat_weapons)

        barrel_obj = bpy.data.objects.new(f"Barrel_{idx:02d}", b_mesh)
        barrel_obj.location = Vector((bx, trunnion_y, trunnion_z))
        bpy.context.collection.objects.link(barrel_obj)
        barrel_obj.parent = cupola_obj
        barrels.append(barrel_obj)

        muzzle_obj = create_empty_socket(
            name=f"muzzle_{idx:02d}",
            location=(0.0, -barrel_length, 0.0),
            parent=barrel_obj,
            size=0.2,
        )
        muzzles.append(muzzle_obj)

    return {
        "root": barb_obj,
        "cupola": cupola_obj,
        "barrels": barrels,
        "muzzles": muzzles,
    }


def build_funnel_module(
    module_name: str,
    width_x: float = 0.9,
    length_y: float = 1.4,
    height_z: float = 1.8,
    rake_offset_y: float = 0.35,
    cap_height_ratio: float = 0.2,
    sides: int = 12,
) -> bpy.types.Object:
    """
    Construye una chimenea/turbina naval (SS_Engine_*) de sección ovalada (12-16 lados),
    inclinada hacia popa (+Y) con banda superior para el capuchón y tapa superior de rejilla.
    """
    mat_super = bpy.data.materials.get("M_Atlas_Superstructure") or bpy.data.materials.new(name="M_Atlas_Superstructure")
    mesh = bpy.data.meshes.new(f"{module_name}_mesh")
    bm = bmesh.new()

    rx = width_x * 0.5
    ry = length_y * 0.5
    z_cap = height_z * (1.0 - cap_height_ratio)

    rings_z = [0.0, z_cap, height_z]
    rings_y_shift = [0.0, rake_offset_y * (1.0 - cap_height_ratio), rake_offset_y]

    ring_verts = []
    for z, y_shift in zip(rings_z, rings_y_shift):
        verts = []
        for s in range(sides):
            angle = (2.0 * math.pi * s) / sides
            vx = math.cos(angle) * rx
            vy = math.sin(angle) * ry + y_shift
            verts.append(bm.verts.new((vx, vy, z)))
        ring_verts.append(verts)

    for r in range(2):
        lower = ring_verts[r]
        upper = ring_verts[r + 1]
        for s in range(sides):
            s_next = (s + 1) % sides
            bm.faces.new((lower[s], lower[s_next], upper[s_next], upper[s]))

    bm.faces.new(reversed(ring_verts[0]))
    bm.faces.new(ring_verts[2])

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.append(mat_super)

    obj = bpy.data.objects.new(module_name, mesh)
    bpy.context.collection.objects.link(obj)
    return obj


def build_stepped_deckhouse(
    module_name: str,
    tiers: list[dict],
    sub_slots: list[dict] | None = None,
) -> bpy.types.Object:
    """
    Construye un puente (SS_Bridge_*) o plataforma de soporte (SS_Support_*) escalonada
    con soporte para sub-slots hijos (ej. 'Artilleria Frontal', 'Radar Techo', 'AA Babor').
    """
    mat_super = bpy.data.materials.get("M_Atlas_Superstructure") or bpy.data.materials.new(name="M_Atlas_Superstructure")
    mesh = bpy.data.meshes.new(f"{module_name}_mesh")
    bm = bmesh.new()

    curr_z = 0.0
    for tier in tiers:
        hw = tier["width"] * 0.5
        hl = tier["length"] * 0.5
        h = tier["height"]
        oy = tier.get("offset_y", 0.0)
        chamfer = min(tier.get("front_chamfer", 0.25), hw * 0.8, hl * 0.8)

        pts_2d = [
            (-hw + chamfer, -hl + oy),
            (hw - chamfer, -hl + oy),
            (hw, -hl + chamfer + oy),
            (hw, hl + oy),
            (-hw, hl + oy),
            (-hw, -hl + chamfer + oy),
        ]
        bot_v = [bm.verts.new((x, y, curr_z)) for x, y in pts_2d]
        top_v = [bm.verts.new((x, y, curr_z + h)) for x, y in pts_2d]

        bm.faces.new(reversed(bot_v))
        bm.faces.new(top_v)
        n = len(pts_2d)
        for i in range(n):
            i_next = (i + 1) % n
            bm.faces.new((bot_v[i], bot_v[i_next], top_v[i_next], top_v[i]))

        curr_z += h

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.append(mat_super)

    obj = bpy.data.objects.new(module_name, mesh)
    bpy.context.collection.objects.link(obj)

    if sub_slots:
        for sp in sub_slots:
            create_empty_socket(
                f"slot_{sp['slot_id']}",
                sp.get("location", (0.0, 0.0, curr_z)),
                parent=obj,
                rotation_z_deg=sp.get("rotation_z_deg", 0.0),
            )

    return obj
