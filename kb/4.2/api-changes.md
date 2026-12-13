---
title: "Blender 4.2: curated bpy API changes"
version: "4.2"
topic: "api-changes"
source: "https://developer.blender.org/docs/release_notes/4.2/python_api/"
license: "MIT (curated from the release notes linked in each section)"
---

# Blender 4.2: curated bpy API changes

## bpy.types.RenderSettings.engine == "BLENDER_EEVEE"

- Kind: renamed in Blender 4.2
- Area: render
- Replacement: `"BLENDER_EEVEE_NEXT"`
- Source: https://developer.blender.org/docs/release_notes/4.2/python_api/

EEVEE was replaced by EEVEE Next in 4.2 and the engine identifier changed to BLENDER_EEVEE_NEXT. Assigning 'BLENDER_EEVEE' raises TypeError in 4.2–4.5. Note: 5.0 renamed it back to BLENDER_EEVEE.

**Before 4.2**

```python
bpy.context.scene.render.engine = "BLENDER_EEVEE"
```

**From 4.2**

```python
bpy.context.scene.render.engine = "BLENDER_EEVEE_NEXT"  # 4.2, 4.3, 4.4, 4.5
```

## bpy.types.Material.blend_method

- Kind: renamed in Blender 4.2
- Area: shading
- Replacement: `bpy.types.Material.surface_render_method`
- Source: https://developer.blender.org/docs/release_notes/4.2/python_api/

EEVEE Next replaced blend_method ('OPAQUE', 'BLEND', 'HASHED', 'CLIP') with surface_render_method ('DITHERED' or 'BLENDED'). show_transparent_back became use_transparency_overlap and use_screen_refraction became use_raytrace_refraction.

**Before 4.2**

```python
mat.blend_method = "BLEND"
mat.show_transparent_back = False
```

**From 4.2**

```python
mat.surface_render_method = "BLENDED"
mat.use_transparency_overlap = False
```

## bpy.types.Light.cycles.cast_shadow

- Kind: renamed in Blender 4.2
- Area: render
- Replacement: `bpy.types.Light.use_shadow`
- Source: https://developer.blender.org/docs/release_notes/4.2/python_api/

Shadow casting was de-duplicated between Cycles and EEVEE in 4.2: light.cycles.cast_shadow moved to light.use_shadow. Motion blur settings likewise moved from scene.cycles / scene.eevee to scene.render.

**Before 4.2**

```python
light.cycles.cast_shadow = False
```

**From 4.2**

```python
light.use_shadow = False
```
