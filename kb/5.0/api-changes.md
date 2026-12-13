---
title: "Blender 5.0: curated bpy API changes"
version: "5.0"
topic: "api-changes"
source: "https://developer.blender.org/docs/release_notes/5.0/python_api/"
license: "MIT (curated from the release notes linked in each section)"
---

# Blender 5.0: curated bpy API changes

## bpy.types.RenderSettings.engine == "BLENDER_EEVEE_NEXT"

- Kind: renamed in Blender 5.0
- Area: render
- Replacement: `"BLENDER_EEVEE"`
- Source: https://developer.blender.org/docs/release_notes/5.0/python_api/

In 5.0 the EEVEE identifier reverted from BLENDER_EEVEE_NEXT to BLENDER_EEVEE. Scripts that must run on both 4.2 LTS and 5.0 should pick the identifier from bpy.app.version.

**Before 5.0**

```python
bpy.context.scene.render.engine = "BLENDER_EEVEE_NEXT"
```

**From 5.0**

```python
bpy.context.scene.render.engine = "BLENDER_EEVEE"  # 5.0+
```

## bpy.types.BooleanModifier.solver == "FAST"

- Kind: renamed in Blender 5.0
- Area: modeling
- Replacement: `"FLOAT"`
- Source: https://developer.blender.org/docs/release_notes/5.0/python_api/

The boolean solver enum value 'FAST' was renamed to 'FLOAT' in 5.0 (BooleanModifier and the mesh boolean operators). Valid values in 5.0: 'FLOAT', 'EXACT', 'MANIFOLD'. 'EXACT' is unchanged and safe across all versions.

**Before 5.0**

```python
mod.solver = "FAST"
```

**From 5.0**

```python
mod.solver = "FLOAT"  # 5.0+
```

## bpy.types.Action.fcurves

- Kind: removed in Blender 5.0
- Area: animation
- Replacement: `ActionChannelbag.fcurves via anim_utils.action_ensure_channelbag_for_slot`
- Source: https://developer.blender.org/docs/release_notes/5.0/python_api/

The legacy Action API (fcurves, groups, id_root) was removed in 5.0. Get the channelbag for the slot with bpy_extras.anim_utils.action_ensure_channelbag_for_slot(action, slot) and use its fcurves. The keyframe_insert 'action_group' parameter was renamed 'group_name'.

**Before 5.0**

```python
for fc in action.fcurves:
    print(fc.data_path)
```

**From 5.0**

```python
from bpy_extras import anim_utils
bag = anim_utils.action_ensure_channelbag_for_slot(action, obj.animation_data.action_slot)
for fc in bag.fcurves:
    print(fc.data_path)
```

## bpy.types.Scene.node_tree

- Kind: removed in Blender 5.0
- Area: render
- Replacement: `bpy.types.Scene.compositing_node_group`
- Source: https://developer.blender.org/docs/release_notes/5.0/python_api/

Compositor node trees became regular node-group datablocks in 5.0. scene.node_tree and scene.use_nodes are gone; assign a node group to scene.compositing_node_group. The File Output node's file_slots became file_output_items and base_path split into directory and file_name.

**Before 5.0**

```python
scene.use_nodes = True
tree = scene.node_tree
```

**From 5.0**

```python
tree = bpy.data.node_groups.new("Compositing", "CompositorNodeTree")
scene.compositing_node_group = tree
```
