# Blender 4.0 – 4.2 LTS Breaking Changes

4.0: bone collections, NodeTree.interface, GPU shader prefixes, OBJ/PLY operator renames, asset context renames, Principled BSDF socket renames. 4.1: Python 3.11, mesh normal API removal, light probe renames. 4.2 LTS: static IDProperties, EEVEE_NEXT identifier, render settings reorg.

## Blender 4.0 Breaking Changes

### Armatures / Bone Collections
Bone layers and bone groups are **removed** in 4.0. Use bone collections instead [^efyrjibqz2]. `edit_bones.new()` no longer auto-adds the created bone to any collection — manually assign to `arm.collections.active` if needed [^mdvd4yigyf]. The deprecated `use_inherit_scale` bone property is also removed [^ilowoeq4xl].

### Node Group Interface (`NodeTree.interface`)
`tree.inputs` / `tree.outputs` are replaced by `tree.interface` (4.0+) [^2a2zwb3b7u]:

| Old (≤3.6) | New (4.0+) |
|---|---|
| `tree.inputs.new(name="X")` | `tree.interface.new_socket(name="X", in_out='INPUT')` |
| `tree.outputs.new(name="Y")` | `tree.interface.new_socket(name="Y", in_out='OUTPUT')` |
| `tree.inputs.remove(socket)` | `tree.interface.remove(socket)` |
| `tree.inputs.move(from_index=4, to_index=2)` | `tree.interface.move(socket, to_index=2)` |
| `for s in tree.inputs: ...` | `for item in tree.interface.items_tree: if item.item_type == 'SOCKET' and item.in_out == 'INPUT': ...` |

Note: `socket_type` in `new_socket` accepts only base socket type names (e.g. `NodeSocketFloat`, not `NodeSocketFloatFactor`) [^6mywbfivgz].

### GPU Shader Prefixes
The deprecated `2D_` / `3D_` prefixes for built-in GPU shader names are removed in 4.0 [^iy4jlx6cjs].

### OBJ and PLY Operator Renames
- `bpy.ops.import_scene.obj` / `bpy.ops.export_scene.obj` → **`bpy.ops.wm.obj_import`** / **`bpy.ops.wm.obj_export`** [^h26ckdwiq4]
- `bpy.ops.import_mesh.ply` / `bpy.ops.export_mesh.ply` → **`bpy.ops.wm.ply_import`** / **`bpy.ops.wm.ply_export`**

The old Python-based importers/exporters are fully removed.

### Asset System Context Renames (4.0)
- `context.asset_file_handle` removed → use `context.asset` (`AssetRepresentation`) [^ein27utstw]
- `context.selected_asset_files` removed → use `context.selected_assets` [^5puxwqhvlf]
- `FileSelectEntry.id_type` / `.local_id` removed → use `AssetRepresentation.id_type` / `.local_id` [^fllcr626vo]
- `AssetHandle.get_full_library_path()` removed → use `AssetRepresentation.full_library_path` [^jxw33ph2cp]
- `asset_library_ref` renamed to `asset_library_reference` throughout [^ewwifpjepl]
- `FileAssetSelectParams.import_type` → `import_method` [^udem2fon77]

### Principled BSDF Socket Renames (4.0)
| Old socket name | New socket name (4.0+) |
|---|---|
| `Subsurface` | `Subsurface Weight` |
| `Subsurface Color` | removed — use `Base Color` |
| `Specular` | `Specular IOR Level` |
| `Specular Tint` | changed from float → color |
| `Transmission` | `Transmission Weight` |
| `Coat` | `Coat Weight` |
| `Sheen` | `Sheen Weight` |
| `Emission` | `Emission Color` |

### Shader Node: Glossy → Anisotropic (4.0)
`ShaderNodeBsdfGlossy` is aliased to `ShaderNodeBsdfAnisotropic`; scripts should use `ShaderNodeBsdfAnisotropic` directly (works back to pre-2.80) [^jmn5xu522i].

