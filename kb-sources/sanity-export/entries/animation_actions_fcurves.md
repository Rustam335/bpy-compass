# Actions, F-Curves, Keyframing & NLA

Action and F-curve access, slotted actions with slot assignment and channelbags (4.4/5.0), keyframe insertion, NLA tweak mode, AnimData action tweaking storage, keyframe_insert parameter renames, Action.fcurves/groups/id_root removal and replacements

## Slotted Actions — the 4.4 / 5.0 migration

Blender 4.4 introduced **slotted actions**: F-Curves and Channel Groups are no longer stored directly on `Action` but inside a `ChannelBag` that lives on a `KeyframeStrip` on a `Layer`. The old flat API (`action.fcurves`, `action.groups`, `action.id_root`) was marked deprecated in 4.4 and **removed in Blender 5.0** [^wm7df75n5o].

### Legacy API and replacements

| Legacy (≤4.3, broken in 5.0) | Modern replacement |
|---|---|
| `action.fcurves` | `action.layers[0].strips[0].channelbag(action.slots[0]).fcurves` |
| `action.groups` | `action.layers[0].strips[0].channelbag(action.slots[0]).groups` |
| `action.id_root` | `action.slots[0].target_id_type` |

The `keyframe_insert` parameter `action_group` was renamed to `group_name` in 5.0 [^d4ybuttka4].

### Action and slot assignment (4.4+)

Assigning `animation_data.action = some_action` may **not** auto-assign a slot, leaving the object unanimated. Always follow up with an explicit slot assignment [^h7s5do74jc]:

```python
anim_data.action = some_action
anim_data.action_slot = some_action.slots[0]  # or use action_suitable_slots[0]
```

`anim_data.action_suitable_slots` lists only the slots compatible with the owner's `id_type` — useful when an action carries multiple slots [^qwzieapgw3].

Alternatively, set `anim_data.last_slot_identifier` before assigning the action to control which slot is auto-selected [^4sk43bk3xi].

**NLA strip and Action constraint** assignment (`strip.action = …`, `constraint.action = …`) is backward-compatible: Blender auto-assigns the first slot with a compatible `target_id_type` [^fx53gjtxh3].

### Creating F-Curves on a slotted action (4.4+)

Low-level approach:

```python
import bpy

action = bpy.data.actions.new("SuzanneAction")
slot = action.slots.new(id_type='OBJECT', name="Suzanne")
layer = action.layers.new("Layer")
strip = layer.strips.new(type='KEYFRAME')
channelbag = strip.channelbag(slot, ensure=True)
fcurve = channelbag.fcurves.new("location", index=1)
group = channelbag.groups.new("Object Transform")
fcurve.group = group
```

Convenience approach — let `keyframe_insert` build the full structure automatically [^jeot7pqv6l]:

```python
suzanne = bpy.data.objects["Suzanne"]
suzanne.keyframe_insert("location", index=0)
```

Or use `action.fcurve_ensure_for_datablock()` (requires action already assigned) [^fr6t7c5qe4]:

```python
suzanne.animation_data_create().action = action
loc_x = action.fcurve_ensure_for_datablock(suzanne, "location", index=0)
```

### Finding an existing channelbag (4.4+)

Use `anim_utils.action_get_channelbag_for_slot()` when the object is already animated:

```python
from bpy_extras import anim_utils
channelbag = anim_utils.action_get_channelbag_for_slot(action, suzanne.animation_data.action_slot)
for fcurve in channelbag.fcurves:
    print(f"{fcurve.data_path}[{fcurve.array_index}]")
```

### Iterating F-Curves in 5.0+

`action.fcurves` is gone. Use `anim_utils.action_ensure_channelbag_for_slot()` [^rlcuuprxmx]:

```python
from bpy_extras import anim_utils
bag = anim_utils.action_ensure_channelbag_for_slot(action, obj.animation_data.action_slot)
for fc in bag.fcurves:
    print(fc.data_path)
```

### Slot identifier format

Slot identifiers are prefixed by the ID type, e.g. an object slot named "Suzanne" gets identifier `OBSuzanne` [^rpw6g3nzwb].

---

## 2.80 animation API additions

