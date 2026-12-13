---
title: "Blender 4.5: curated bpy API changes"
version: "4.5"
topic: "api-changes"
source: "https://developer.blender.org/docs/release_notes/4.5/python_api/"
license: "MIT (curated from the release notes linked in each section)"
---

# Blender 4.5: curated bpy API changes

## bpy.types.BooleanModifier.solver == "MANIFOLD"

- Kind: added in Blender 4.5
- Area: modeling
- Source: https://docs.blender.org/api/4.5/bpy.types.BooleanModifier.html

4.5 added a third boolean solver, 'MANIFOLD' (fastest, requires manifold meshes). Valid values in 4.5: 'FAST', 'EXACT', 'MANIFOLD'; default 'EXACT'. 'MANIFOLD' is a TypeError on 4.2 and earlier.

**Before 4.5**

```python
mod.solver = "EXACT"  # 4.2: only FAST or EXACT exist
```

**From 4.5**

```python
mod.solver = "MANIFOLD"  # 4.5+, only for manifold meshes
```