### Mesh API Changes (4.0)
- `MeshEdge.bevel_weight` removed → use attribute API with `bevel_weight_vert` / `bevel_weight_edge` [^o3hjdj4dyd]
- `MeshEdge.crease` removed → use `crease_vert` / `crease_edge` attributes [^r4rko46fpf]
- `sculpt_vertex_colors` removed → use `mesh.color_attributes` [^uyznragqlq]
- `vertex_layers_float/int/string`, `polygon_layers_float/int/string` removed → use attribute API [^ydt5dj3hpf]
- `Mesh.calc_normals` removed [^opbupnquxo]
- Face Maps removed (converted to integer attribute) [^bryscknc4t]

### Misc (4.0)
- `anim_utils.bake_action()` parameters merged into `anim_utils.BakeOptions` dataclass; all fields must be specified explicitly (no defaults) [^gmcc4y7sam].
- `bpy.ops` context override dict argument removed → use `context.temp_override(..)` [^zxwcan3d2q].
- `blf.size()` `dpi` argument removed [^h7zcpmuge4].
- `bpy.app.version_char` removed [^ud3z3ifw4n].
- `ParticleSystem.child_nbr` renamed to `child_percent` [^s7lr3aoxfo].
- `Operator.bl_property` no longer defaults to `"type"` [^sa2b7obu4d].
- `filename` parameter renamed to `filepath` on `Depsgraph.debug_relations_graphviz`, `Depsgraph.debug_stats_gnuplot`, `RenderLayer.load_from_file`, `RenderResult.load_from_file`, `bpy.app.icons.new_triangles_from_file` [^oiyttyyvv5].

---

## Blender 4.1 Breaking Changes

### Python Version
Python upgraded to **3.11** (matching VFX Platform 2024) [^m2oyupocv3].

### Light Probe Type Renames (4.1)
Affects `bpy.types.LightProbe.type`, `bpy.types.BlendDataProbes.new()`, and `bpy.ops.object.lightprobe_add()` [^junwi7pvne]:

| Old (≤4.0) | New (4.1+) |
|---|---|
| `CUBEMAP` | `SPHERE` |
| `PLANAR` | `PLANE` |
| `GRID` | `VOLUME` |

`show_data` deprecated → use `use_data_display` [^4dwy6gzdst].

### Mesh Normal API Removal (4.1)
- `use_auto_smooth` and `auto_smooth_angle` removed. Face corner normals are applied automatically when mixed smooth/not-smooth tags exist [^wxf73erj2g].
- `create_normals_split`, `calc_normals_split`, `free_normals_split` removed → replaced by `Mesh.corner_normals` collection property [^ubgsy2xp7d].
- `MeshLoop.normal` is now read-only; set custom normals via `normals_split_custom_set` or `normals_split_custom_set_from_vertices` [^y5l4uqzxkl].

### Nodes — Dynamic Sockets (4.1)
Nodes with dynamic socket types (e.g. `Store Named Attribute`) no longer support `node.outputs[some_index]` reliably. Use `node.outputs[some_socket_identifier]` instead [^v4avmsdbue].

### Material Displacement (4.1)
`displacement_method` moved from `cycles.properties.CyclesMaterialSettings` to `bpy.types.Material` [^zcwsvympjj].

### Misc (4.1)
- `SequenceTransform.filter` value `SUBSAMPLING_3x3` renamed to `BOX` [^44clxyfk7v].
- `brush.gpencil_settings.direction` replaced by `brush.direction` [^da5r72bomy].

---

## Blender 4.2 LTS Breaking Changes

### EEVEE Render Engine Identifier
`scene.render.engine` identifier changed from `BLENDER_EEVEE` (≤4.1) to **`BLENDER_EEVEE_NEXT`** (4.2–4.5). It reverts back to `BLENDER_EEVEE` in 5.0 (see `api_breaking_changes/blender_44_50`).

### Static IDProperties (4.2)
IDProperties for system-defined and certain user-defined properties are now **statically typed** — assigning a value of a different type raises an error rather than silently converting. Affected properties:
- Geometry Node modifier settings IDProperties
- Python-defined properties (`bpy.props.*`)
- UI-created Custom Properties with `Library Overridable` enabled

