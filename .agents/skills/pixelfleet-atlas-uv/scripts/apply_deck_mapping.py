"""
Script de Aplicación Automática de UV Atlas para Cubiertas (Deck) en Blender.
Pixelfleet TD - Skill: pixelfleet-atlas-uv

Uso dentro de Blender:
1. Abre Blender con el modelo del barco / casco seleccionado.
2. Abre este script en la pestaña 'Scripting' de Blender y pulsa 'Run Script' (Alt + P).
   (Si no hay ningún objeto seleccionado, generará automáticamente un casco de prueba 'Ward' x10).
3. El script leerá 'deck.json' y 'atlas_catalog.json', aplicará el material 'M_Atlas_Deck'
   con filtrado 'Closest' (Pixel Art) y mapeará las UVs exactas de las regiones guardadas.
"""

import os
import sys
import json
import math
import bpy
import bmesh
from mathutils import Vector

# Asegurar import de uv_atlas_mapper
SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.append(SCRIPT_DIR)

from uv_atlas_mapper import (
    load_atlas_catalog,
    ensure_atlas_material,
    map_faces_to_atlas_region,
    pixel_rect_to_uv_bounds
)

RESOURCES_DIR = os.path.abspath(os.path.join(SCRIPT_DIR, "../resources"))
CATALOG_PATH = os.path.join(RESOURCES_DIR, "atlas_catalog.json")
DECK_SPEC_PATH = os.path.join(RESOURCES_DIR, "deck.json")


def get_or_create_test_hull() -> bpy.types.Object:
    """Retorna el objeto activo o genera un casco de prueba si la escena está vacía."""
    obj = bpy.context.active_object
    if obj and obj.type == "MESH":
        return obj

    # Buscar cualquier malla en la escena
    for o in bpy.context.scene.objects:
        if o.type == "MESH":
            bpy.context.view_layer.objects.active = o
            return o

    # Intentar importar constructor de cascos
    try:
        builder_dir = os.path.abspath(os.path.join(SCRIPT_DIR, "../../ww2-ship-module-builder/scripts"))
        if builder_dir not in sys.path:
            sys.path.append(builder_dir)
        from naval_primitives import build_hull_module
        print("[apply_deck] Creando casco de prueba 'hull_test_deck'...")
        return build_hull_module("hull_test_deck", size_u=20, hull_width=2.5, deck_height=0.5)
    except Exception as e:
        print(f"[apply_deck] Creando plano base simple: {e}")
        bpy.ops.mesh.primitive_plane_add(size=4.0, location=(0, 0, 0.5))
        return bpy.context.active_object


def apply_deck_uv_mapping(
    obj: bpy.types.Object,
    default_region: str = "deck_metal_plain",
    use_random_subblocks: bool = True
) -> dict:
    """
    Aplica el mapeo UV de cubierta sobre las caras superiores (Z = deck_height)
    o sobre las caras con material_index == 1 (M_Atlas_Deck).
    """
    print(f"\n=======================================================")
    print(f"🚢 Pixelfleet UV Mapper - Aplicando Deck Atlas a '{obj.name}'")
    print(f"=======================================================")

    if not os.path.exists(CATALOG_PATH):
        raise FileNotFoundError(f"No se encontró el catálogo: {CATALOG_PATH}")

    catalog = load_atlas_catalog(CATALOG_PATH)

    # Cargar spec directa de deck.json si existe para obtener información detallada
    deck_spec = {}
    if os.path.exists(DECK_SPEC_PATH):
        with open(DECK_SPEC_PATH, "r", encoding="utf-8") as f:
            deck_spec = json.load(f)
            print(f"📄 'deck.json' cargado con {len(deck_spec.get('regions', []))} regiones definidas:")
            for reg in deck_spec.get("regions", []):
                print(f"   - [{reg.get('category', 'deck')}] {reg['id']}: {reg['w']}x{reg['h']} px (offset X:{reg['x']}, Y:{reg['y']})")

    # Asegurar que el material 'M_Atlas_Deck' exista y esté en slot 1
    project_root = os.path.abspath(os.path.join(SCRIPT_DIR, "../../../.."))
    deck_mat = ensure_atlas_material("deck", catalog, project_root)

    # Identificar caras de cubierta
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bm.faces.ensure_lookup_table()

    deck_faces = []
    up_vector = Vector((0.0, 0.0, 1.0))

    for face in bm.faces:
        is_facing_up = face.normal.dot(up_vector) > 0.8
        is_deck_slot = (face.material_index == 1) or (len(obj.data.materials) <= 1 and is_facing_up)
        if is_facing_up and is_deck_slot:
            deck_faces.append(face.index)

    bm.free()

    if not deck_faces:
        print("⚠️ No se encontraron caras horizontales superiores para la cubierta.")
        return {"success": False, "error": "No deck faces found"}

    print(f"🔍 Identificadas {len(deck_faces)} caras pertenecientes a la cubierta principal.")

    # Mapear las caras de cubierta a la región seleccionada
    target_region = default_region
    if target_region not in catalog["atlases"]["deck"]["regions"]:
        # Fallback a la primera región disponible
        target_region = list(catalog["atlases"]["deck"]["regions"].keys())[0]

    print(f"🎨 Proyectando caras a la región: '{target_region}'...")

    map_faces_to_atlas_region(
        obj=obj,
        face_indices=deck_faces,
        atlas_key="deck",
        region_name=target_region,
        catalog=catalog,
        randomize_subblocks=use_random_subblocks,
        project_root=project_root
    )

    # Asegurar orden estricto de materiales si es un Casco (Slot 0 = Hull, Slot 1 = Deck)
    materials = [m.name for m in obj.data.materials if m]
    print(f"📦 Ranuras de material actuales: {materials}")

    report = {
        "success": True,
        "object_name": obj.name,
        "mapped_faces_count": len(deck_faces),
        "target_region": target_region,
        "spec_regions_count": len(deck_spec.get("regions", [])),
        "material": deck_mat.name,
    }

    print(f"✅ Mapeo completado exitosamente para '{obj.name}'!")
    print(f"=======================================================\n")
    return report


if __name__ == "__main__":
    target_obj = get_or_create_test_hull()
    apply_deck_uv_mapping(target_obj, default_region="deck_metal_plain", use_random_subblocks=True)
