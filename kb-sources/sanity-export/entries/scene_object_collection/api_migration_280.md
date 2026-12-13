# 2.80 Scene & Object API Migration

2.7x→2.80 API removals: scene.objects.link()→collection.objects.link(); scene.objects.active→view_layer.objects.active; Object.select→select_set()/select_get(); Object.hide→hide_viewport/hide_set(); scene.update()→view_layer.update(); collections replace groups/layers; depsgraph iteration.

All changes below broke in **Blender 2.80**. The old symbols raise `AttributeError` at runtime unless noted otherwise.

---

## Objects: linking to a scene

| 2.7x (broken in 2.80) | 2.80+ replacement |
|---|---|
| `scene.objects.link(obj)` | `scene.collection.objects.link(obj)` |

In 2.80 objects are owned by **collections**, not scenes. `scene.objects` still exists as a read-only flat list of all instantiated objects, but you cannot call `.link()` on it [^wafoqnekvl]. Link to the scene's master collection or any child collection:

```python
# 2.80+ — link to scene master collection
scene = bpy.context.scene
scene.collection.objects.link(obj)

# or to an explicit collection
bpy.context.collection.objects.link(obj)
```

The same object may belong to multiple collections but remains a single instance [^eukadyblni].

---

## Active object

| 2.7x | 2.80+ |
|---|---|
| `bpy.context.scene.objects.active = obj` | `bpy.context.view_layer.objects.active = obj` |

The active object belongs to the **view layer** since 2.80 (`LayerObjects.active`) [^y4k3jkmzdx]. Read it the same way: `bpy.context.view_layer.objects.active`.

---

## Object selection

| 2.7x | 2.80+ |
|---|---|
| `obj.select = True` | `obj.select_set(True)` |
| `if obj.select:` | `if obj.select_get():` |

`Object.select` (boolean property) was removed. Selection is per view layer, so it uses get/set methods [^yc53e54rb2]:

```python
# 2.80+
ob = bpy.context.object
if not ob.select_get():
    ob.select_set(True)
```

---

## Object visibility / hide

| 2.7x | 2.80+ equivalent | Scope |
|---|---|---|
| `obj.hide = True` | `obj.hide_viewport = True` | global — disables object in all viewports |
| `obj.hide = True` | `obj.hide_set(True)` | per view layer — the eye icon |
| `obj.hide_render` | `obj.hide_render` | unchanged |

`Object.hide` was **split** into two distinct concepts [^mnzo4gtigi]:

- `hide_viewport` — global property; disables the object across all viewports.
- `hide_set(state)` / `hide_get()` — per-view-layer visibility (the eye icon in the outliner).

An object linked only to hidden collections is always hidden regardless of its own flag [^2334mhvnvj].

---

## Scene update

| 2.7x | 2.80+ |
|---|---|
| `bpy.context.scene.update()` | `bpy.context.view_layer.update()` |

`Scene.update()` was removed with the dependency graph rewrite. Call `ViewLayer.update()` to re-evaluate data after changes [^zpbsit3hjk]:

```python
bpy.context.view_layer.update()
```

---

## Collections replace groups and layers

In 2.7x, layer membership was a property of the object (`ob.layers[n]`); in 2.80 the object must be explicitly linked to a collection [^nagvu66lcu].

```python
# 2.7x — put active object on layer 2
C.object.layers[1] = True

# 2.80+ — create a collection and link object to it
coll2 = bpy.data.collections.new("Collection 2")
C.scene.collection.children.link(coll2)
coll2.objects.link(C.object)
```

2.7x render layers are replaced by **view layers** (`bpy.types.ViewLayer`). View layers control both scene visibility and render organisation. The active view layer comes from the active **window**, not the scene [^osexkgqqva]:

```python
# 2.80+ — exclude a collection from the active view layer
C.window.view_layer.layer_collection.children["Collection 2"].exclude = True
```

---

## Depsgraph / instance iteration

`ob.dupli_list_create()` / `ob.dupli_list` / `ob.dupli_list_clear()` were removed. All instances are accessed through the dependency graph [^5xohco6qvv]:

