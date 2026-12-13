---
title: "Blender 2.80: curated bpy API changes"
version: "2.80"
topic: "api-changes"
source: "https://developer.blender.org/docs/release_notes/2.80/python_api/"
license: "MIT (curated from the release notes linked in each section)"
---

# Blender 2.80: curated bpy API changes

## bpy.types.Scene.objects.link

- Kind: removed in Blender 2.80
- Area: python-api
- Replacement: `bpy.types.Collection.objects.link`
- Source: https://developer.blender.org/docs/release_notes/2.80/python_api/scene_and_object_api/

Objects are no longer linked to the scene directly. Link them to a collection (the scene's master collection or any child collection). scene.objects.link raises AttributeError in 2.80 and later.

**Before 2.80**

```python
scene.objects.link(obj)
```

**From 2.80**

```python
bpy.context.scene.collection.objects.link(obj)
# or: bpy.context.collection.objects.link(obj)
```

## bpy.types.Object.select

- Kind: removed in Blender 2.80
- Area: python-api
- Replacement: `bpy.types.Object.select_set / select_get`
- Source: https://developer.blender.org/docs/release_notes/2.80/python_api/scene_and_object_api/

Selection is per view layer since 2.80, so the boolean property Object.select was removed. Use obj.select_set(True) to select and obj.select_get() to read the state.

**Before 2.80**

```python
obj.select = True
```

**From 2.80**

```python
obj.select_set(True)
is_selected = obj.select_get()
```

## bpy.types.Scene.objects.active

- Kind: removed in Blender 2.80
- Area: python-api
- Replacement: `bpy.types.ViewLayer.objects.active`
- Source: https://docs.blender.org/api/2.80/bpy.types.LayerObjects.html

The active object belongs to the view layer since 2.80 (LayerObjects.active), not the scene. Set it through context.view_layer.objects.active.

**Before 2.80**

```python
bpy.context.scene.objects.active = obj
```

**From 2.80**

```python
bpy.context.view_layer.objects.active = obj
```

## bpy.types.Object.hide

- Kind: renamed in Blender 2.80
- Area: python-api
- Replacement: `bpy.types.Object.hide_viewport / hide_set`
- Source: https://developer.blender.org/docs/release_notes/2.80/python_api/scene_and_object_api/

Object.hide was split: hide_viewport disables the object in all viewports, hide_set() hides it in the current view layer only (the eye icon). hide_render is unchanged.

**Before 2.80**

```python
obj.hide = True
```

**From 2.80**

```python
obj.hide_set(True)        # per view layer (eye icon)
obj.hide_viewport = True  # global viewport disable
```

## bpy.types.Scene.update

- Kind: removed in Blender 2.80
- Area: python-api
- Replacement: `bpy.types.ViewLayer.update`
- Source: https://developer.blender.org/docs/release_notes/2.80/python_api/scene_and_object_api/

scene.update() was removed with the new dependency graph. Call view_layer.update() to re-evaluate after changing data.

**Before 2.80**

```python
bpy.context.scene.update()
```

**From 2.80**

```python
bpy.context.view_layer.update()
```

## mathutils.Matrix.__mul__

- Kind: behavior in Blender 2.80
- Area: python-api
- Replacement: `@ operator (PEP 465)`
- Source: https://developer.blender.org/docs/release_notes/2.80/python_api/

Matrix, vector and quaternion multiplication uses the @ operator since 2.80. The * operator now means element-wise multiplication, so old code silently computes the wrong result instead of failing.

**Before 2.80**

```python
world_co = obj.matrix_world * vert.co
```

**From 2.80**

```python
world_co = obj.matrix_world @ vert.co
```
