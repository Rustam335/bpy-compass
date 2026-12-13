# Material Properties & Node Group API

blend_method→surface_render_method in 4.2; OPAQUE/BLEND/HASHED/CLIP→DITHERED/BLENDED. NodeTree.inputs.new/outputs.new removed in 4.0; use NodeTree.interface.new_socket. bpy_extras.node_shader_utils replaces cycles_shader_compat for Principled BSDF shader import/export.

## `blend_method` → `surface_render_method` (removed in 4.2)

EEVEE Next (Blender 4.2) replaced `bpy.types.Material.blend_method` with `bpy.types.Material.surface_render_method` [^wy4aeadcii]. The old enum values `'OPAQUE'`, `'BLEND'`, `'HASHED'`, and `'CLIP'` are gone; the new property accepts only `'DITHERED'` or `'BLENDED'` [^wy4aeadcii].

Two companion properties were also renamed [^xfkae4ehfi]:

| Old (≤ 4.1) | New (4.2+) |
|---|---|
| `mat.blend_method` | `mat.surface_render_method` |
| `mat.show_transparent_back` | `mat.use_transparency_overlap` |
| `mat.use_screen_refraction` | `mat.use_raytrace_refraction` |

**Before (≤ 4.1):**
```python
mat.blend_method = "BLEND"
mat.show_transparent_back = False
```

**After (4.2+):**
```python
mat.surface_render_method = "BLENDED"
mat.use_transparency_overlap = False
```

---

## `NodeTree.inputs.new` / `outputs.new` removed in 4.0

`NodeTree.inputs.new`, `NodeTree.outputs.new`, `remove`, and `move` were removed in Blender 4.0 [^empuw2ssxq]. All node group socket management now goes through `NodeTree.interface` [^cidh52msud].

`socket_type` must be a **base** socket type name (e.g. `NodeSocketFloat`), not a subtype like `NodeSocketFloatFactor` [^jkx4spkh4i].

**Before (≤ 3.6):**
```python
group.inputs.new("NodeSocketFloat", "Scale")
group.outputs.new("NodeSocketGeometry", "Geometry")
```

**After (4.0+):**
```python
group.interface.new_socket(name="Scale", in_out="INPUT", socket_type="NodeSocketFloat")
group.interface.new_socket(name="Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry")
```

The `in_out` parameter takes `"INPUT"` or `"OUTPUT"` to specify socket direction [^75t4zdswld].

---

## `bpy_extras.node_shader_utils` (replaces `cycles_shader_compat`, since 2.80)

`bpy_extras.node_shader_utils` was added in Blender 2.80 to replace the old `cycles_shader_compat` module [^ezgivzlau7]. Key differences [^m6wfkbxmp3]:

- Supports both **import and export** (old system was import-only).
- Based on **Principled BSDF** rather than a custom shader setup; materials not using Principled BSDF are ignored during export and default values are written instead.
- Uses accessor-based lazy node/link creation — nodes are only added when first written.
- Write-checking prevents accidental modification when exporting (use `is_readonly=True`).

**Import example (2.80+):**
```python
from bpy_extras.node_shader_utils import PrincipledBSDFWrapper
from bpy_extras.image_utils import load_image

mat = bpy.data.materials.new(name="Material")
mat.use_nodes = True
principled = PrincipledBSDFWrapper(mat, is_readonly=False)
principled.base_color = (0.8, 0.8, 0.5)
principled.specular_texture.image = load_image("/path/to/image.png")
```

**Export example (2.80+):**
```python
principled = PrincipledBSDFWrapper(mat, is_readonly=True)
base_color = principled.base_color
specular_texture = principled.specular_texture
if specular_texture and specular_texture.image:
    specular_texture_filepath = principled.specular_texture.image.filepath
```

For full examples, see bundled add-ons such as the OBJ and FBX importers/exporters [^3fcfemjj3q].

For Principled BSDF socket renames (Emission, Specular, Subsurface, etc.) that affect `PrincipledBSDFWrapper` property names, see `materials_shader_nodes/principled_bsdf_sockets`.

[^wy4aeadcii]: "EEVEE Next replaced blend_method ('OPAQUE', 'BLEND', 'HASHED', 'CLIP') with surface_render_method ('DITHERED' or 'BLENDED" (apiChange-material-blend-method, line 7)

[^xfkae4ehfi]: "show_transparent_back became use_transparency_overlap and use_screen_refraction became use_raytrace_refraction" (apiChange-material-blend-method, line 7)

[^empuw2ssxq]: "inputs.new/outputs.new/remove/move were removed" (apiChange-nodetree-inputs-new, line 7)

[^cidh52msud]: "Node group sockets are managed through NodeTree.interface since 4.0" (apiChange-nodetree-inputs-new, line 7)

[^jkx4spkh4i]: "NodeSocketFloat, not NodeSocketFloatFactor" (apiChange-nodetree-inputs-new, line 7)

[^75t4zdswld]: "group.interface.new_socket(name="Scale", in_out="INPUT", socket_type="NodeSocketFloat") group.interface.new_socket(name="Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry")" (apiChange-nodetree-inputs-new, lines 11-12)

[^ezgivzlau7]: "To ease import and export of such shaders `bpy_extras.node_shader_utils` was added, replacing the earlier `cycles_shader_compat`." (Modules - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/2.80/python_api/modules/#:~:text=To%20ease%20import%20and,replacing%20the%20earlier%20cycles_shader_compat.)

[^m6wfkbxmp3]: "Differences compared to the earlier system" (Modules - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/2.80/python_api/modules/#:~:text=Differences%20compared%20to%20the%20earlier%20system)

[^3fcfemjj3q]: "For a more complex code example, see bundled addons like the OBJ or the FBX importers/exporters" (Modules - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/2.80/python_api/modules/#:~:text=For%20a%20more%20complex,or%20the%20FBX%20importers%2Fexporters)
