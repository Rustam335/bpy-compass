# Python & Math Utilities

Matrix multiplication operator change (* to @), keyword-only arguments, Python version upgrades (3.11 in 4.1), mathutils buffer protocol changes, enum ID properties, bpy.app.version_char removal, color space conversion functions, context logging, file path iteration, noise module enumerator changes

## Matrix Multiplication Operator (2.80+)

`*` no longer performs matrix/vector/quaternion multiplication — it now means element-wise multiplication. Use `@` (PEP 465) for all mathutils multiplication. [^5xahsousk3]

| 2.7x (broken in 2.80) | 2.8x+ (correct) |
|---|---|
| `result = mat * vec` | `result = mat @ vec` |
| `world_co = obj.matrix_world * vert.co` | `world_co = obj.matrix_world @ vert.co` |

Applies to: `Vector * Vector`, `Quaternion * Vector`, `Matrix * Vector`, `Vector * Matrix`, `Matrix * Matrix`. [^j2gxjlzqkj]

Using the old `*` syntax in 2.80+ raises: `TypeError: Element-wise multiplication: not supported between 'xxx' and 'yyy' types` [^zu37iojtiu]

**In-place change (2.80):** `mat_a *= mat_b` previously created a new matrix (old `mat_a` was unchanged); now it mutates `mat_a` in place. Scripts that passed a matrix as a function argument and relied on `*=` not modifying it must be updated. [^znz2i2f4jf]

## Keyword-Only Arguments (2.80+)

All optional arguments to bpy functions must be passed as keywords; positional passing is no longer allowed. [^ohkziuf6y7]

```python
# 2.7x — broken in 2.80+
context.scene.frame_set(10, 0.25)
noise.noise(position, noise.types.BLENDER)

# 2.8x+
context.scene.frame_set(10, subframe=0.25)
noise.noise(position, noise_basis='BLENDER')
```

## Python Version (4.1+)

Blender 4.1 upgraded the embedded Python interpreter to **version 3.11**, matching the VFX Platform 2024 standard. [^m2oyupocv3]

## Enum ID Properties (4.1+)

Integer custom properties now support enum items. Enum items are set via `id_properties_ui(...).update(items=[...])` or the `rna_idprop_ui_create()` convenience wrapper. Properties with enum items render as a dropdown in the UI. Editing enum items through the UI is not yet supported. [^k2uz42hkhy]

```python
my_object["my_prop"] = 2
ui_data = my_object.id_properties_ui("my_prop")
ui_data.update(items=[
    ("TOMATOES", "Tomatoes", "Solanum lycopersicum"),
    ("CUCUMBERS", "Cucumbers", "Cucumis sativus"),
    ("RADISHES", "Radishes", "Raphanus raphanistrum"),
])
```

## mathutils Buffer Protocol (5.0+)

Native buffer protocol support was added to `mathutils` types in 5.0. [^lf67a3wadz] This has two important consequences:

- `Vector` (and similar types) now expose a `float32` underlying type, previously `float64`.
- Buffers are now **non-contiguous**. Previously, passing a matrix to NumPy produced a contiguous buffer automatically; now it does not. Scripts that rely on contiguous NumPy arrays from mathutils types must explicitly call `.copy()` or `np.ascontiguousarray()`.

## Working Color Space Conversion (5.0+)

In 5.0 the scene linear colorspace may differ from Linear Rec.709 (due to the new Working Space option). To produce color-space-stable output: [^55g4vgxdr7]

- Exporters: convert colors to Linear Rec.709 via `mathutils.Color.from_scene_linear_to_rec709_linear`.
- Importers: convert from Linear Rec.709 to scene linear via `mathutils.Color.from_rec709_linear_to_scene_linear`.
- If the file format supports color-space metadata, use `bpy.data.colorspace.working_space_interop_id`. Common values: `lin_rec709_scene`, `lin_rec2020_scene`, `lin_ap1_scene` (ACEScg).

## Context Logging (5.0+)

`logging_set(True)` on the `with` target of a `context.temp_override(...)` block logs which context members are accessed — useful for debugging overrides. [^hgrcldbbvo]

