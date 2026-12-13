# Blender 4.4 – 5.0 Breaking Changes

4.4: subclass constructor requirements, Sequence→Strip type renames, slotted actions. 5.0: bpy.props dict access removed, scene.node_tree removed, compositor node groups, EEVEE identifier reverted to BLENDER_EEVEE, mathutils buffer protocol, Action.fcurves removed, paint/VSE/annotation renames.

## Blender 4.4 Breaking Changes

### Subclassing Blender Types
Python classes based on Blender types (`Operator`, `PropertyGroup`, `RenderEngine`, etc.) that define `__new__`/`__init__` **must now call the parent's matching function** and pass on generic positional and keyword arguments [^hiyo2ycujv]:

```python
class AwesomeRaytracer(bpy.types.RenderEngine):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        ...
```

### Video Sequencer — Sequence → Strip Rename
`bpy.types.Sequence` and all related types were renamed to `bpy.types.Strip` [^acgxqb5ij4]. Text strip `align_x` and `align_y` were renamed to `anchor_x` and `anchor_y`; `alignment_x` now performs true alignment [^lsbih2mtbm].

### Slotted Actions (4.4)
Actions now have Slots. Action assignment and F-Curve access require using the slot/channelbag API. The legacy `action.fcurves`, `action.groups`, and `action.id_root` properties were not yet removed in 4.4 (removal happened in 5.0 — see below), but scripts should migrate to the channelbag pattern [^hqrooitevw].

### Paint (4.4)
- `paint.brush` is now a read-only property [^ujjtrkufqx].
- `brush.clone_image`, `brush.clone_alpha`, and `brush.clone_offset` are removed [^ifoqsy6xhe].
- Painting operators' `stroke` parameter no longer accepts `pen_flip` on a per-element basis [^xaodvc7kjc].

### Compositor (4.4)
`PreferencesExperimental.enable_new_cpu_compositor` and `RenderSettings.use_new_cpu_compositor` removed — the new CPU compositor is always used [^3rb6sxstct].

---

## Blender 5.0 Breaking Changes

### `bpy.props` Dict-Style Access Removed
`bpy.props`-defined properties are no longer stored alongside user custom properties. Dict-like access (`obj['cycles']`) no longer works for add-on–defined properties [^secf24bp5s].

- **Resetting:** use `obj.property_unset('cycles')` (was: `del obj['cycles']`) [^o25rb3hvar].
- **Versioning:** use `obj.bl_system_properties_get()` to retrieve old IDProperty data during file-version migration [^pn2mjfw5g5].
- New `get_transform`/`set_transform` callbacks replace patterns that bypassed the RNA storage system [^lhhfv7rmbv].
- Blendfiles from 4.5 and earlier get IDProperties duplicated into system storage; add-ons can clean up stale entries with `del ob['my_addon']` [^is3rogqfkc].

### `scene.node_tree` / Compositor Node Trees Removed
Compositor node trees became regular node-group datablocks [^cgvkatjnnc].

| Before (≤4.5) | After (5.0) |
|---|---|
| `scene.use_nodes = True` | (deprecated; always `True`, removed in 6.0) |
| `scene.node_tree` | `scene.compositing_node_group` |
| `scene.node_tree.nodes["Render Layers"]` | create via `bpy.data.node_groups.new("Name", "CompositorNodeTree")` |

```python
# 5.0 — create a compositor node tree
tree = bpy.data.node_groups.new("My new comp", "CompositorNodeTree")
scene.compositing_node_group = tree
rlayers = tree.nodes.new(type="CompositorNodeRLayers")
```

**File Output node changes:** `base_path` split into `directory` and `file_name`; `file_slots`/`layer_slots` replaced by `file_output_items` [^hxb57u3k5f].

### Legacy Action API Removed (5.0)
`action.fcurves`, `action.groups`, and `action.id_root` are fully removed in 5.0 [^6docsswwd7]. Use the channelbag pattern introduced in 4.4:

```python
# Finding an F-Curve (5.0):
channelbag = anim_utils.action_get_channelbag_for_slot(action, action_slot)
found_fcurve = channelbag.fcurves.find("location", index=2)

# Creating (note: action_group → group_name):
channelbag = anim_utils.action_ensure_channelbag_for_slot(action, action_slot)
new_fcurve = channelbag.fcurves.new("location", index=2, group_name="Name")
```

