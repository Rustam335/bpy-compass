# Bone Collections, Armatures & Pose API

Bone layers replaced by bone collections (4.0), armature.collections.new/assign, PoseBone utilities, bone matrix helpers (MatrixFromAxisRoll, bbone_segment_matrix), shape key locking

## Bone Layers → Bone Collections (4.0)

In Blender 4.0, the fixed 32-slot bone layer system and bone groups were removed and replaced by named bone collections [^iygt3znvfl].

**Before (≤ 3.x):**
```python
bone.layers = [i == 1 for i in range(32)]
# bone group assigned via PoseBone.bone_group
```

**After (4.0+):**
```python
coll = armature.collections.new("Deform")
coll.assign(bone)
```

Relevant types: `bpy.types.Armature.collections`, `bpy.types.Bone.collections`. The old `Bone.layers`, `Armature.layers`, and `PoseBone.bone_group` properties are gone as of 4.0 [^iygt3znvfl].

## PoseBone.bone Fix (2.80)

`PoseBone.bone` now correctly sets `id_data` of its result to the Armature ID instead of the armature Object [^kt6cd2q6fw]. Practical impact:

- **2.7x:** `object.pose.bones[0].bone` → resolves under `bpy.data.objects['Armature'].pose.bones["Bone"].bone`
- **2.80+:** `object.pose.bones[0].bone` → resolves under `bpy.data.armatures['Armature'].bones["Bone"]`

As a result, `object.pose.bones[...].bone.driver_add()` now correctly adds the driver to `object.data.animation_data` instead of `object.animation_data` [^ee2si4eaaj].

## Bone Matrix Utilities (2.80)

New utility methods added to `Bone` and `PoseBone` for bone roll math and B-Bone shape [^syoko6krsm]:

- `Bone.MatrixFromAxisRoll()` — build a bone matrix from axis and roll angle
- `Bone.AxisRollFromMatrix()` — extract axis and roll from a matrix
- `pose_bone.bbone_segment_matrix()` — get the matrix for a B-Bone segment
- `pose_bone.compute_bbone_handles()` — compute B-Bone handle positions

Parent-child transformation math with arbitrary matrices [^ufarqmx64q]:

- `bone.convert_local_to_pose()` — convert from local bone space to pose space

## Shape Key and Hook Utilities (2.80)

- `object.shape_key_clear()` — deletes all shape keys of an object at once [^bjlor6qmn2].
- `hook.vertex_indices` / `hook.vertex_indices_set()` — Hook Modifier now provides direct access to the bound vertex index array [^loanf3jwbh].

## Keyframing Additions (2.80)

For NLA and keyframe scripting additions in 2.80 (`anim_data.nla_tweak_strip_time_to_scene()`, `INSERTKEY_*` flags, `fcurve.is_empty`), see the animation/actions/fcurves area of the knowledge base — those are outside the armature/bone scope of this entry [^ucmu6xrfff].

[^iygt3znvfl]: "Fixed 32 bone layers and bone groups were replaced by named bone collections in 4.0" (apiChange-bone-layers, line 7)

[^kt6cd2q6fw]: "The `PoseBone.bone` property now correctly sets `id_data` of its result to the Armature ID, instead of keeping it pointing at the armature Object ( 1c106e18)." (Animation - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/2.80/python_api/animation_api/#:~:text=The%20PoseBone.bone%20property%20now,armature%20Object%20(%201c106e18).)

[^ee2si4eaaj]: "The main consequence is that now `object.pose.bones[...].bone.driver_add()` correctly adds the driver to `object.data.animation_data` instead of `object.animation_data`." (Animation - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/2.80/python_api/animation_api/#:~:text=The%20main%20consequence%20is,object.data.animation_data%20instead%20of%20object.animation_data.)

[^syoko6krsm]: "Bone and PoseBone have new utility methods for bone roll math and B-Bone shape." (Animation - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/2.80/python_api/animation_api/#:~:text=Bone%20and%20PoseBone%20have,math%20and%20B%2DBone%20shape.)

[^ufarqmx64q]: "Bone provides access to the parent-child transformation math with arbitrary matrices." (Animation - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/2.80/python_api/animation_api/#:~:text=Bone%20provides%20access%20to,math%20with%20arbitrary%20matrices.)

[^bjlor6qmn2]: "New method to delete all Shape Keys of an object at once" (Animation - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/2.80/python_api/animation_api/#:~:text=New%20method%20to%20delete%20all%20Shape%20Keys%20of%20an%20object%20at%20once)

[^loanf3jwbh]: "Hook Modifier now provides direct access to the bound vertex index array." (Animation - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/2.80/python_api/animation_api/#:~:text=Hook%20Modifier%20now%20provides,bound%20vertex%20index%20array.)

[^ucmu6xrfff]: "Added method for conversion between strip and scene time for NLA tweak mode. ( 27d097e9) - `anim_data.nla_tweak_strip_time_to_scene" (Animation - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/2.80/python_api/animation_api/#:~:text=Added%20method%20for%20conversion,mode.%20(%2027d097e9)%20anim_data.nla_tweak_strip_time_to_scene)
