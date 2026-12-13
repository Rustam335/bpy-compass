# Render Engines, Import/Export Operators

Render engine identifier strings (BLENDER_EEVEE, BLENDER_EEVEE_NEXT), render pass and settings renames, light shadow property changes, OBJ/PLY import/export operator replacements (4.0 C++ switch), option name changes (use_selection → export_selected_objects), filepath renames

## Render Engine Identifier: `bpy.context.scene.render.engine`

The Eevee engine identifier has changed twice across major versions:

| Blender version | Correct identifier string |
|---|---|
| ≤ 4.1 | `"BLENDER_EEVEE"` |
| 4.2 – 4.5 (incl. 4.2 LTS) | `"BLENDER_EEVEE_NEXT"` |
| 5.0+ | `"BLENDER_EEVEE"` |

Assigning `"BLENDER_EEVEE"` in 4.2–4.5 raises a `TypeError` [^6wzzw6udhs]. Assigning `"BLENDER_EEVEE_NEXT"` in 5.0+ is similarly invalid [^tns7cl2o6w].

Scripts that must run across the 4.2 LTS → 5.0 boundary should branch on `bpy.app.version`:

```python
import bpy
if bpy.app.version >= (5, 0, 0):
    bpy.context.scene.render.engine = "BLENDER_EEVEE"
else:
    bpy.context.scene.render.engine = "BLENDER_EEVEE_NEXT"
```

## Light Shadow Property (4.2)

In 4.2, shadow casting was de-duplicated between Cycles and EEVEE. The Cycles-specific property moved to a shared property on the light object [^5a7w4ytl23]:

- **Old (≤ 4.1):** `light.cycles.cast_shadow = False`
- **New (4.2+):** `light.use_shadow = False`

Motion blur settings likewise moved from `scene.cycles` / `scene.eevee` to `scene.render` in 4.2 [^vvwvmucgxa].

## OBJ Import/Export Operators (4.0)

The Python-based OBJ add-on was removed in 4.0 and replaced by a C++ implementation. Both the operator names **and** parameter names changed [^h2jsxc6zuv][^pn2thmz3vo]:

### Import

- **Old (≤ 3.6):** `bpy.ops.import_scene.obj(filepath="model.obj")`
- **New (4.0+):** `bpy.ops.wm.obj_import(filepath="model.obj")`

### Export

- **Old (≤ 3.6):** `bpy.ops.export_scene.obj(filepath="out.obj", use_selection=True)`
- **New (4.0+):** `bpy.ops.wm.obj_export(filepath="out.obj", export_selected_objects=True)`

Key option rename: `use_selection` → `export_selected_objects` [^opxqubnjtz].

## PLY Import/Export Operators (4.0)

PLY operators followed the same C++ migration pattern in 4.0:

- **Old:** `bpy.ops.import_mesh.ply(...)` / `bpy.ops.export_mesh.ply(...)`
- **New:** `bpy.ops.wm.ply_import(...)` / `bpy.ops.wm.ply_export(...)`

[^6wzzw6udhs]: "Assigning 'BLENDER_EEVEE' raises TypeError in 4.2–4.5" (apiChange-render-engine-eevee-next, line 7)

[^tns7cl2o6w]: "In 5.0 the EEVEE identifier reverted from BLENDER_EEVEE_NEXT to BLENDER_EEVEE" (apiChange-render-engine-eevee-50, line 7)

[^5a7w4ytl23]: "Shadow casting was de-duplicated between Cycles and EEVEE in 4.2: light.cycles.cast_shadow moved to light.use_shadow" (apiChange-light-cycles-cast-shadow, line 7)

[^vvwvmucgxa]: "Motion blur settings likewise moved from scene.cycles / scene.eevee to scene.render" (apiChange-light-cycles-cast-shadow, line 7)

[^h2jsxc6zuv]: "The Python OBJ add-on was removed in 4.0 after the C++ exporter shipped in 3.x. Use bpy.ops.wm.obj_export; the option names differ (e.g. export_selected_objects instead of use_selection" (apiChange-export-scene-obj, line 7)

[^pn2thmz3vo]: "Use bpy.ops.wm.obj_export; the option names differ (e.g. export_selected_objects instead of use_selection" (apiChange-export-scene-obj, line 7)

[^opxqubnjtz]: "export_selected_objects instead of use_selection" (apiChange-export-scene-obj, line 7)
