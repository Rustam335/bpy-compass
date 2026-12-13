# Object Creation & Linking Walkthrough

Procedural bpy walkthrough: creating mesh objects, linking to collections, setting selection and visibility, working with layers/lamps, reading matrix_world. Pre-2.80 patterns shown alongside their modern equivalents.

The pattern below shows the **pre-2.80 (2.7x)** approach followed by the **2.80+ equivalent**. For the authoritative list of removed symbols and their replacements, see `scene_object_collection/api_migration_280`.

## Creating a mesh object and linking it to the scene

### 2.7x pattern (breaks in 2.80+)

```python
import bpy

verts = [(-1,-1,-1),(1,-1,-1),(1,1,-1),(-1,1,-1),
         (-1,-1, 1),(1,-1, 1),(1,1, 1),(-1,1, 1)]
faces = [(0,1,2,3),(4,5,6,7),(0,1,5,4),
         (1,2,6,5),(2,3,7,6),(3,0,4,7)]

mesh = bpy.data.meshes.new("CubeMesh")
mesh.from_pydata(verts, [], faces)
mesh.update()

obj = bpy.data.objects.new("Cube", mesh)

scene = bpy.context.scene
scene.objects.link(obj)       # ❌ raises AttributeError in 2.80+
obj.select = True             # ❌ removed in 2.80+
scene.objects.active = obj    # ❌ removed in 2.80+
scene.update()                # ❌ removed in 2.80+
```

### 2.80+ pattern

```python
import bpy

verts = [(-1,-1,-1),(1,-1,-1),(1,1,-1),(-1,1,-1),
         (-1,-1, 1),(1,-1, 1),(1,1, 1),(-1,1, 1)]
faces = [(0,1,2,3),(4,5,6,7),(0,1,5,4),
         (1,2,6,5),(2,3,7,6),(3,0,4,7)]

mesh = bpy.data.meshes.new("CubeMesh")
mesh.from_pydata(verts, [], faces)
mesh.update()

obj = bpy.data.objects.new("Cube", mesh)

scene = bpy.context.scene
scene.collection.objects.link(obj)          # link to master collection
# or: bpy.context.collection.objects.link(obj)

vl = bpy.context.view_layer
obj.select_set(True)
vl.objects.active = obj
vl.update()
```

`scene.objects` still exists in 2.80+ as a **read-only** flat list of all objects in the scene — you can iterate it but cannot call `.link()` on it [^wafoqnekvl].

## Selection and visibility

### Selection

| Version | Read | Write |
|---------|------|-------|
| 2.7x | `ob.select` | `ob.select = True` |
| 2.80+ | `ob.select_get()` | `ob.select_set(True)` |

Selecting all mesh objects (2.80+):

```python
for ob in bpy.context.scene.objects:
    ob.select_set(ob.type == 'MESH')
```

### Hiding / visibility

`Object.hide` was split into two properties in 2.80 [^mnzo4gtigi]:

| Property / Method | Scope | 2.7x equivalent |
|---|---|---|
| `obj.hide_viewport = True` | Global — disables object in **all** viewports | `obj.hide = True` |
| `obj.hide_set(True)` | Per-view-layer — toggles the eye icon | `obj.hide = True` |
| `obj.hide_render = True` | Render visibility | `obj.hide_render = True` (unchanged) |

An object will be hidden from the scene if it is hidden itself **or** if all collections it belongs to are hidden or excluded from the active view layer [^vk7pd5wd4a].

## Layers → Collections

In 2.7x every scene had exactly 20 layers; layer membership was stored on the object [^nagvu66lcu].

**2.7x — move object to layer 2:**

```python
obj.layers = [i == 1 for i in range(20)]
```

**2.80+ — create a collection and link the object:**

```python
coll2 = bpy.data.collections.new("Collection 2")
bpy.context.scene.collection.children.link(coll2)
coll2.objects.link(bpy.context.object)
```

**Excluding a collection from the active view layer (2.80+ equivalent of unchecking a render layer):**

```python
# 2.7x: C.scene.render.layers.active.layers[1] = False
# 2.80+:
bpy.context.window.view_layer.layer_collection.children["Collection 2"].exclude = True
```

Note: `scene.collection` (the master collection) is **not** in `bpy.data.collections` — it is scene-local and won't appear there [^4p5l6bqhhh].

## World-space vertex positions

`matrix_world` is a 4×4 matrix. In 2.7x the `*` operator worked directly; in 2.80+ use `@` (Python 3.5+ matrix multiplication operator):

```python
# 2.80+
for v in mesh.vertices:
    world_co = obj.matrix_world @ v.co
    print(world_co)
```

## Lights (formerly Lamps)

In the API, lights were called **lamps** in 2.7x. The data type was renamed to `Light` / `bpy.data.lights` in 2.80.

**2.7x:**

```python
lamp_data = bpy.data.lamps.new("Key", type='POINT')
lamp = bpy.data.objects.new("Key", lamp_data)
scene.objects.link(lamp)
```

**2.80+:**

```python
light_data = bpy.data.lights.new("Key", type='POINT')
light = bpy.data.objects.new("Key", light_data)
bpy.context.scene.collection.objects.link(light)
```

## Scene update

```python
# 2.7x
bpy.context.scene.update()

# 2.80+
bpy.context.view_layer.update()
```

[^wafoqnekvl]: "Note that `scene.objects` still exists in 2.8x, but as a mere read-only flat list of all objects instantiated in the scene, you cannot directly edit it anymore in any way." (Scene and Object - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/2.80/python_api/scene_and_object_api/#:~:text=Note%20that%20scene.objects%20still,anymore%20in%20any%20way.)

[^mnzo4gtigi]: "Object.hide was split: hide_viewport disables the object in all viewports, hide_set() hides it in the current view layer only (the eye icon" (apiChange-object-hide, line 7)

[^vk7pd5wd4a]: "An object will be hidden from a scene only if it is hidden itself, or if all the collections it belongs to are hidden, or excluded from active view layer" (Scene and Object - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/2.80/python_api/scene_and_object_api/#:~:text=An%20object%20will%20be,from%20active%20view%20layer)

[^nagvu66lcu]: "While in 2.7x layer belonging was defined in the object, in 2.8x the object must be linked to the desired collections." (Scene and Object - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/2.80/python_api/scene_and_object_api/#:~:text=While%20in%202.7x%20layer,to%20the%20desired%20collections.)

[^4p5l6bqhhh]: "you won't find it in `bpy.data.collections`, pretty much like root node trees of materials etc.)." (Scene and Object - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/2.80/python_api/scene_and_object_api/#:~:text=you%20won't%20find%20it,trees%20of%20materials%20etc.).)
