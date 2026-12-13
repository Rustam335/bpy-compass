---
title: "Blender 4.1: Python API"
version: "4.1"
topic: "release-notes"
source: "https://developer.blender.org/docs/release_notes/4.1/python_api/"
license: "CC BY-SA 4.0 (Blender Developer Documentation)"
---

# Blender 4.1: Python API

## Python 3.11

Python has been upgraded to
[version 3.11](https://www.python.org/downloads/release/python-3110/),
matching the VFX platform 2024.

## Enum ID Properties

Support for enum items has been added to integer properties.
blender/blender@92cf9dd2f2d7f4d8d380d4b1dcc17f6c2b5b175d

There is no support yet for editing enum items through the UI (see
commit message for technical reasons).

Enum items can be added to an integer property using the
[id_properties_ui](https://docs.blender.org/api/main/bpy.types.bpy_struct.html#bpy.types.bpy_struct.id_properties_ui)
python method. The `as_dict` method can be used to retrieve a list of
enum items of a property.

    my_object["my_prop"] = 2
    ui_data = my_object.id_properties_ui("my_prop")
    ui_data.update(items=[
        ("TOMATOES", "Tomatoes", "Solanum lycopersicum"),
        ("CUCUMBERS", "Cucumbers", "Cucumis sativus"),
        ("RADISHES", "Radishes", "Raphanus raphanistrum"),
    ])
    print(ui_data.as_dict())

The existing conveniency wrapper function supports it as well:

    from rna_prop_ui import rna_idprop_ui_create

    rna_idprop_ui_create(my_object, "my_prop", default=2, items=[
        ("TOMATOES", "Tomatoes", "Solanum lycopersicum"),
        ("CUCUMBERS", "Cucumbers", "Cucumis sativus"),
        ("RADISHES", "Radishes", "Raphanus raphanistrum"),
    ])

Int properties with enum items are shown as a dropdown button in the UI.

![](../../images/Id_property_enums.png)

## Layout Panels

Blender has new so called "layout panels".
These panels are defined inside of `draw` functions and don't require extra registration.
This significantly reduces the amount of code required to create collapsable sections in a panel.
(blender/blender@f824476bd5f81f98f9b969661e8e9ac4d50a5521,
blender/blender@8896446f7e72084018bf7a45306a83d92e22f34a,
blender/blender@ddd06eeb8f7495600c3a42a1c664c8b4de958ede)

```python
import bpy
from bpy.props import BoolProperty

class LayoutDemoPanel(bpy.types.Panel):
    bl_label = "Layout Panel Demo"
    bl_idname = "SCENE_PT_layout_panel"
    bl_space_type = 'PROPERTIES'
    bl_region_type = 'WINDOW'
    bl_context = "scene"

    def draw(self, context):
        layout = self.layout
        scene = context.scene

        layout.label(text="Before")

        header, panel = layout.panel("my_panel_id", default_closed=False)
        header.label(text="Hello World")
        if panel:
            panel.label(text="Success")

        header, panel = layout.panel_prop(scene, "show_demo_panel")
        header.label(text="My Panel")
        if panel:
            panel.prop(scene, "frame_start")
            panel.prop(scene, "frame_end")

        layout.label(text="After")

bpy.utils.register_class(LayoutDemoPanel)
bpy.types.Scene.show_demo_panel = BoolProperty(default=False)
```

![](../../images/layout_panels_python.png)

## Breaking Changes

### Foreach

- `foreach_get` and `foreach_set` have been optimized for cases where internal
storage is 8, 16 or 64 bit. (blender/blender!115761)
- `foreach_set` now performs more accurate bounds checks, and raises a
`TypeError` in cases where the value was previously silently written
incorrectly.

### Light Probes

- The Lightprobe type items have been renamed. It affects
  `bpy.types.LightProbe.type`,` bpy.types.BlendDataProbes.new()` and
  `bpy.ops.object.lightprobe_add()`.
  - `CUBEMAP` -\> `SPHERE`
  - `PLANAR` -\> `PLANE`
  - `GRID` -\> `VOLUME`

<!-- -->

- `show_data` has been deprecated. Use `use_data_display` instead.
- Each `LightProbe` now has its own `data_display_size` property.

### Mesh

- Sculpt mask values are stored in a generic attribute
  (blender/blender@f2bcd73bd25625d6b5c1194a4199e96fc5fafa2e).
  - The name is ".sculpt_mask", with the `FLOAT` type.
  - Accessing, adding, and removing masks is done in a simpler way:
    - The `Mesh.vertex_paint_mask` property returns the attribute
      directly, rather than a collection.
    - The `Mesh.vertex_paint_mask_ensure()` and
      `Mesh.vertex_paint_mask_remove()` functions add and remove the
      attribute.
- The `Mesh` `auto_smooth` property has been replaced by a modifier
  node group asset
  (blender/blender@89e3ba4e25c9ff921b2584c294cbc38c3d344c34).
  - `use_auto_smooth` is removed. Face corner normals are now used
    automatically if there are mixed smooth vs. not smooth tags. Meshes
    now always use custom normals if they exist.
  - `auto_smooth_angle` is removed. Replaced by a modifier (or
    operator) controlling the `"sharp_edge"` attribute. This means the
    mesh itself (without an object) doesn't know anything about
    automatically smoothing by angle anymore.
  - `create_normals_split`, `calc_normals_split`, and
    `free_normals_split` are removed, and are replaced by the simpler
    `Mesh.corner_normals` collection property. Since it gives access
    to the normals cache, it is automatically updated when relevant data
    changes.
  - `MeshLoop.normal` is now a read-only property. Custom normals
    should be created by `normals_split_custom_set` or
    `normals_split_custom_set_from_vertices`.

### Material

- The `displacement_method` property has moved from
  `cycles.properties.CyclesMaterialSettings` to `bpy.types.Material`
  blender/blender@a001cf9f2b08a67aa3b20f1857eac5c915f5ef33

### Sequencer
- Strip transform filter type `SUBSAMPLING_3x3` was renamed to `BOX`.<br>
  It affects `bpy.types.SequenceTransform.filter`. (blender/blender!117584)

### View Layer

- Add `Scene.view_layers.move()` method to reorder view layers. (blender/blender!117037)

### Nodes

- Some nodes (e.g. `Store Named Attribute`)
  use dynamic socket types now instead of having all socket types exist at the same time.
  This means that doing something like `node.outputs[some_index]` does not work the same
  for those nodes anymore.
  Instead use `node.outputs[some_socket_identifier]` which is more reliable.
  (blender/blender@8149678d5e1d6e0d00668c3f209736721401b4e9)

### Grease Pencil Brushes

- The property `brush.gpencil_settings.direction` has been replaced by `brush.direction`.
  (blender/blender@998514af7be839a2c6fff017ccd64a0ad5ced1ab)

## Additions

- Add `Preferences.filepaths.asset_libraries.new/remove` methods
  (blender/blender@0061f2f65030)
- Add `ID.session_uid` read-only property
  (blender/blender@c68b22cfdf)
- Add `NodesModifierBake.bake_id` read-only property
  (blender/blender@7149424087)
- Add `NodesModifierBake.node` read-only property
  (blender/blender@65b722bc3003)
- Add `bpy.app.handlers.translation_update_post` update handler that runs when translations change
  (blender/blender@8564e03cdf59fb2a71d545e81871411b82f561d9)
- Add optional "frame" & "tile_index" arguments to `Image.scale()`
  (blender/blender@3d60209d3d30c9ac99fead690ceafc18d594fcb1)
- Add `ShapeKey.points` property (blender/blender@7d77caab9b)
- Add access to ordering of links in multi-input socket
  (blender/blender@8f362817875a9b2bcdd77e53130672624dadb2da)

## Shape Key Locks

Shape Keys can now be locked by the user to prevent accidental edits in sculpt and edit mode
(blender/blender@b350d7a4c311ec6a3065ac89febafc3ba6bd43a2).
Add-ons that implement operators that transform the active shape without topology changes,
or invoke other built-in operators that already perform the check,
may consider adding these checks to their own code.

Built-in operator examples:

* `mesh.vertices_smooth` does the check, because it transforms the active shape.
* `mesh.subdivide` doesn't check, because it changes topology.
* `object.transform_apply` doesn't check, because it applies the same transformation to all shapes
  (the active shape key choice doesn't matter).
* `mesh.polybuild_extrude_at_cursor_move` checks,
  because internally it invokes another operator that does the check.

Example of implementing the check:

```python
from bpy_extras.object_utils import object_report_if_active_shape_key_is_locked

def execute(self, context):
  if object_report_if_active_shape_key_is_locked(context.object, self):
    return {'CANCELLED'}
```
