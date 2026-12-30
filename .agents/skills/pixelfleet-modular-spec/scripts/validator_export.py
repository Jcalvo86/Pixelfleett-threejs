"""
Utilidades de validación, extracción de Slots para Godot (.tres) y exportación modular (.GLB)
para Pixelfleet TD. Se ejecuta dentro de Blender (bpy).
"""

import os
import bpy
from mathutils import Vector

STANDARD_MATERIALS = {
    "M_Atlas_Hull",
    "M_Atlas_Deck",
    "M_Atlas_Superstructure",
    "M_Atlas_Rails",
    "M_Atlas_Weapons",
    "M_Atlas_Objects",
}


def blender_to_godot_coords(loc_blender: Vector) -> tuple[float, float, float]:
    """
    Convierte una posición (X, Y, Z) de Blender al espacio (X, Y, Z) de Godot (glTF +Y Up):
    - X_godot = X_blender (Positivo = Babor, Negativo = Estribor)
    - Y_godot = Z_blender (Altura sobre origen)
    - Z_godot = -Y_blender (Positivo = Proa, Negativo = Popa)
    """
    return (
        round(loc_blender.x, 4),
        round(loc_blender.z, 4),
        round(-loc_blender.y, 4),
    )


def extract_installed_slots_for_godot(root_obj_name: str) -> list[dict]:
    """
    Extrae todos los Empties de tipo 'slot_*' hijos de un Casco o Superestructura
    y devuelve sus posiciones y rotaciones ya convertidas al sistema de Godot (.tres).
    """
    root = bpy.data.objects.get(root_obj_name)
    if not root:
        return []

    slots = []
    for child in root.children:
        if child.type == "EMPTY" and child.name.lower().startswith("slot_"):
            gx, gy, gz = blender_to_godot_coords(child.location)
            # Rotación alrededor del eje vertical (Z en Blender -> Y en Godot)
            rot_y_deg = round(-child.rotation_euler.z * (180.0 / 3.141592653589793), 2) % 360.0
            slots.append({
                "slot_id": child.name[5:],  # Quita el prefijo 'slot_'
                "position": [gx, gy, gz],
                "rotation": [0, rot_y_deg, 0] if abs(rot_y_deg) > 0.01 else [0, 0, 0],
            })
    return slots


def validate_module(root_obj_name: str, category: str = "generic") -> list[str]:
    """
    Valida que un módulo cumpla las reglas de Pixelfleet TD antes de exportar:
    - Escala (1, 1, 1) en raíz e hijos.
    - Materiales dentro del estándar de nombres.
    - Si es 'hull', verifica que tenga 2 materiales: Surface 0 (Hull) y Surface 1 (Deck).
    - Si es 'weapon' / 'turret', verifica jerarquía de 3 niveles (Root -> Cupola -> Barrels -> muzzles).
    """
    issues = []
    root = bpy.data.objects.get(root_obj_name)
    if not root:
        return [f"ERROR: No existe el objeto raíz '{root_obj_name}'."]

    objs = [root] + list(root.children_recursive)
    for obj in objs:
        if (obj.scale - Vector((1.0, 1.0, 1.0))).length > 1e-4:
            issues.append(
                f"WARN: '{obj.name}' tiene escala no aplicada {tuple(round(s, 3) for s in obj.scale)}."
            )

        if obj.type == "MESH":
            if not obj.data.materials:
                issues.append(f"WARN: Malla '{obj.name}' no tiene materiales asignados.")
            for mat in obj.data.materials:
                if mat and mat.name not in STANDARD_MATERIALS:
                    issues.append(
                        f"WARN: Material '{mat.name}' en '{obj.name}' no está en STANDARD_MATERIALS."
                    )

    if category == "hull" and root.type == "MESH":
        mat_names = [m.name if m else "" for m in root.data.materials]
        if len(mat_names) < 2 or mat_names[0] != "M_Atlas_Hull" or mat_names[1] != "M_Atlas_Deck":
            issues.append(
                f"WARN: El casco '{root.name}' debe tener Surface 0 = 'M_Atlas_Hull' y Surface 1 = 'M_Atlas_Deck' "
                f"(actual: {mat_names})."
            )

    if category == "weapon" or "turret" in root_obj_name.lower() or "weapon" in root_obj_name.lower():
        cupolas = [c for c in root.children if "cupola" in c.name.lower() or "head" in c.name.lower()]
        if not cupolas:
            issues.append(
                f"ERROR: Arma '{root_obj_name}' no tiene hijo 'Turret_Cupola' (nivel 2)."
            )
        else:
            cupola = cupolas[0]
            barrels = [b for b in cupola.children if "barrel" in b.name.lower()]
            if not barrels:
                issues.append(
                    f"ERROR: '{cupola.name}' no tiene cañones hijos 'Barrel_XX' (nivel 3)."
                )
            for barrel in barrels:
                muzzles = [
                    m for m in barrel.children
                    if m.type == "EMPTY" and "muzzle" in m.name.lower()
                ]
                if not muzzles:
                    issues.append(
                        f"WARN: Cañón '{barrel.name}' no tiene Empty hijo 'muzzle_XX'."
                    )

    return issues


def export_module_glb(root_obj_name: str, export_filepath: str, category: str = "generic") -> dict:
    """
    Exporta un módulo individual a .GLB listo para Godot 4.x:
    - Centra temporalmente el objeto raíz en (0, 0, 0) y rotación (0, 0, 0).
    - Exporta únicamente los nombres de materiales sin incrustar texturas PNG ('NONE').
    - Extrae las coordenadas de slots hijos en formato Godot (.tres).
    """
    root = bpy.data.objects.get(root_obj_name)
    if not root:
        raise ValueError(f"Objeto raíz '{root_obj_name}' no encontrado.")

    os.makedirs(os.path.dirname(export_filepath), exist_ok=True)

    orig_loc = root.location.copy()
    orig_rot = root.rotation_euler.copy()

    try:
        root.location = Vector((0.0, 0.0, 0.0))
        root.rotation_euler = (0.0, 0.0, 0.0)

        bpy.ops.object.select_all(action="DESELECT")
        root.select_set(True)
        for child in root.children_recursive:
            child.select_set(True)
        bpy.context.view_layer.objects.active = root

        bpy.ops.export_scene.gltf(
            filepath=export_filepath,
            export_format="GLB",
            use_selection=True,
            export_yup=True,
            export_apply=True,
            export_materials="EXPORT",
            export_image_format="NONE",
            export_cameras=False,
            export_lights=False,
        )
    finally:
        root.location = orig_loc
        root.rotation_euler = orig_rot

    return {
        "module": root_obj_name,
        "exported_to": export_filepath,
        "godot_slots": extract_installed_slots_for_godot(root_obj_name),
        "validation_issues": validate_module(root_obj_name, category),
    }
