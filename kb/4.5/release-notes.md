---
title: "Blender 4.5 LTS: Python API"
version: "4.5"
topic: "release-notes"
source: "https://developer.blender.org/docs/release_notes/4.5/python_api/"
license: "CC BY-SA 4.0 (Blender Developer Documentation)"
---

# Blender 4.5 LTS: Python API

## Breaking Changes

### `gpu`

- `gpu.types.GPUShader` constructor is deprecated and will be removed in Blender 5.0.
  Use `gpu.shader.create_from_info()` instead.
  (blender/blender@9d0650883762afe22feb06f7bafa4c83e388c4a3)
- `shader.program` has been deprecated and will always return `-1`.
  (blender/blender@3562433ae7a9f730f631e1f22145fd300647f7a7)
- Using `INT_TO_FLOAT` inside `GPUVertFormat.attr_add()` has been deprecated.
  The attributes using these must be converted to float either before data transfert,
  or explicitly inside the shader.
  (blender/blender@91627b3d471c8aa87c321f87d57eefe718760201)
- Using non-4-bytes-aligned vertex formats has been deprecated.
  These attributes types will not be supported for 5.0.
  (blender/blender@57d9c2c09881f5218d97b1ebf15e45cab89cb7fe)
- Using `GPUBatch` to draw wide lines or smooth lines with builtin shaders now requires
  using the `POLYLINE` [shader variants](https://docs.blender.org/api/4.5/gpu.shader.html).
  (blender/blender@3d8854b021195fdb253c85133b1db350d3d4c753)
- Draw points with builtin shaders now requires using the `POINT`
  [shader variants](https://docs.blender.org/api/4.5/gpu.shader.html).
  (blender/blender@c56a855b9fbfc6997a4d37a187b055bc7dbf6565)

### Video Sequencer
- The `strips.new_effect()` function's optional parameters `seq1` and `seq2`
  for specifying inputs to the effect strip are now called `input1` and `input2`.
  (blender/blender@41781df1a658ff78d2f894a5c4b4fb62c3f893f0)

### Render Paths

- `scene.render.frame_path()` used to be infallible but can now fail if there
  are errors processing [Path
  Templates](https://docs.blender.org/manual/en/4.5/files/file_paths.html#path-templates)
  in the render output path.

### Shaders

- The default distance for bump and displacement nodes change.
  Importers that create these nodes may need to set their values back to 1.0 for equivalent results.
  (blender/blender@bb6a88b95de4daeed056f21aed0707401a1d8827)
  
### Image & Movies

- ### `bpy.props`

- `bpy.props.StringProperty` with subtype set to `DIR_PATH` or `FILE_PATH`
  will warn when paths use a blend-file relative `//` prefix unless support is explicitly set,
  example: `options={'PATH_SUPPORTS_BLEND_RELATIVE'}`.

## Additions

### User Interface

- `KeyConfig.keymaps.find_match(keymap)`

  Add a convenience function to find the matching key-map from another key-configuration.

  This avoids having to pass multiple arguments to the existing `find` method.

  (blender/blender@28126b83a527c081677d45906e2d18dc1c0bf976).


- `KeyMap.keymap_items.find_match(keymap, keymap_item)`

  Add a method to support looking up key-map items from other key-maps.

  This allows an add-ons preferences to show the key-map editor for key-map items
  they define while maintaining the original key-map entries (used by "Reset to Default").

  Typically the `find_match` method should be called on key-maps from:
  `context.window_manager.keyconfigs.user`
  to lookup key-map items which the add-on created in:
  `context.window_manager.keyconfigs.addon`.

  (blender/blender@4a6d687d53b42a6ce69ea324f59ee7202777056b).

- `GIZMO_GT_button_2d` Gizmo type `icon_value` property

  Add a new `icon_value` property to the `GIZMO_GT_button_2d` Gizmo type to support
  using custom icons values. This allows for the use of user-defined icons (via custom
  preview collections), or generated icons like material or image previews.
  
  (blender/blender@ec149a919abd4021f722a3757427f7226b27de1d)
  
  This property is also documented in a new Python Template,
  available from the Text Editor in Templates > Python > Gizmo Simple 2D.
  
  (blender/blender@bcb343c59786746076ca199578538f153528cd4e)

### Window Manager

- Expose NDOF motion (3D-mouse motion data) via
  [Event.ndof_motion](https://docs.blender.org/api/4.5/bpy.types.NDOFMotionEventData.html)
  (blender/blender@776e2eb707cd931fc577bcb1da4facc86008a84a)

### Pipeline & I/O

- `Mesh.calc_smooth_groups(use_bitflags=False, use_boundary_vertices_for_bitflags=False)`

  The Mesh API to compute smooth groups has been updated to also optionally take
  boundary vertices into account, and not only boundary edges.

  This seems to be the expected way to generate smooth groups by some other DCCs and
  game engines to correctly recompute normals from this data.

  See blender/blender-addons!105516 and blender/blender!135248 for details.

  Committed as (blender/blender@00de07f752d8c0ee44e2ea84a25e11e5fbcef96d)

### `blf`

- Support for drawing into an image-buffer with the `blf.bind_imbuf` & `blf.draw_buffer` functions.

  ```python
  with blf.bind_imbuf(font_id, imbuf):
      blf.draw_buffer(font_id, text)
  ```

  (blender/blender@c3e5a35ecd3869f46977acdf22e934980113411d)

### `bpy.app`

- Support for `bpy.app.build_options.image_webp`
  (blender/blender@e94068e8d2bffc4b6fb684ff7419b4de7ce3dbe9)

### `imbuf`

- Support loading images from memory with `imbuf.load_from_buffer`
  (blender/blender@10e1aaf02cde960e6ea08db785a7ea3d73a6e01b)
  
### Sculpt

- `brush.asset_activate` now performs a blocking load when used in background mode
  (blender/blender@898e6f368765e0f15aa1ed83a5da37eefe35ca08).
- `sculpt.mask_by_color` now takes in a `location` parameter
  to specify a region-space mouse position to execute the operator from a script
  (blender/blender@956a0fad80a5bc1bf203cab78d7a8598583e4342).

### GeometrySet

- A new `GeometrySet` API has been added that allows retrieving evaluated geometry data
  for objects in a much more direct way than before.
  (blender/blender@29fddf4710a16b660018c371c22ce4c81fbb006f)
- [Documentation](https://docs.blender.org/api/4.5/bpy.types.GeometrySet.html)

### Lights

There are new [light controls](rendering.md#new-light-controls).
Exporters that do not natively supported these, can convert them like this:

```python
if object.type == 'LIGHT':
    light = object.data

    energy = light.energy * math.pow(2.0, light.exposure)
    if not light.normalize:
        energy *= light.area(matrix_world=object.matrix_world)

    color = light.color
    if light.use_temperature:
        temperature_color = light.temperature_color
        color[0] *= temperature_color[0]
        color[1] *= temperature_color[1]
        color[2] *= temperature_color[2]
```

### Nodes

- New `NodeSocket.is_inactive` and `NodeSocket.is_icon_visible` accessors
  (blender/blender@fbb120491385c442bcea1d4dd51e17a4037ae3a1).


### Grease Pencil

See all [Grease Pencil Python API](grease_pencil.md#python-api) changes.
