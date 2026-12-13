---
title: "Blender 4.1: curated bpy API changes"
version: "4.1"
topic: "api-changes"
source: "https://developer.blender.org/docs/release_notes/4.1/python_api/"
license: "MIT (curated from the release notes linked in each section)"
---

# Blender 4.1: curated bpy API changes

## bpy.types.Mesh.use_auto_smooth / auto_smooth_angle

- Kind: removed in Blender 4.1
- Area: modeling
- Replacement: `bpy.ops.object.shade_smooth_by_angle (4.2+) / sharp_edge attribute`
- Source: https://developer.blender.org/docs/release_notes/4.1/python_api/

use_auto_smooth and auto_smooth_angle were removed in 4.1. Face-corner normals are used automatically when smooth and flat faces are mixed. Angle-based smoothing is done by the operator bpy.ops.object.shade_smooth_by_angle(angle=...) (named shade_auto_smooth in 4.1, renamed in 4.2; both names work in 4.5 and 5.0), which shade-smooths the faces and marks the boolean 'sharp_edge' edge attribute. It works on the active/selected objects and adds NO modifier. There is no modifier type 'SMOOTH_BY_ANGLE': obj.modifiers.new(name, 'SMOOTH_BY_ANGLE') raises TypeError. The 'Smooth by Angle' node-group asset from the Essentials library can be added as a geometry-nodes modifier via bpy.ops.object.modifier_add_node_group, but the operator is the simple form.

**Before 4.1**

```python
mesh.use_auto_smooth = True
mesh.auto_smooth_angle = math.radians(30)
```

**From 4.1**

```python
import math
obj = bpy.data.objects['Cube']
bpy.context.view_layer.objects.active = obj
obj.select_set(True)
bpy.ops.object.shade_smooth_by_angle(angle=math.radians(30))  # 4.2+; sets use_smooth + 'sharp_edge' attribute, no modifier
```

## bpy.types.Mesh.calc_normals_split / create_normals_split / free_normals_split

- Kind: removed in Blender 4.1
- Area: modeling
- Replacement: `bpy.types.Mesh.corner_normals`
- Source: https://developer.blender.org/docs/release_notes/4.1/python_api/

The split-normal helper trio was removed in 4.1. Read per-corner normals from the read-only Mesh.corner_normals collection; set custom normals with normals_split_custom_set().

**Before 4.1**

```python
mesh.calc_normals_split()
n = mesh.loops[0].normal
```

**From 4.1**

```python
n = mesh.corner_normals[0].vector
```