`action.id_root` is replaced by `action_slot.target_id_type` [^qlmm46lfxg]. New helper: `channelbag.fcurves.ensure()` finds or creates an F-Curve in one call [^pdvsdgmiff].

Also: `context.space_data.action` (Dope Sheet) removed — use `context.active_action` [^neoaabc3vn].

### EEVEE Render Engine Identifier Reverted
EEVEE's identifier changed from `BLENDER_EEVEE_NEXT` (set in 4.2) back to `BLENDER_EEVEE` in 5.0 [^fgck3dqu3i].

```python
scene.render.engine = 'BLENDER_EEVEE'  # correct in 5.0+
```

### `mathutils` Buffer Protocol
`mathutils` types (e.g. `Vector`) now use native buffer protocol with `float32` underlying type (was `float64`). Matrices passed to NumPy are now non-contiguous buffers [^srtngw63jm].

### Boolean Solver Rename (5.0)
The `"FAST"` boolean solver was renamed to `"FLOAT"`. Affects both the Boolean modifier and the boolean operator [^gq3xov74u7].

### Annotations & Grease Pencil Renames (5.0)
Old `bpy.types.GPencil*` annotation types renamed; Grease Pencil object types also swapped:

| Before | After |
|---|---|
| `bpy.types.GPencilStroke` | `bpy.types.AnnotationStroke` |
| `bpy.types.GPencilFrame` | `bpy.types.AnnotationFrame` |
| `bpy.types.GPencilLayer` | `bpy.types.AnnotationLayer` |
| `bpy.types.GreasePencil` | `bpy.types.Annotation` |
| `bpy.data.grease_pencils` | `bpy.types.annotations` |
| `bpy.types.GreasePencilv3` | `bpy.types.GreasePencil` |
| `bpy.data.grease_pencils_v3` | `bpy.data.grease_pencils` |
| `Scene.grease_pencil` | `Scene.annotation` |
| `NodeTree.grease_pencil` | `NodeTree.annotation` |

### Paint Renames (5.0)
- Brush type enum: `brush.sculpt_tool` → `brush.sculpt_brush_type` (prefix `_tool` → `_brush_type`) [^puyfdwuua5].
- `unified_paint_settings` moved: `scene.tool_settings.unified_paint_settings` → `scene.tool_settings.sculpt.unified_paint_settings` (mode-specific) [^cucpnm7os4].
- Brush `curve` / `curve_preset` → `curve_distance_falloff` / `curve_distance_falloff_preset` [^zbc2ymdoii].
- Radial symmetry moved from `scene.tool_settings.sculpt.radial_symmetry` to `mesh.radial_symmetry` [^q6x3drjrgh].

### VSE (5.0)
- `context.sequencer_scene` is the scene used by all sequence editors; `context.scene` is the window's active scene (may differ) [^jnirk6qstn].
- Strip `end_frame` replaced by `length` on image and effect strips [^cqrctmavor].

### Nodes — Deprecated Compositor Nodes Removed (5.0)
Many `CompositorNode*` types replaced by their `ShaderNode*` counterparts (e.g. `CompositorNodeGamma` → `ShaderNodeGamma`). Deprecated combine/separate nodes, Point Density texture node, and Sky Texture inputs (`sun_direction`, `turbidity`, `ground_albedo`) all removed [^mjk6tsbmnt].

`SpaceNodeEditor.geometry_nodes_type` → `node_tree_sub_type`; `SpaceNodeEditor.geometry_nodes_tool_tree` → `selected_node_group` [^cbpkghgyf5].

### Assets (5.0)
- `bpy.types.AssetHandle` removed → use `AssetRepresentation` [^g63ktcsrvg].
- `context.active_file` unavailable in asset shelf → use `context.asset` [^ab5d24w524].
- `UILayout.template_asset_view()` removed → use the asset shelf API [^cqwzouooyn].

### Import/Export (5.0)
- `Scene.alembic_export` API removed (deprecated since 2.80); use `bpy.ops.wm.alembic_import` / `bpy.ops.wm.alembic_export` [^q7czkfbekl].
- `bpy.ops.wm.usd_import`: `import_subdiv` → `import_subdivision`; `attr_import_mode` → `property_import_mode` [^6gffxzkauw].
- `bpy.ops.wm.usd_export`: `export_textures` removed (use `export_textures_mode`); `visible_objects_only` removed [^gisrmaqj4r].