Reasonable conversions still work (e.g. int → float), but float cannot be assigned to an integer IDProperty [^6dv4vepeet].

### Render Settings Reorganization (4.2)
Motion blur settings unified into `bpy.types.RenderSettings` [^g5kh3kxa2h]:

| Old path (≤4.1) | New path (4.2+) |
|---|---|
| `scene.cycles.motion_blur_position` | `scene.render.motion_blur_position` |
| `scene.eevee.use_motion_blur` | `scene.render.use_motion_blur` |
| `scene.eevee.motion_blur_position` | `scene.render.motion_blur_position` |
| `scene.eevee.motion_blur_shutter` | `scene.render.motion_blur_shutter` |
| `light.cycles.cast_shadow` | `light.use_shadow` |

Material property renames/aliases (4.2) [^yzzaaaczcu]:
- `Material.blend_method` → `Material.surface_render_method`
- `show_transparent_back` → `use_transparency_overlap`
- `use_screen_refraction` → `use_raytrace_refraction`

Bloom properties deprecated in 4.2 (`scene.eevee.use_bloom`, `bloom_threshold`, `bloom_color`, `bloom_knee`, `bloom_radius`, `bloom_clamp`, `bloom_intensity`, `view_layer.eevee.use_pass_bloom`) [^vrmgkirbhy].

Shadow settings deprecated: `shadow_cube_size` and `shadow_cascade_size` [^ppizzmindi].

### Node Property Renames (4.2)
- Compositor Box/Ellipse Mask node: `width` → `mask_width`, `height` → `mask_height` [^bbl2hyazkc]
- Shader AOV Output node: `name` → `aov_name` [^rhem7n2egu]
- Geometry Color node: `color` → `value` [^htvzqrcksd]
- `NodeTreeInterface.new_panel`: `parent` argument removed [^rflxwkdtxs]

### Image Object Operators (4.2)
- `object.load_reference_image` and `object.load_background_image` merged into **`object.empty_image_add`** [^t5ygy4grzd]
- `view3d.background_image_add` → `view3d.camera_background_image_add` [^2nhe3etxc4]
- `view3d.background_image_remove` → `view3d.camera_background_image_remove` [^gvaxtmmqhn]

### `bpy.utils` (4.2)
`AUTOSAVE` option removed from `bpy.utils.user_resource()` [^qf32ypx4qm].