- **NLA tweak mode:** `anim_data.nla_tweak_strip_time_to_scene()` converts between strip time and scene time [^wydzr75tym].
- **`keyframe_insert` flags added:** `INSERTKEY_REPLACE`, `INSERTKEY_AVAILABLE`, `INSERTKEY_CYCLE_AWARE` [^wfcs2k4op6].
- **`fcurve.is_empty`:** new property; `True` when the curve has no keyframes or useful modifiers and contributes no animation. Such curves are ignored by the evaluation system, so cleanup can be deferred safely [^yjtcgjlxcn].
- **`PoseBone.bone` fix:** `bone.driver_add()` now correctly targets `object.data.animation_data` instead of `object.animation_data` [^z4bfnoxq3u].

[^wm7df75n5o]: "The legacy Action API (fcurves, groups, id_root) was removed in 5.0" (apiChange-action-fcurves-removed, line 7)

[^d4ybuttka4]: "The keyframe_insert 'action_group' parameter was renamed 'group_name" (apiChange-action-fcurves-removed, line 7)

[^h7s5do74jc]: "To force assignment of the first slot of the action, follow up the assignment with `datablock.animation_data.action_slot = some_action.slots[0]`." (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/4.4/python_api/#:~:text=To%20force%20assignment%20of,with%20datablock.animation_data.action_slot%20%3D%20some_action.slots%5B0%5D.)

[^qwzieapgw3]: "anim_data.action_suitable_slots` can be used _after_ the # Action has been assigned; it is a list of action slots of that Action, but only the ones that # are actually compatible with the owner of anim_data" (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/4.4/python_api/#:~:text=anim_data.action_suitable_slots%20can%20be%20used,the%20owner%20of%20anim_data)

[^4sk43bk3xi]: "Alternatively, you can set the 'last-used slot identifier' to determine which slot is auto-assigned" (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/4.4/python_api/#:~:text=Alternatively%2C%20you%20can%20set%20the%20'last%2Dused%20slot%20identifier'%20to%20determine%20which%20slot%20is%20auto%2Dassigned)

[^fx53gjtxh3]: "Setting `strip.action = some_action` or `constraint.action = some_action` will always auto-assign the first slot that has a compatible `target_id_type` ( docs" (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/4.4/python_api/#:~:text=Setting%20strip.action%20%3D%20some_action,compatible%20target_id_type%20(%20docs)

[^jeot7pqv6l]: "Just get the object, and start inserting keys. This will create # the Action, with a layer, keyframe strip, channelbag, slot, and # assign the Action and the slot to Suzanne" (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/4.4/python_api/#:~:text=Just%20get%20the%20object%2C,the%20slot%20to%20Suzanne)

[^fr6t7c5qe4]: "loc_x = action.fcurve_ensure_for_datablock(suzanne, "location", index=0" (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/4.4/python_api/#:~:text=loc_x%20%3D%20action.fcurve_ensure_for_datablock(suzanne%2C%20%22location%22%2C%20index%3D0)

[^rlcuuprxmx]: "Get the channelbag for the slot with bpy_extras.anim_utils.action_ensure_channelbag_for_slot(action, slot) and use its fcurves" (apiChange-action-fcurves-removed, line 7)

[^rpw6g3nzwb]: "slot type=OBJECT name=Suzanne identifier=OBSuzanne" (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/4.4/python_api/#:~:text=slot%20type%3DOBJECT%20name%3DSuzanne%20identifier%3DOBSuzanne)

[^wydzr75tym]: "Added method for conversion between strip and scene time for NLA tweak mode." (Animation - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/2.80/python_api/animation_api/#:~:text=Added%20method%20for%20conversion,for%20NLA%20tweak%20mode.)

[^wfcs2k4op6]: "INSERTKEY_REPLACE`, `INSERTKEY_AVAILABLE`, `INSERTKEY_CYCLE_AWARE`" (Animation - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/2.80/python_api/animation_api/#:~:text=INSERTKEY_REPLACE%2C%20INSERTKEY_AVAILABLE%2C%20INSERTKEY_CYCLE_AWARE,-Added%20a%20new)

[^yjtcgjlxcn]: "Added a new `fcurve.is_empty` property for easily detecting when the curve contributes no animation due to lack of keyframes or useful modifiers, and should be deleted." (Animation - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/2.80/python_api/animation_api/#:~:text=Added%20a%20new%20fcurve.is_empty,and%20should%20be%20deleted.)

[^z4bfnoxq3u]: "The main consequence is that now `object.pose.bones[...].bone.driver_add()` correctly adds the driver to `object.data.animation_data` instead of `object.animation_data" (Animation - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/2.80/python_api/animation_api/#:~:text=The%20main%20consequence%20is,object.data.animation_data%20instead%20of%20object.animation_data)
