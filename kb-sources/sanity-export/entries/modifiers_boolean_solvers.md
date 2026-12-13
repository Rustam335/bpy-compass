# Modifiers & Boolean Solvers

Boolean modifier solvers (FAST/FLOAT, EXACT, MANIFOLD) across versions, context overrides for modifier application, auto-smooth interaction, and general modifier API changes

## Boolean solver values by version

| Blender version | Valid solver values | Default |
|---|---|---|
| 3.6 LTS – 4.4 | `'FAST'`, `'EXACT'` | `'EXACT'` |
| 4.5 LTS | `'FAST'`, `'EXACT'`, `'MANIFOLD'` | `'EXACT'` |
| 5.0+ | `'FLOAT'`, `'EXACT'`, `'MANIFOLD'` | `'EXACT'` |

`'FAST'` was renamed to `'FLOAT'` in Blender 5.0 [^l4imnjwzeq]. Using `'FAST'` on 5.0+ raises a `TypeError`. `'EXACT'` is the safe cross-version choice and is unchanged across all versions [^scsc46n42d].

`'MANIFOLD'` was added in 4.5 as the fastest solver, but requires manifold (watertight) input meshes [^pgvu4hnoae]. Assigning `'MANIFOLD'` on 4.2 or earlier raises `TypeError` [^iv5ga532vh].

## Applying a Boolean modifier from a script

`bpy.ops.object.modifier_apply` acts on the active object and requires a proper context.

**Blender 4.0+ — use `temp_override` (required):**

```python
import bpy

a = bpy.data.objects["A"]
b = bpy.data.objects["B"]

mod = a.modifiers.new("Union", 'BOOLEAN')
mod.operation = 'UNION'
mod.object = b
mod.solver = 'EXACT'   # default; also 'FAST' (≤4.4), 'MANIFOLD' (4.5+), 'FLOAT' (5.0+)

override = {
    "object": a,
    "active_object": a,
    "selected_objects": [a],
    "selected_editable_objects": [a],
}
with bpy.context.temp_override(**override):
    bpy.ops.object.modifier_apply(modifier=mod.name)

bpy.data.objects.remove(b)
```

**Blender 3.x and earlier only — positional dict form (removed in 4.0):**

```python
# Works on 3.x; raises TypeError on 4.0+
bpy.ops.object.modifier_apply(override, modifier=mod.name)
```

Passing a context override dictionary as the first positional argument to any `bpy.ops` operator was deprecated in 3.2 and **removed in 4.0**. On 4.0+ it raises `TypeError`; use `bpy.context.temp_override()` instead.

## Auto-smooth after a boolean

Booleans leave hard edges. The correct way to apply auto-smooth depends on the Blender version:

**4.1+ (current):**
```python
import bpy, math
bpy.ops.object.shade_smooth_by_angle(angle=math.radians(30))
```
The operator `shade_smooth_by_angle` (introduced as `shade_auto_smooth` in 4.1, renamed in 4.2) acts on selected/active objects. It sets face shading and writes the `'sharp_edge'` edge attribute. No modifier is created; `modifiers.new(..., 'SMOOTH_BY_ANGLE')` does not exist and raises `TypeError`.

**3.6 and earlier (removed in 4.1):**
```python
# Raises AttributeError on 4.1+
a.data.use_auto_smooth = True
a.data.auto_smooth_angle = math.radians(30)
```
`Mesh.use_auto_smooth` and `Mesh.auto_smooth_angle` were removed in 4.1.

## Normal recalculation (removed APIs)

- `mesh.calc_normals()` — **removed in 4.0**. Was used to refresh vertex normals after manual edits.
- `mesh.calc_normals_split()` — **removed in 4.1**. Was used to recompute custom split normals.

Neither method exists in 4.0+ / 4.1+ respectively. Normals are now managed automatically or through geometry processing without these explicit calls.

[^l4imnjwzeq]: "The boolean solver enum value 'FAST' was renamed to 'FLOAT' in 5.0 (BooleanModifier and the mesh boolean operators" (apiChange-boolean-solver-fast-to-float, line 7)

[^scsc46n42d]: "EXACT' is unchanged and safe across all versions" (apiChange-boolean-solver-fast-to-float, line 7)

[^pgvu4hnoae]: "4.5 added a third boolean solver, 'MANIFOLD' (fastest, requires manifold meshes" (apiChange-boolean-solver-manifold, line 7)

[^iv5ga532vh]: "MANIFOLD' is a TypeError on 4.2 and earlier" (apiChange-boolean-solver-manifold, line 7)