[^efyrjibqz2]: "Bone collections have been added instead" (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/4.0/python_api/#:~:text=Bone%20collections%20have%20been%20added%20instead)

[^mdvd4yigyf]: "Now `edit_bones.new()` behaves similar to object creation, and does not automatically add the created bone to any collections" (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/4.0/python_api/#:~:text=Now%20edit_bones.new()%20behaves%20similar,bone%20to%20any%20collections)

[^ilowoeq4xl]: "The deprecated `use_inherit_scale` bone property has been removed" (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/4.0/python_api/#:~:text=The%20deprecated%20use_inherit_scale%20bone%20property%20has%20been%20removed)

[^2a2zwb3b7u]: "Node groups API moves from `NodeTree` to `NodeTree.interface" (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/4.0/python_api/#:~:text=Node%20groups%20API%20moves,from%20NodeTree%20to%20NodeTree.interface)

[^6mywbfivgz]: "NodeSocketFloat` but not `NodeSocketFloatFactor" (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/4.0/python_api/#:~:text=NodeSocketFloat%20but%20not%20NodeSocketFloatFactor)

[^iy4jlx6cjs]: "Remove deprecated 2D_ / 3D_ prefix for built-in shader names ( 9a8fd2f1dd)." (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/4.0/python_api/#:~:text=Remove%20deprecated%202D%20%2F,shader%20names%20(%209a8fd2f1dd).)

[^h26ckdwiq4]: "Addons using `bpy.ops.import_scene.obj` and `bpy.ops.export_scene.obj` APIs should to switch to `bpy.ops.wm.obj_import` and `bpy.ops.wm.obj_export`" (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/4.0/python_api/#:~:text=Addons%20using%20bpy.ops.import_scene.obj%20and,to%20bpy.ops.wm.obj_import%20and%20bpy.ops.wm.obj_export)

[^ein27utstw]: "context.asset_file_handle` is removed. Use `context.asset` instead." (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/4.0/python_api/#:~:text=context.asset_file_handle%20is%20removed.%20Use,removed.%20Use%20context.asset%20instead.)

[^5puxwqhvlf]: "context.selected_asset_files` is removed, use `context.selected_assets` instead." (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/4.0/python_api/#:~:text=context.selected_asset_files%20is%20removed%2C%20use,removed%2C%20use%20context.selected_assets%20instead.)

[^fllcr626vo]: "local_id` was removed. For assets, use `AssetRepresentation.local_id` instead." (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/4.0/python_api/#:~:text=local_id%20was%20removed.%20For,assets%2C%20use%20AssetRepresentation.local_id%20instead.)

[^jxw33ph2cp]: "get_full_library_path()` was removed. Use `AssetRepresentation.full_library_path` instead." (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/4.0/python_api/#:~:text=get_full_library_path()%20was%20removed.%20Use,removed.%20Use%20AssetRepresentation.full_library_path%20instead.)

[^ewwifpjepl]: "Occurrences of the name `asset_library_ref` were replaced by `asset_library_reference` throughout the API ( 974d70918b)." (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/4.0/python_api/#:~:text=Occurrences%20of%20the%20name,the%20API%20(%20974d70918b).)

[^udem2fon77]: "FileAssetSelectParams.import_type` was renamed to `FileAssetSelectParams.import_method` ( ca2a8be15f)." (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/4.0/python_api/#:~:text=FileAssetSelectParams.import_type%20was%20renamed%20to,to%20FileAssetSelectParams.import_method%20(%20ca2a8be15f).)

[^jmn5xu522i]: "Add-ons and scripts should replace usage of `ShaderNodeBsdfGlossy` with `ShaderNodeBsdfAnisotropic`, which will also work with previous versions all the way to pre-2.80." (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/4.0/python_api/#:~:text=Add%2Dons%20and%20scripts%20should,the%20way%20to%20pre%2D2.80.)

[^o3hjdj4dyd]: "Bevel weights have been moved to generic attributes with the names `bevel_weight_vert` and `bevel_weight_edge` ( 2a56403cb0)." (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/4.0/python_api/#:~:text=Bevel%20weights%20have%20been,and%20bevel_weight_edge%20(%202a56403cb0).)

[^r4rko46fpf]: "Vertex and edge crease have been moved to generic attributes as well, with the names `crease_vert` and `crease_edge` ( e5ec04d73c)." (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/4.0/python_api/#:~:text=Vertex%20and%20edge%20crease,and%20crease_edge%20(%20e5ec04d73c).)

[^uyznragqlq]: "The `sculpt_vertex_colors` API has been removed, replaced by `mesh.color_attributes` ( 6805657a39)." (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/4.0/python_api/#:~:text=The%20sculpt_vertex_colors%20API%20has,by%20mesh.color_attributes%20(%206805657a39).)

[^ydt5dj3hpf]: "Other mesh custom data functions redundant with the attribute API have been removed: `vertex_layers_float`, `vertex_layers_int`, `vertex_layers_string`, `polygon_layers_float`, `polygon_layers_int`, `polygon_layers_string` ( d41021a7d4)." (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/4.0/python_api/#:~:text=Other%20mesh%20custom%20data,polygon_layers_int%2C%20polygon_layers_string%20(%20d41021a7d4).)

[^opbupnquxo]: "Mesh.calc_normals` is no longer needed and has been removed ( ab5fc46872)." (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/4.0/python_api/#:~:text=Mesh.calc_normals%20is%20no%20longer,been%20removed%20(%20ab5fc46872).)

[^bryscknc4t]: "Face Maps have been removed, with their values converted automatically to an integer attribute ( 46cf093270)." (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/4.0/python_api/#:~:text=Face%20Maps%20have%20been,integer%20attribute%20(%2046cf093270).)

[^gmcc4y7sam]: "Contrary to the default values of the parameters in Blender 4.0, where some were `True` and others were `False`, in this dataclass there are no defaults, and thus all values need to be specified" (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/4.0/python_api/#:~:text=Contrary%20to%20the%20default,need%20to%20be%20specified)

[^zxwcan3d2q]: "Remove the context override argument to `bpy.ops` in favor of `context.temp_override(..)`" (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/4.0/python_api/#:~:text=Remove%20the%20context%20override,in%20favor%20of%20context.temp_override(..))

[^h7zcpmuge4]: "blf.size()``dpi` argument has been removed ( 9357f7b606)." (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/4.0/python_api/#:~:text=blf.size()dpi%20argument%20has%20been,been%20removed%20(%209357f7b606).)

[^ud3z3ifw4n]: "Remove deprecated `bpy.app.version_char` ( 345fc2b1f6)" (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/4.0/python_api/#:~:text=Remove%20deprecated%20bpy.app.version_char%20(,deprecated%20bpy.app.version_char%20(%20345fc2b1f6))

[^s7lr3aoxfo]: "ParticleSystem.child_nbr` has been renamed to `child_percent` e82ca9b5ff" (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/4.0/python_api/#:~:text=ParticleSystem.child_nbr%20has%20been%20renamed%20to%20child_percent%20e82ca9b5ff)

[^sa2b7obu4d]: "Operator.bl_property` no longer defaults to "type" ( 7bc34283ea)" (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/4.0/python_api/#:~:text=Operator.bl_property%20no%20longer%20defaults,to%20%22type%22%20(%207bc34283ea))

[^oiyttyyvv5]: "Rename `filename` to `filepath` for RNA API calls ( efa4179982)." (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/4.0/python_api/#:~:text=Rename%20filename%20to%20filepath,API%20calls%20(%20efa4179982).)

[^m2oyupocv3]: "Python has been upgraded to version 3.11, matching the VFX platform 2024" (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/4.1/python_api/#:~:text=Python%20has%20been%20upgraded,the%20VFX%20platform%202024)

[^junwi7pvne]: "It affects `bpy.types.LightProbe.type`,`bpy.types.BlendDataProbes.new()` and `bpy.ops.object.lightprobe_add()`." (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/4.1/python_api/#:~:text=It%20affects%20bpy.types.LightProbe.type%2Cbpy.types.BlendDataProbes.new()%20and,affects%20bpy.types.LightProbe.type%2Cbpy.types.BlendDataProbes.new()%20and%20bpy.ops.object.lightprobe_add().)

[^4dwy6gzdst]: "show_data` has been deprecated. Use `use_data_display` instead" (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/4.1/python_api/#:~:text=show_data%20has%20been%20deprecated.%20Use%20use_data_display%20instead)

[^wxf73erj2g]: "use_auto_smooth` is removed. Face corner normals are now used automatically if there are mixed smooth vs." (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/4.1/python_api/#:~:text=use_auto_smooth%20is%20removed.%20Face,are%20mixed%20smooth%20vs.)

[^ubgsy2xp7d]: "`create_normals_split`, `calc_normals_split`, and `free_normals_split` are removed, and are replaced by the simpler `Mesh.corner_normals` collection property" (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/4.1/python_api/#:~:text=create_normals_split%2C%20calc_normals_split%2C%20and%20free_normals_split,simpler%20Mesh.corner_normals%20collection%20property)

[^y5l4uqzxkl]: "MeshLoop.normal` is now a read-only property. Custom normals should be created by `normals_split_custom_set` or `normals_split_custom_set_from_vertices`." (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/4.1/python_api/#:~:text=MeshLoop.normal%20is%20now%20a,by%20normals_split_custom_set%20or%20normals_split_custom_set_from_vertices.)

[^v4avmsdbue]: "Instead use `node.outputs[some_socket_identifier]` which is more reliable" (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/4.1/python_api/#:~:text=Instead%20use%20node.outputs%5Bsome_socket_identifier%5D%20which%20is%20more%20reliable)

[^zcwsvympjj]: "The `displacement_method` property has moved from `cycles.properties.CyclesMaterialSettings` to `bpy.types.Material` a001cf9f2b" (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/4.1/python_api/#:~:text=The%20displacement_method%20property%20has,cycles.properties.CyclesMaterialSettings%20to%20bpy.types.Material%20a001cf9f2b)

[^44clxyfk7v]: "Strip transform filter type `SUBSAMPLING_3x3` was renamed to `BOX" (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/4.1/python_api/#:~:text=Strip%20transform%20filter%20type%20SUBSAMPLING_3x3%20was%20renamed%20to%20BOX)

[^da5r72bomy]: "The property `brush.gpencil_settings.direction` has been replaced by `brush.direction" (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/4.1/python_api/#:~:text=The%20property%20brush.gpencil_settings.direction%20has%20been%20replaced%20by%20brush.direction)

[^6dv4vepeet]: "an integer can be converted to a float, but a float cannot be assigned to an integer IDProperty), otherwise the assignment fails." (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/4.2/python_api/#:~:text=an%20integer%20can%20be,otherwise%20the%20assignment%20fails.)

[^g5kh3kxa2h]: "Motion Blur settings have been de-duplicated between Cycles and EEVEE and moved to `bpy.types.RenderSettings`." (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/4.2/python_api/#:~:text=Motion%20Blur%20settings%20have,and%20moved%20to%20bpy.types.RenderSettings.)

[^yzzaaaczcu]: "EEVEE (pre 4.2) specific Material settings have been deprecated or aliased where possible" (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/4.2/python_api/#:~:text=EEVEE%20(pre%204.2)%20specific%20Material%20settings%20have%20been%20deprecated%20or%20aliased%20where%20possible)

[^vrmgkirbhy]: "Bloom has been deprecated in EEVEE. ( #123059" (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/4.2/python_api/#:~:text=Bloom%20has%20been%20deprecated%20in%20EEVEE.%20(%20%23123059)

[^ppizzmindi]: "shadow_cube_size` and `shadow_cascade_size` are not used anymore and will be removed in a future release." (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/4.2/python_api/#:~:text=shadow_cube_size%20and%20shadow_cascade_size%20are,in%20a%20future%20release.)

[^bbl2hyazkc]: "Compositor Box/Ellipse Mask node: `width` -> `mask_width` (same for `height" (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/4.2/python_api/#:~:text=Compositor%20Box%2FEllipse%20Mask%20node%3A%20width%20%2D%3E%20mask_width%20(same%20for%20height)

[^rhem7n2egu]: "Shader AOV Output node: `name` -> `aov_name" (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/4.2/python_api/#:~:text=Shader%20AOV%20Output%20node%3A%20name%20%2D%3E%20aov_name)

[^htvzqrcksd]: "Geometry Color node: `color` -> `value" (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/4.2/python_api/#:~:text=Geometry%20Color%20node%3A%20color%20%2D%3E%20value)

[^rflxwkdtxs]: "Unused `parent` argument removed from the `NodeTreeInterface.new_panel` function for creating node group panels." (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/4.2/python_api/#:~:text=Unused%20parent%20argument%20removed,creating%20node%20group%20panels.)

[^t5ygy4grzd]: "Previously there were two operators to add image empties (`object.load_reference_image` and `object.load_background_image`) with a separate operator for dropping (`object.drop_named_image`)." (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/4.2/python_api/#:~:text=Previously%20there%20were%20two,operator%20for%20dropping%20(object.drop_named_image).)

[^2nhe3etxc4]: "view3d.background_image_add` -> `view3d.camera_background_image_add" (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/4.2/python_api/#:~:text=view3d.background_image_add%20%2D%3E%20view3d.camera_background_image_add,-.)

[^gvaxtmmqhn]: "view3d.background_image_remove` -> `view3d.camera_background_image_remove" (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/4.2/python_api/#:~:text=view3d.background_image_remove%20%2D%3E%20view3d.camera_background_image_remove,-.%20Back%20to%20top)

[^qf32ypx4qm]: "The `AUTOSAVE` option has been removed from `bpy.utils.user_resource()` ( 6bfc8612bf)." (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/4.2/python_api/#:~:text=The%20AUTOSAVE%20option%20has,from%20bpy.utils.user_resource()%20(%206bfc8612bf).)
