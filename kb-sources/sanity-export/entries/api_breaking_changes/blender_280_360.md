# Blender 2.80 & 3.6 Breaking Changes

API breaking changes in Blender 2.80 (addon registration, scene/object/mesh APIs, keyword-only args, matrix op, view layers, collections) and 3.6 (mesh corner attributes, polygon storage, handler callbacks, script directories, AnimData tweaking)

Blender 2.80 was declared an **API-breaking release** — all add-ons and scripts require updates [^kjam25anmr].

## Blender 2.80 Breaking Changes

### Renaming (2.80)

Key terminology renames propagated into the Python API [^owju4rifa5]:

| Old term | New term |
|---|---|
| Lamp | Light |
| Group | Collection |
| Dupli | Instance |
| Render Layer | View Layer |
| User Preferences | Preferences |

### Keyword-only arguments (2.80)

All optional arguments must be passed by keyword; positional passing was removed [^ohkziuf6y7].

```python
# 2.7x (broken in 2.80+)
context.scene.frame_set(10, 0.25)
noise.noise(position, noise.types.BLENDER)

# 2.80+
context.scene.frame_set(10, subframe=0.25)
noise.noise(position, noise_basis='BLENDER')
```

### Matrix multiplication operator (2.80)

`*` for matrix/vector multiplication was replaced by `@` (PEP 465) [^5xahsousk3].

```python
# 2.7x (broken in 2.80+)
result = mat * vec   # raises TypeError in 2.80+

# 2.80+
result = mat @ vec
```

Applies to: `Vector * Vector`, `Quaternion * Vector`, `Matrix * Vector`, `Vector * Matrix`, `Matrix * Matrix` [^j2gxjlzqkj].

**In-place change:** `mat_a *= mat_b` now mutates `mat_a` in-place. In 2.7x it returned a new matrix without modifying the original — scripts relying on that behavior will break [^jn6caxo54g].

### Importing text data blocks (2.80)

The ability to import Blender text data blocks directly as modules was removed. Use `.as_module()` instead:

```python
my_module = bpy.data.text["my_module"].as_module()
```

### Addon registration, Scene/Object/Mesh APIs (2.80)

- **Addon API:** Module and class registration changed; all add-ons must be updated [^p4azjyossm].
- **Scene and Object API:** View layers, collections, selection, and dependency graph systems all changed [^gtzw6vtj2y].
- **Mesh API:** Data structures for triangle tessellation changed [^brvm3u7yva].

---

## Blender 3.6 Breaking Changes

### Script directories (3.6)

`bpy.types.PreferencesFilePaths.script_directory` is deprecated — multiple script directories are now supported [^ypgo4syj43].

| Old | New |
|---|---|
| `bpy.types.PreferencesFilePaths.script_directory` | `bpy.types.script_directories` |
| `bpy.utils.script_path_pref` | `bpy.utils.script_paths_pref` |

### Handler callbacks (3.6)

File load/save handlers now accept a `filepath` argument so the file being loaded or saved is available inside the callback [^ah3osmf57e]. New failure handlers were added:

- `bpy.app.handlers.save_post_fail`
- `bpy.app.handlers.load_post_fail`

`*_pre` handlers now guarantee a `*_post` handler call even on failure [^5fctabun4x].

### Internal mesh format (3.6)

The mesh data structure refactoring (begun in 3.4–3.5) continued [^r65ol7bw7n]:

- **Corner attributes:** Vertex and edge indices for face corners (`MeshLoop`/`MLoop`) are now stored as separate generic attributes named `.corner_vert` and `.corner_edge` [^wxitrzigaf].
- **Polygon storage:** Mesh faces are stored as a single integer internally (replacing `MPoly`). `MeshPolygon.loop_total` is no longer editable; change face size via the next face's `loop_start` instead [^jqlxcduqdi].
- **Edge storage:** Edges are now stored in a generic attribute named `.edge_verts` with a new 2D integer vector attribute type [^clopo6gbsq].
- **UV seams:** Stored as a generic attribute `.uv_seam` on the edge domain [^dhbmskyuqy].
- **Face shading:** Smooth/sharp status stored as generic attribute `sharp_face`. Meshes created from scratch (not via `from_pydata`) are now **smooth by default**. Use new helpers `Mesh.shade_flat()` / `Mesh.shade_smooth()` to control shading [^xug2kq6gsu].

### AnimData tweaking (3.6)

`AnimData` gained a new `action_tweak_storage` property that exposes the temporary storage used to stash the main action when tweaking an NLA clip [^55qbxsviby].

### Node socket utility (3.6)

New `bpy_extras.node_utils.connect_sockets()` function allows creating links between virtual (grayed-out) sockets in Group Input and Group Output nodes [^thvmn46b2j].

