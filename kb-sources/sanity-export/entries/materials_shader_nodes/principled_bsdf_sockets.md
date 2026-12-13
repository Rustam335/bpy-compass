# Principled BSDF Socket Changes

Blender 4.0 socket renames: Emission→Emission Color, Specular→Specular IOR Level, Subsurface→Subsurface Weight, Transmission→Transmission Weight, Sheen/Coat→*Weight; Subsurface Color removed; Specular Tint float→color. Practical setup of Emission/Emission Strength sockets and EEVEE bloom.

All Principled BSDF socket renames took effect in **Blender 4.0**. Scripts using the old names raise `KeyError` in 4.0 and later.

## Socket renames in 4.0

| Old name (≤ 3.6) | New name (4.0+) | Notes |
|---|---|---|
| `Emission` | `Emission Color` | `inputs["Emission"]` raises `KeyError` in 4.0+ [^7yx6zhucd5] |
| `Specular` | `Specular IOR Level` | [^hvbc7vjhcc] |
| `Subsurface` | `Subsurface Weight` | [^hvbc7vjhcc] |
| `Transmission` | `Transmission Weight` | [^hvbc7vjhcc] |
| `Sheen` | `Sheen Weight` | [^hvbc7vjhcc] |
| `Coat` | `Coat Weight` | [^hvbc7vjhcc] |
| `Specular Tint` | `Specular Tint` (type changed: float → color) | [^js7vopc3bi] |
| `Subsurface Color` | **removed** — use `Base Color` instead | [^dxgribt2l6] |

`Emission Strength` was not renamed and works in all versions [^bqrmpviygi].

## Migration examples

**Emission (before 4.0):**
```python
bsdf.inputs["Emission"].default_value = (1.0, 0.4, 0.05, 1)
bsdf.inputs["Emission Strength"].default_value = 8.0
```

**Emission (4.0+):**
```python
bsdf.inputs["Emission Color"].default_value = (1, 0.5, 0, 1)
bsdf.inputs["Emission Strength"].default_value = 5.0
```

**Specular / Transmission (before 4.0):**
```python
bsdf.inputs["Specular"].default_value = 0.5
bsdf.inputs["Transmission"].default_value = 1.0
```

**Specular / Transmission (4.0+):**
```python
bsdf.inputs["Specular IOR Level"].default_value = 0.5
bsdf.inputs["Transmission Weight"].default_value = 1.0
```

**Subsurface Color (before 4.0):**
```python
bsdf.inputs["Subsurface Color"].default_value = (0.8, 0.3, 0.2, 1)
```

**Subsurface Color (4.0+) — socket removed; set Base Color instead:**
```python
bsdf.inputs["Base Color"].default_value = (0.8, 0.3, 0.2, 1)
bsdf.inputs["Subsurface Weight"].default_value = 0.1
```

## Full emissive material setup (4.0+)

```python
import bpy

obj = bpy.context.active_object
mat = bpy.data.materials.new("Glow")
mat.use_nodes = True
bsdf = mat.node_tree.nodes["Principled BSDF"]

bsdf.inputs["Base Color"].default_value = (0.1, 0.1, 0.1, 1)
bsdf.inputs["Emission Color"].default_value = (1.0, 0.4, 0.05, 1)
bsdf.inputs["Emission Strength"].default_value = 8.0

obj.data.materials.append(mat)
```

For EEVEE, enable bloom to make emission produce a visible glow halo [^vgnulbgxbc]:
```python
scene.eevee.use_bloom = True
```

Note: `bloom` was a property of `scene.eevee` in EEVEE Legacy (Blender ≤ 4.1). In 4.2+ (EEVEE Next), bloom is a compositor effect; `use_bloom` may not exist on `scene.eevee`.

## Blend mode / transparency

`blend_method` was renamed to `surface_render_method` in 4.2. See `materials_shader_nodes/material_properties_node_interface` for that change and the `OPAQUE`/`BLEND`/`HASHED`/`CLIP` → `DITHERED`/`BLENDED` enum renames.

[^7yx6zhucd5]: "Indexing inputs['Emission'] raises KeyError in 4.0 and later" (apiChange-principled-emission-socket, line 7)

[^hvbc7vjhcc]: "Principled BSDF 4.0 socket renames: Specular → Specular IOR Level, Subsurface → Subsurface Weight, Transmission → Transmission Weight, Sheen → Sheen Weight, Coat → Coat Weight" (apiChange-principled-specular-socket, line 7)

[^js7vopc3bi]: "Specular Tint changed from float to color" (apiChange-principled-specular-socket, line 7)

[^dxgribt2l6]: "The 'Subsurface Color' socket was removed from the Principled BSDF in 4.0; subsurface scattering uses Base Color." (apiChange-principled-subsurface-color-socket, line 7)

[^bqrmpviygi]: "The 'Emission' color socket is now 'Emission Color'; strength stays 'Emission Strength" (apiChange-principled-emission-socket, line 7)

[^vgnulbgxbc]: "Bloom is what turns a bright emission colour into a halo, so always enable it for glow effects." (emissive-materials-with-python.md, lines 55-56)
