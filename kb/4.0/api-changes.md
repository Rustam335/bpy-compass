---
title: "Blender 4.0: curated bpy API changes"
version: "4.0"
topic: "api-changes"
source: "https://developer.blender.org/docs/release_notes/4.0/python_api/"
license: "MIT (curated from the release notes linked in each section)"
---

# Blender 4.0: curated bpy API changes

## bpy.ops.<op>(override_dict, ...)

- Kind: removed in Blender 4.0
- Area: python-api
- Replacement: `bpy.types.Context.temp_override`
- Source: https://developer.blender.org/docs/release_notes/4.0/python_api/

Passing a context override dict as the first positional argument to an operator was deprecated in 3.2 and removed in 4.0. Wrap the call in context.temp_override(...) instead.

**Before 4.0**

```python
override = {"object": obj, "active_object": obj}
bpy.ops.object.modifier_apply(override, modifier="Boolean")
```

**From 4.0**

```python
with bpy.context.temp_override(object=obj, active_object=obj):
    bpy.ops.object.modifier_apply(modifier="Boolean")
```

## bpy.types.NodeTree.inputs.new / outputs.new

- Kind: removed in Blender 4.0
- Area: shading
- Replacement: `bpy.types.NodeTree.interface.new_socket`
- Source: https://developer.blender.org/docs/release_notes/4.0/python_api/

Node group sockets are managed through NodeTree.interface since 4.0. inputs.new/outputs.new/remove/move were removed. socket_type accepts only base socket type names, e.g. NodeSocketFloat, not NodeSocketFloatFactor.

**Before 4.0**

```python
group.inputs.new("NodeSocketFloat", "Scale")
group.outputs.new("NodeSocketGeometry", "Geometry")
```

**From 4.0**

```python
group.interface.new_socket(name="Scale", in_out="INPUT", socket_type="NodeSocketFloat")
group.interface.new_socket(name="Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry")
```

## ShaderNodeBsdfPrincipled.inputs["Emission"]

- Kind: renamed in Blender 4.0
- Area: shading
- Replacement: `inputs["Emission Color"] and inputs["Emission Strength"]`
- Source: https://developer.blender.org/docs/release_notes/4.0/python_api/

The Principled BSDF was rewritten in 4.0. The 'Emission' color socket is now 'Emission Color'; strength stays 'Emission Strength'. Indexing inputs['Emission'] raises KeyError in 4.0 and later.

**Before 4.0**

```python
bsdf.inputs["Emission"].default_value = (1, 0.5, 0, 1)
bsdf.inputs["Emission Strength"].default_value = 5.0
```

**From 4.0**

```python
bsdf.inputs["Emission Color"].default_value = (1, 0.5, 0, 1)
bsdf.inputs["Emission Strength"].default_value = 5.0
```

## ShaderNodeBsdfPrincipled.inputs["Specular"]

- Kind: renamed in Blender 4.0
- Area: shading
- Replacement: `inputs["Specular IOR Level"]`
- Source: https://developer.blender.org/docs/release_notes/4.0/python_api/

Principled BSDF 4.0 socket renames: Specular → Specular IOR Level, Subsurface → Subsurface Weight, Transmission → Transmission Weight, Sheen → Sheen Weight, Coat → Coat Weight. Specular Tint changed from float to color.

**Before 4.0**

```python
bsdf.inputs["Specular"].default_value = 0.5
bsdf.inputs["Transmission"].default_value = 1.0
```

**From 4.0**

```python
bsdf.inputs["Specular IOR Level"].default_value = 0.5
bsdf.inputs["Transmission Weight"].default_value = 1.0
```

## ShaderNodeBsdfPrincipled.inputs["Subsurface Color"]

- Kind: removed in Blender 4.0
- Area: shading
- Replacement: `inputs["Base Color"]`
- Source: https://developer.blender.org/docs/release_notes/4.0/python_api/

The 'Subsurface Color' socket was removed from the Principled BSDF in 4.0; subsurface scattering uses Base Color. There is no replacement socket.

**Before 4.0**

```python
bsdf.inputs["Subsurface Color"].default_value = (0.8, 0.3, 0.2, 1)
```

**From 4.0**

```python
bsdf.inputs["Base Color"].default_value = (0.8, 0.3, 0.2, 1)
bsdf.inputs["Subsurface Weight"].default_value = 0.1
```

## bpy.types.Bone.layers / Armature.layers / PoseBone.bone_group

- Kind: removed in Blender 4.0
- Area: animation
- Replacement: `bpy.types.Armature.collections / Bone.collections`
- Source: https://developer.blender.org/docs/release_notes/4.0/python_api/

Fixed 32 bone layers and bone groups were replaced by named bone collections in 4.0. Create with armature.collections.new(name) and assign with collection.assign(bone) or bone.collections.

**Before 4.0**

```python
bone.layers = [i == 1 for i in range(32)]
```

**From 4.0**

```python
coll = armature.collections.new("Deform")
coll.assign(bone)
```

## bpy.ops.export_scene.obj

- Kind: removed in Blender 4.0
- Area: io
- Replacement: `bpy.ops.wm.obj_export`
- Source: https://developer.blender.org/docs/release_notes/4.0/python_api/

The Python OBJ add-on was removed in 4.0 after the C++ exporter shipped in 3.x. Use bpy.ops.wm.obj_export; the option names differ (e.g. export_selected_objects instead of use_selection).

**Before 4.0**

```python
bpy.ops.export_scene.obj(filepath="out.obj", use_selection=True)
```

**From 4.0**

```python
bpy.ops.wm.obj_export(filepath="out.obj", export_selected_objects=True)
```

## bpy.ops.import_scene.obj

- Kind: removed in Blender 4.0
- Area: io
- Replacement: `bpy.ops.wm.obj_import`
- Source: https://developer.blender.org/docs/release_notes/4.0/python_api/

OBJ import moved to bpy.ops.wm.obj_import in 4.0. Same change applies to PLY: import_mesh.ply/export_mesh.ply became wm.ply_import/wm.ply_export.

**Before 4.0**

```python
bpy.ops.import_scene.obj(filepath="model.obj")
```

**From 4.0**

```python
bpy.ops.wm.obj_import(filepath="model.obj")
```

## bpy.types.Mesh.calc_normals

- Kind: removed in Blender 4.0
- Area: modeling
- Replacement: `(none) normals are computed lazily`
- Source: https://developer.blender.org/docs/release_notes/4.0/python_api/

Mesh.calc_normals() was removed in 4.0. Normals are computed on demand; read them via vertex.normal, polygon.normal or Mesh.vertex_normals / polygon_normals without calling anything first.

**Before 4.0**

```python
mesh.calc_normals()
n = mesh.vertices[0].normal
```

**From 4.0**

```python
n = mesh.vertices[0].normal  # no call needed
```
