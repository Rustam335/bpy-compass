# Mesh Data Structures & BMesh

Tessface removal and loop_triangles, corner/edge attributes, bevel weights and creases as generic attributes, calc_normals removal, auto_smooth removal and Smooth by Angle modifier, UV seam and UV selection APIs, BMesh operator flag changes, normals_split_custom_set

## Tessface removal → loop_triangles (2.80)

`mesh.tessfaces` and `mesh.calc_tessface()` were removed in 2.80. The replacement is `mesh.loop_triangles` (accessed after `mesh.calc_loop_triangles()`), which tessellates to triangles only [^edxlge5yzw]:

**Before (2.7x):**
```python
mesh.calc_tessface()
for face in mesh.tessfaces:
    for vert_index in face.vertices:
        print(mesh.vertices[vert_index].co)
```

**After (2.8x+):**
```python
mesh.calc_loop_triangles()
for tri in mesh.loop_triangles:
    for vert_index in tri.vertices:
        print(mesh.vertices[vert_index].co)
```

UV and vertex-color data also migrated: `mesh.tessface_uv_textures` and `mesh.uv_textures` are gone; use `mesh.uv_layers` with loop indices instead [^wmeigkea6h]:

```python
for uv_layer in mesh.uv_layers:
    for tri in mesh.loop_triangles:
        for loop_index in tri.loops:
            print(uv_layer.data[loop_index].uv)
```

## BMesh operator flags (2.80)

BMesh operator enumerators and flags changed from **integer** arguments to **string** enumerators in 2.80 [^h4rb2xchwk]:

```python
# 2.7x — integer
bmesh.ops.mirror(bm, geom=verts, axis=1)

# 2.8x+ — string
bmesh.ops.mirror(bm, geom=verts, axis='Y')
```

## calc_normals removal (4.0)

`Mesh.calc_normals()` was removed in 4.0 [^2lgwgxzcoo]. Normals are now computed on demand; read them directly without any setup call:

```python
# Before (up to 3.x)
mesh.calc_normals()
n = mesh.vertices[0].normal

# After (4.0+) — no call needed
n = mesh.vertices[0].normal
```

Access normals via `vertex.normal`, `polygon.normal`, `Mesh.vertex_normals`, or `Mesh.polygon_normals`.

## calc_normals_split removal (4.1)

`Mesh.calc_normals_split()`, `create_normals_split()`, and `free_normals_split()` were all removed in 4.1 [^x4rxtqq3m7]. Per-corner normals are now accessed through the read-only `Mesh.corner_normals` collection, and custom normals are set with `normals_split_custom_set()`:

```python
# Before (up to 4.0)
mesh.calc_normals_split()
n = mesh.loops[0].normal

# After (4.1+)
n = mesh.corner_normals[0].vector
```

## use_auto_smooth / auto_smooth_angle removal (4.1)

`Mesh.use_auto_smooth` and `Mesh.auto_smooth_angle` were removed in 4.1 [^sihkjuhxvq]. Face-corner normals are used automatically when smooth and flat faces are mixed. Angle-based smoothing is now handled by an operator, not mesh properties.

**Correct replacement (4.1+):**
```python
import math
obj = bpy.data.objects['Cube']
bpy.context.view_layer.objects.active = obj
obj.select_set(True)
# 4.1: bpy.ops.object.shade_auto_smooth(angle=math.radians(30))
# 4.2+: renamed (both names still work in 4.5 and 5.0)
bpy.ops.object.shade_smooth_by_angle(angle=math.radians(30))
```

This operator sets `use_smooth` on faces and writes the boolean `sharp_edge` edge attribute. It acts on the active/selected objects and **adds no modifier** [^rpycxijwoi].

> **Important:** There is **no** modifier type `'SMOOTH_BY_ANGLE'`. Calling `obj.modifiers.new(name, 'SMOOTH_BY_ANGLE')` raises `TypeError` on every version. The 'Smooth by Angle' node-group from the Essentials library can optionally be added as a geometry-nodes modifier via `bpy.ops.object.modifier_add_node_group`, but this is distinct from the operator above.

**Before (up to 4.0):**
```python
mesh.use_auto_smooth = True
mesh.auto_smooth_angle = math.radians(30)
```

[^edxlge5yzw]: "mesh.calc_loop_triangles() for tri in mesh.loop_triangles: for vert_index in tri.vertices: print(mesh.vertices[vert_index].co" (Mesh - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/2.80/python_api/mesh_api/#:~:text=mesh.calc_loop_triangles()%20for%20tri%20in,vert_index%20in%20tri.vertices%3A%20print(mesh.vertices%5Bvert_index%5D.co)

[^wmeigkea6h]: "UVs and vertex colors no longer have their own arrays, instead the loop indices can be used for access consistent with polygons." (Mesh - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/2.80/python_api/mesh_api/#:~:text=UVs%20and%20vertex%20colors,access%20consistent%20with%20polygons.)

[^h4rb2xchwk]: "In 2.8x this has been changed to string enumerators" (Mesh - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/2.80/python_api/mesh_api/#:~:text=In%202.8x%20this%20has,changed%20to%20string%20enumerators)

[^2lgwgxzcoo]: "Mesh.calc_normals() was removed in 4.0" (apiChange-mesh-calc-normals, line 7)

[^x4rxtqq3m7]: "The split-normal helper trio was removed in 4.1" (apiChange-mesh-calc-normals-split, line 7)

[^sihkjuhxvq]: "use_auto_smooth and auto_smooth_angle were removed in 4.1" (apiChange-mesh-use-auto-smooth, line 7)

[^rpycxijwoi]: "It works on the active/selected objects and adds NO modifier" (apiChange-mesh-use-auto-smooth, line 7)
