---
title: "Blender 4.4: curated bpy API changes"
version: "4.4"
topic: "api-changes"
source: "https://developer.blender.org/docs/release_notes/4.4/python_api/"
license: "MIT (curated from the release notes linked in each section)"
---

# Blender 4.4: curated bpy API changes

## bpy.types.Action.fcurves / Action.groups / Action.id_root

- Kind: behavior in Blender 4.4
- Area: animation
- Replacement: `Action.layers[0].strips[0].channelbag(slot).fcurves`
- Source: https://developer.blender.org/docs/release_notes/4.4/python_api/

4.4 introduced slotted actions. Action.fcurves, groups and id_root still work as a legacy API but are deprecated; assigning animation_data.action may not auto-assign a slot, so set animation_data.action_slot explicitly.

**Before 4.4**

```python
fc = obj.animation_data.action.fcurves.new("location", index=0)
```

**From 4.4**

```python
action = obj.animation_data.action
slot = obj.animation_data.action_slot
bag = action.layers[0].strips[0].channelbag(slot, ensure=True)
fc = bag.fcurves.new("location", index=0)
```

## bpy.types.Sequence / SequenceEditor.sequences / context.selected_sequences

- Kind: renamed in Blender 4.4
- Area: python-api
- Replacement: `bpy.types.Strip / SequenceEditor.strips / context.selected_strips`
- Source: https://developer.blender.org/docs/release_notes/4.4/python_api/

All video-sequencer 'Sequence' types were renamed to 'Strip' in 4.4 (ImageSequence → ImageStrip, MovieSequence → MovieStrip, ...). The old property names are deprecated aliases.

**Before 4.4**

```python
for s in scene.sequence_editor.sequences:
    print(type(s).__name__)
```

**From 4.4**

```python
for s in scene.sequence_editor.strips:
    print(type(s).__name__)
```