[^kjam25anmr]: "Blender 2.80 is an API breaking release" (Blender 2.80: Python API Changes - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/2.80/python_api/#:~:text=Blender%202.80%20is%20an%20API%20breaking%20release)

[^owju4rifa5]: "A few terms have been renamed in the user interface, and the Python API follows along." (Blender 2.80: Python API Changes - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/2.80/python_api/#:~:text=A%20few%20terms%20have,Python%20API%20follows%20along.)

[^ohkziuf6y7]: "All optional arguments must be given as keywords and cannot be passed by position:" (Blender 2.80: Python API Changes - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/2.80/python_api/#:~:text=All%20optional%20arguments%20must,be%20passed%20by%20position%3A)

[^5xahsousk3]: "Matrix multiplication previously used `*`, scripts should now use `@` for multiplication (per PEP 465" (Blender 2.80: Python API Changes - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/2.80/python_api/#:~:text=Matrix%20multiplication%20previously%20used,multiplication%20(per%20PEP%20465)

[^j2gxjlzqkj]: "This applies to: - `Vector * Vector` - `Quaternion * Vector` - `Matrix * Vector` - `Vector * Matrix` - `Matrix * Matrix" (Blender 2.80: Python API Changes - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/2.80/python_api/#:~:text=This%20applies%20to%3A%20Vector,Vector%20Matrix%20Matrix%20Matrix)

[^jn6caxo54g]: "Note that `mat_a *= mat_b` did not change the original matrix, now in 2.8 it does (matching other types - Vector and Python lists for example)." (Blender 2.80: Python API Changes - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/2.80/python_api/#:~:text=Note%20that%20mat_a%20%3D,Python%20lists%20for%20example).)

[^p4azjyossm]: "Module and class registration has been changed, all addons need to be updated to handle these." (Blender 2.80: Python API Changes - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/2.80/python_api/#:~:text=Module%20and%20class%20registration,updated%20to%20handle%20these.)

[^gtzw6vtj2y]: "The new view layers, collections, selection and dependency graph systems require updates to scripts." (Blender 2.80: Python API Changes - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/2.80/python_api/#:~:text=The%20new%20view%20layers%2C,require%20updates%20to%20scripts.)

[^brvm3u7yva]: "A few changes were made to the Mesh API, mainly the data structures for triangles tessellation." (Blender 2.80: Python API Changes - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/2.80/python_api/#:~:text=A%20few%20changes%20were,structures%20for%20triangles%20tessellation.)

[^ypgo4syj43]: "Multiple script directory paths can now be configured in the Preferences ( _File Paths_ section)." (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/3.6/python_api/#:~:text=Multiple%20script%20directory%20paths,(%20File%20Paths%20section).)

[^ah3osmf57e]: "File load handlers (`save_{pre/post/post_fail}`, `load_{pre/post/post_fail}`) now accept a filepath argument so the file being loaded or saved is known ( 46be42f6b1)" (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/3.6/python_api/#:~:text=File%20load%20handlers%20(save%7Bpre%2Fpost%2Fpost_fail%7D%2C,is%20known%20(%2046be42f6b1))

[^5fctabun4x]: "Added `bpy.app.handlers` (`save_post_fail`, `load_post_fail`), so the `*_pre` handles will always call a `*_post` handler, even on failure ( 46be42f6b1)." (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/3.6/python_api/#:~:text=Added%20bpy.app.handlers%20(save_post_fail%2C%20load_post_fail)%2C,on%20failure%20(%2046be42f6b1).)

[^r65ol7bw7n]: "The mesh data structure refactoring from earlier releases has continued in 3.6." (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/3.6/python_api/#:~:text=The%20mesh%20data%20structure,has%20continued%20in%203.6.)

[^wxitrzigaf]: "The vertex and edge indices stored for mesh face corners (`MeshLoop`/`MLoop`) are now stored as separate attributes, named `.corner_vert` and `.corner_edge` ( 16fbadde36)." (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/3.6/python_api/#:~:text=The%20vertex%20and%20edge,and%20.corner_edge%20(%2016fbadde36).)

[^jqlxcduqdi]: "Mesh faces (polygons) are now stored with a single integer internally, rather than the `MPoly` type." (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/3.6/python_api/#:~:text=Mesh%20faces%20(polygons)%20are,than%20the%20MPoly%20type.)

[^clopo6gbsq]: "Mesh edges are now stored in a generic attribute named `.edge_verts` ( 2a4323c2f5)." (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/3.6/python_api/#:~:text=Mesh%20edges%20are%20now,named%20.edge_verts%20(%202a4323c2f5).)

[^dhbmskyuqy]: "UV seams are now stored as a generic attribute, accessible with the `.uv_seam` name on the edge domain ( cccf91ff83)." (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/3.6/python_api/#:~:text=UV%20seams%20are%20now,edge%20domain%20(%20cccf91ff83).)

[^xug2kq6gsu]: "The smooth/sharp status for faces is now stored as a generic attribute with the `sharp_face` name ( 5876573e14)." (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/3.6/python_api/#:~:text=The%20smooth%2Fsharp%20status%20for,sharp_face%20name%20(%205876573e14).)

[^55qbxsviby]: "New `action_tweak_storage` property in `AnimData`, which exposes the temporary storage used to stash the main action when tweaking an NLA clip ( 997ad50b49)." (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/3.6/python_api/#:~:text=New%20action_tweak_storage%20property%20in,NLA%20clip%20(%20997ad50b49).)

[^thvmn46b2j]: "New `bpy_extras.node_utils.connect_sockets()` function to allow creating links between virtual sockets (grayed out sockets in Group Input and Group Output nodes) ( 81815681d0)." (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/3.6/python_api/#:~:text=New%20bpy_extras.node_utils.connect_sockets()%20function%20to,Output%20nodes)%20(%2081815681d0).)