### GPU / BGL (5.0)
- Deprecated BGL API fully removed [^rbnveycv43]. Use `gpu.texture.from_image(image)` and `gpu.types.GPUTexture` instead of `Image.bindcode` [^rbnveycv43].
- Creating shaders directly from GLSL source removed [^tsck35vsqi].

### Render Pass Renames (5.0)
Many render pass names changed to remove abbreviations: `DiffCol` → `Diffuse Color`, `IndexMA` → `Material Index`, `Z` → `Depth` [^omwzpxhgg2].

EEVEE: `scene.eevee.gtao_distance` moved to `view_layer.eevee.ambient_occlusion_distance`; `gtao_quality` and `use_gtao` removed (did nothing since 4.2) [^qhznq43nsw].

[^hiyo2ycujv]: "that define their own `__new__`/`__init__` constructors [must now call the parent's matching\ function, and pass on generic positional and keyword arguments:" (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/4.4/python_api/#:~:text=that%20define%20their%20own,positional%20and%20keyword%20arguments%3A)

[^acgxqb5ij4]: "The `bpy.types.Sequence` and all related types were renamed to `bpy.types.Strip" (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/4.4/python_api/#:~:text=The%20bpy.types.Sequence%20and%20all%20related%20types%20were%20renamed%20to%20bpy.types.Strip)

[^lsbih2mtbm]: "Text strip `align_x` and `align_y` were renamed to `anchor_x` and `anchor_y" (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/4.4/python_api/#:~:text=Text%20strip%20align_x%20and%20align_y%20were%20renamed%20to%20anchor_x%20and%20anchor_y)

[^hqrooitevw]: "Instead of `action.fcurves` and `action.groups`, access those properties on the channelbag" (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/5.0/python_api/#:~:text=Instead%20of%20action.fcurves%20and%20action.groups%2C%20access%20those%20properties%20on%20the%20channelbag)

[^ujjtrkufqx]: "paint.brush` is now a read-only property" (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/4.4/python_api/#:~:text=paint.brush%20is%20now%20a%20read%2Donly%20property)

[^ifoqsy6xhe]: "brush.clone_image`, `brush.clone_alpha`, and `brush.clone_offset` are removed. ( f1fca48a4f" (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/4.4/python_api/#:~:text=brush.clone_image%2C%20brush.clone_alpha%2C%20and%20brush.clone_offset%20are%20removed.%20(%20f1fca48a4f)

[^xaodvc7kjc]: "Painting operators' `stroke` parameter no longer takes in the `pen_flip` property on a per-element basis. ( 6df437be5f" (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/4.4/python_api/#:~:text=Painting%20operators'%20stroke%20parameter%20no%20longer%20takes%20in%20the%20pen_flip%20property%20on%20a%20per%2Delement%20basis.%20(%206df437be5f)

[^3rb6sxstct]: "Removed `PreferencesExperimental.enable_new_cpu_compositor` and `RenderSettings.use_new_cpu_compositor` (the new CPU compositor is always used now)." (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/4.4/python_api/#:~:text=Removed%20PreferencesExperimental.enable_new_cpu_compositor%20and%20RenderSettings.use_new_cpu_compositor,is%20always%20used%20now).)

[^secf24bp5s]: "As a consequence, it is no more possible to access them directly through the Python 'dict-like' syntax." (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/5.0/python_api/#:~:text=As%20a%20consequence%2C%20it,the%20Python%20'dict%2Dlike'%20syntax.)

[^o25rb3hvar]: "Resetting | ``` del obj['cycles'] # Or... obj.property_unset('cycles') ``` | ``` obj.property_unset('cycles" (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/5.0/python_api/#:~:text=Resetting%20del%20obj%5B'cycles'%5D%20%23%20Or...%20obj.property_unset('cycles')%20obj.property_unset('cycles)

[^pn2mjfw5g5]: "Versioning | ``` old_prop = obj['old_data']['old_prop'] obj.new_data.new_prop = old_prop ``` | ``` # This is the main expected use-case for # `bl_system_properties_get` sys_props = obj.bl_system_properties_get() old_prop = sys_props['old_data']['old_prop'] obj.new_data.new_prop = old_prop" (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/5.0/python_api/#:~:text=Versioning%20old_prop%20%3D%20obj%5B'old_data'%5D%5B'old_prop'%5D%20obj.new_data.new_prop%20%3D%20old_prop%20%23%20This%20is%20the%20main%20expected%20use%2Dcase%20for%20%23%20bl_system_properties_get%20sys_props%20%3D%20obj.bl_system_properties_get()%20old_prop%20%3D%20sys_props%5B'old_data'%5D%5B'old_prop'%5D%20obj.new_data.new_prop%20%3D%20old_prop)

[^lhhfv7rmbv]: "These new callbacks allow to edit the value, while still using the default (IDProperty-based) storage system" (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/5.0/python_api/#:~:text=These%20new%20callbacks%20allow,default%20(IDProperty%2Dbased)%20storage%20system)

[^is3rogqfkc]: "from 4.5 and before get their 'custom data' IDProperties duplicated into the system ones" (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/5.0/python_api/#:~:text=from%204.5%20and%20before%20get%20their%20'custom%20data'%20IDProperties%20duplicated%20into%20the%20system%20ones)

[^cgvkatjnnc]: "Compositor node trees became regular node-group datablocks in 5.0" (apiChange-scene-node-tree, line 7)

[^hxb57u3k5f]: "The File Output node's file_slots became file_output_items and base_path split into directory and file_name" (apiChange-scene-node-tree, line 7)

[^6docsswwd7]: "The legacy `Action` API has been removed ( 1395abc502). This covered the properties `action.fcurves`, `action.groups`, and `action.id_root" (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/5.0/python_api/#:~:text=The%20legacy%20Action%20API,action.fcurves%2C%20action.groups%2C%20and%20action.id_root)

[^qlmm46lfxg]: "action.id_root` has been replaced with `action_slot.target_id_type" (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/5.0/python_api/#:~:text=action.id_root%20has%20been%20replaced%20with%20action_slot.target_id_type)

[^pdvsdgmiff]: "A new function `channelbag.fcurves.ensure()` that takes the same parameters as `channelbag.fcurves.new()`, but simply returns the F-Curve if it already exists." (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/5.0/python_api/#:~:text=A%20new%20function%20channelbag.fcurves.ensure(),if%20it%20already%20exists.)

[^neoaabc3vn]: "The `context.space_data.action` pointer has been removed from the Dope Sheet context ( d1962be44c)." (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/5.0/python_api/#:~:text=The%20context.space_data.action%20pointer%20has,Sheet%20context%20(%20d1962be44c).)

[^fgck3dqu3i]: "EEVEE's render engine identifier was changed from `BLENDER_EEVEE_NEXT` to `BLENDER_EEVEE" (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/5.0/python_api/#:~:text=EEVEE's%20render%20engine%20identifier%20was%20changed%20from%20BLENDER_EEVEE_NEXT%20to%20BLENDER_EEVEE)

[^srtngw63jm]: "Scripts may need to be updated to account for this, previously a matrix passed into `numpy` for example would be converted to a contiguous buffer." (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/5.0/python_api/#:~:text=Scripts%20may%20need%20to,to%20a%20contiguous%20buffer.)

[^gq3xov74u7]: "The "FAST" boolean solver has been renamed to "FLOAT". This impacts the boolean modifier and boolean operator. ( PR#141686" (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/5.0/python_api/#:~:text=The%20%22FAST%22%20boolean%20solver%20has%20been%20renamed%20to%20%22FLOAT%22.%20This%20impacts%20the%20boolean%20modifier%20and%20boolean%20operator.%20(%20PR%23141686)

[^puyfdwuua5]: "Brush type enum property name has changed from being prefixed with `_tool` to `_brush_type` (e.g." (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/5.0/python_api/#:~:text=Brush%20type%20enum%20property,tool%20to%20brush_type%20(e.g.)

[^cucpnm7os4]: "The `unified_paint_settings` struct has been moved from the `tool_settings` struct to the mode-specific `Paint` struct (e.g." (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/5.0/python_api/#:~:text=The%20unified_paint_settings%20struct%20has,mode%2Dspecific%20Paint%20struct%20(e.g.)

[^zbc2ymdoii]: "Brush `curve` and `curve_preset` properties have been renamed to `curve_distance_falloff` and `curve_distance_falloff_preset`." (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/5.0/python_api/#:~:text=Brush%20curve%20and%20curve_preset,to%20curve_distance_falloff%20and%20curve_distance_falloff_preset.)

[^q6x3drjrgh]: "Radial symmetry is now moved from the scene tool settings (e.g. as `scene.tool_settings.sculpt.radial_symmetry` ) to the mesh (as `mesh.radial_symmetry`)." (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/5.0/python_api/#:~:text=Radial%20symmetry%20is%20now,the%20mesh%20(as%20mesh.radial_symmetry).)

[^jnirk6qstn]: "The `context.workspace.sequencer_scene` (or `context.sequencer_scene` for short) is the scene that is used by all the sequence editors in the current workspace" (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/5.0/python_api/#:~:text=The%20context.workspace.sequencer_scene%20(or%20context.sequencer_scene,in%20the%20current%20workspace)

[^cqrctmavor]: "The `end_frame` property on newly added image and effect strips (which indirectly controlled their duration relative to the `start_frame`) has been replaced with `length`, to support multiple image strips being added at a time" (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/5.0/python_api/#:~:text=The%20end_frame%20property%20on,added%20at%20a%20time)

[^mjk6tsbmnt]: "sun_direction`, `turbidity`, and `ground_albedo` inputs from the Sky Texture node were removed" (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/5.0/python_api/#:~:text=sun_direction%2C%20turbidity%2C%20and%20ground_albedo%20inputs%20from%20the%20Sky%20Texture%20node%20were%20removed)

[^cbpkghgyf5]: "SpaceNodeEditor.geometry_nodes_type` and `SpaceNodeEditor.geometry_nodes_tool_tree` were renamed to `node_tree_sub_type` and `selected_node_group` respectively." (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/5.0/python_api/#:~:text=SpaceNodeEditor.geometry_nodes_type%20and%20SpaceNodeEditor.geometry_nodes_tool_tree%20were,node_tree_sub_type%20and%20selected_node_group%20respectively.)

[^g63ktcsrvg]: "bpy.types.AssetHandle` was removed. Use `AssetRepresentation` instead" (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/5.0/python_api/#:~:text=bpy.types.AssetHandle%20was%20removed.%20Use%20AssetRepresentation%20instead)

[^ab5d24w524]: "context.active_file` isn't available in the asset shelf anymore. Use `context.asset` instead" (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/5.0/python_api/#:~:text=context.active_file%20isn't%20available%20in%20the%20asset%20shelf%20anymore.%20Use%20context.asset%20instead)

[^cqwzouooyn]: "UILayout.template_asset_view()` was removed. Its been superseded by the asset shelf ( ae9ca35e3b)" (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/5.0/python_api/#:~:text=UILayout.template_asset_view()%20was%20removed.%20Its,asset%20shelf%20(%20ae9ca35e3b))

[^q7czkfbekl]: "Removed deprecated `Scene.alembic_export` API" (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/5.0/python_api/#:~:text=Removed%20deprecated%20Scene.alembic_export%20API)

[^6gffxzkauw]: "Renamed the `import_subdiv` operator option to `import_subdivision` for `bpy.ops.wm.usd_import` ( fe54725113)" (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/5.0/python_api/#:~:text=Renamed%20the%20import_subdiv%20operator,for%20bpy.ops.wm.usd_import%20(%20fe54725113))

[^gisrmaqj4r]: "Removed the `export_textures` operator option for `bpy.ops.wm.usd_export" (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/5.0/python_api/#:~:text=Removed%20the%20export_textures%20operator%20option%20for%20bpy.ops.wm.usd_export)

[^rbnveycv43]: "Remove deprecated `Image.bindcode`. Use `gpu.texture.from_image(image)` and the new `gpu.types.GPUTexture` type instead" (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/5.0/python_api/#:~:text=Remove%20deprecated%20Image.bindcode.%20Use%20gpu.texture.from_image(image)%20and%20the%20new%20gpu.types.GPUTexture%20type%20instead)

[^tsck35vsqi]: "Remove creating shaders directly from GLSL source files ( 11063b5b90)" (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/5.0/python_api/#:~:text=Remove%20creating%20shaders%20directly,source%20files%20(%2011063b5b90))

[^omwzpxhgg2]: "For example 'DiffCol' to 'Diffuse Color', 'IndexMA' to 'Material Index' and 'Z' to 'Depth" (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/5.0/python_api/#:~:text=For%20example%20'DiffCol'%20to%20'Diffuse%20Color'%2C%20'IndexMA'%20to%20'Material%20Index'%20and%20'Z'%20to%20'Depth)

[^qhznq43nsw]: "SceneEEVEE` properties `gtao_quality`, `use_gtao` has been removed (they did nothing since 4.2" (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/5.0/python_api/#:~:text=SceneEEVEE%20properties%20gtao_quality%2C%20use_gtao%20has%20been%20removed%20(they%20did%20nothing%20since%204.2)