```python
with context.temp_override(selected_objects=my_objects) as override:
    override.logging_set(True)
    bpy.ops.object.delete()
```

Command-line global logging uses the `context` category (replaces the old `bpy.context` category):

```
./blender --log-level trace --log "context"
```

## File Path Iteration (5.0+)

`bpy.data.file_path_foreach(callback)` iterates all file paths stored in the blend file. The callback receives each path and can return a new string to replace it. [^clufulmvuc]

## mathutils Additions (5.0+)

`mathutils.geometry.intersect_point_line_segment` — like `intersect_point_line` but clamps results to the line-segment endpoints rather than the infinite line. [^dgw4nhi26e]

[^5xahsousk3]: "Matrix multiplication previously used `*`, scripts should now use `@` for multiplication (per PEP 465" (Blender 2.80: Python API Changes - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/2.80/python_api/#:~:text=Matrix%20multiplication%20previously%20used,multiplication%20(per%20PEP%20465)

[^j2gxjlzqkj]: "This applies to: - `Vector * Vector` - `Quaternion * Vector` - `Matrix * Vector` - `Vector * Matrix` - `Matrix * Matrix" (Blender 2.80: Python API Changes - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/2.80/python_api/#:~:text=This%20applies%20to%3A%20Vector,Vector%20Matrix%20Matrix%20Matrix)

[^zu37iojtiu]: "TypeError: Element-wise multiplication: not supported between 'xxx' and 'yyy' types" (Blender 2.80: Python API Changes - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/2.80/python_api/#:~:text=TypeError%3A%20Element%2Dwise%20multiplication%3A%20not%20supported%20between%20'xxx'%20and%20'yyy'%20types)

[^znz2i2f4jf]: "Noting this since it could be a breaking change for scripts that relied on it creating a new matrix, especially if in cases where a matrix is passed as a function argument and changed to it aren't expected" (Blender 2.80: Python API Changes - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/2.80/python_api/#:~:text=Noting%20this%20since%20it,to%20it%20aren't%20expected)

[^ohkziuf6y7]: "All optional arguments must be given as keywords and cannot be passed by position:" (Blender 2.80: Python API Changes - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/2.80/python_api/#:~:text=All%20optional%20arguments%20must,be%20passed%20by%20position%3A)

[^m2oyupocv3]: "Python has been upgraded to version 3.11, matching the VFX platform 2024" (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/4.1/python_api/#:~:text=Python%20has%20been%20upgraded,the%20VFX%20platform%202024)

[^k2uz42hkhy]: "There is no support yet for editing enum items through the UI (see commit message for technical reasons)." (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/4.1/python_api/#:~:text=There%20is%20no%20support,message%20for%20technical%20reasons).)

[^lf67a3wadz]: "Native buffer protocol support was added for `mathutils` types" (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/5.0/python_api/#:~:text=Native%20buffer%20protocol%20support%20was%20added%20for%20mathutils%20types)

[^55g4vgxdr7]: "To get the same colors regardless of the working space, exporters can convert material, light and other colors to Linear Rec.709" (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/5.0/python_api/#:~:text=To%20get%20the%20same,colors%20to%20Linear%20Rec.709)

[^hgrcldbbvo]: "Add the ability to log context members by calling `logging_set(True)` on the “with” target of a temporary override." (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/5.0/python_api/#:~:text=Add%20the%20ability%20to,of%20a%20temporary%20override.)

[^clufulmvuc]: "The callback function can return a new path, which will replace the visited path" (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/5.0/python_api/#:~:text=The%20callback%20function%20can%20return%20a%20new%20path%2C%20which%20will%20replace%20the%20visited%20path)

[^dgw4nhi26e]: "Add `mathutils.geometry.intersect_point_line_segment` function, similar to `intersect_point_line` but clamps at the line-segment end-points" (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/5.0/python_api/#:~:text=Add%20mathutils.geometry.intersect_point_line_segment%20function%2C%20similar,at%20the%20line%2Dsegment%20end%2Dpoints)