```python
# 2.80+
depsgraph = context.evaluated_depsgraph_get()
for ob_inst in depsgraph.object_instances:
    if ob_inst.is_instance:          # dupli instance
        ob     = ob_inst.instance_object.original
        parent = ob_inst.parent.original
        mat    = ob_inst.matrix_world.copy()   # copy — data is transient
    else:                            # regular object
        ob = ob_inst.object.original
```

**Do not store any reference to `ob_inst` or its IDs** beyond the loop body — that data is generated on the fly and becomes invalid at the next iteration [^2k6iydlady].

---

## Context override: ObjectBase removed

`scene.object_bases` no longer exists. The following context-override keys are no longer needed when calling operators [^pbmrdbcono]:

- `visible_bases`, `selectable_bases`, `editable_bases`, `selected_editable_bases`, `active_base`

---

## Multi-object edit/pose mode

Multiple objects can now be in Edit or Pose mode simultaneously. Use `context.mode` to test the active mode; iterate affected objects via [^vb2ci34c3j]:

- `context.objects_in_mode` — all objects in the current mode.
- `context.objects_in_mode_unique_data` — one object per unique data-block (preferred for mesh editing).

[^wafoqnekvl]: "Note that `scene.objects` still exists in 2.8x, but as a mere read-only flat list of all objects instantiated in the scene, you cannot directly edit it anymore in any way." (Scene and Object - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/2.80/python_api/scene_and_object_api/#:~:text=Note%20that%20scene.objects%20still,anymore%20in%20any%20way.)

[^eukadyblni]: "A same object can be in as many collections as you want - but it will still be a single object (a single instance" (Scene and Object - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/2.80/python_api/scene_and_object_api/#:~:text=A%20same%20object%20can,object%20(a%20single%20instance)

[^y4k3jkmzdx]: "The active object belongs to the view layer since 2.80 (LayerObjects.active), not the scene" (apiChange-scene-objects-active, line 7)

[^yc53e54rb2]: "Selection is per view layer since 2.80, so the boolean property Object.select was removed" (apiChange-object-select, line 7)

[^mnzo4gtigi]: "Object.hide was split: hide_viewport disables the object in all viewports, hide_set() hides it in the current view layer only (the eye icon" (apiChange-object-hide, line 7)

[^2334mhvnvj]: "An object only linked in hidden collections will always be hidden, regardless of its own flag setting." (Scene and Object - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/2.80/python_api/scene_and_object_api/#:~:text=An%20object%20only%20linked,its%20own%20flag%20setting.)

[^zpbsit3hjk]: "Call view_layer.update() to re-evaluate after changing data" (apiChange-scene-update, line 7)

[^nagvu66lcu]: "While in 2.7x layer belonging was defined in the object, in 2.8x the object must be linked to the desired collections." (Scene and Object - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/2.80/python_api/scene_and_object_api/#:~:text=While%20in%202.7x%20layer,to%20the%20desired%20collections.)

[^osexkgqqva]: "Note that in 2.8x, you get the active view layer from the active window, not the active scene." (Scene and Object - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/2.80/python_api/scene_and_object_api/#:~:text=Note%20that%20in%202.8x%2C,not%20the%20active%20scene.)

[^5xohco6qvv]: "In 2.8x, instances are only available inside of the depsgraph context" (Scene and Object - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/2.80/python_api/scene_and_object_api/#:~:text=In%202.8x%2C%20instances%20are%20only%20available%20inside%20of%20the%20depsgraph%20context)

[^2k6iydlady]: "That data is generated on the fly, and becomes invalid as soon as you iterate to the next item or leave the iterator context." (Scene and Object - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/2.80/python_api/scene_and_object_api/#:~:text=That%20data%20is%20generated,leave%20the%20iterator%20context.)

[^pbmrdbcono]: "We no longer expose ObjectBase in the Python API, so we removed `scene.object_bases`. That means when overriding the context for certain operator calls there is no need to set: - `visible_bases` - `selectable_bases` - `editable_bases` - `selected_editable_bases` - `active_base" (Scene and Object - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/2.80/python_api/scene_and_object_api/#:~:text=We%20no%20longer%20expose,selectable_bases%20editable_bases%20selected_editable_bases%20active_base)

[^vb2ci34c3j]: "To test which mode is active, use `context.mode" (Scene and Object - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/2.80/python_api/scene_and_object_api/#:~:text=To%20test%20which%20mode%20is%20active%2C%20use%20context.mode)
