# Video Sequencer API

VSE Sequence-to-Strip renames (4.4), effect parameter renames (seq1/seq2 to input1/input2 in 4.5), SequenceEditor.sequences to strips, context.selected_sequences to selected_strips, deprecated aliases

In Blender 4.4, all Video Sequence Editor (VSE) type names were renamed from `Sequence`-suffixed to `Strip`-suffixed, and the associated property names were updated to match [^n6tmzkxdkn].

## Type renames (4.4)

All `bpy.types.*Sequence` classes became `bpy.types.*Strip`. Examples:

| Old name (≤4.3) | New name (4.4+) |
|---|---|
| `ImageSequence` | `ImageStrip` |
| `MovieSequence` | `MovieStrip` |
| `bpy.types.Sequence` (base) | `bpy.types.Strip` |

The old names remain as deprecated aliases but should not be used in new code [^vrqyoh3byh].

## Property renames (4.4)

| Old property (≤4.3) | New property (4.4+) |
|---|---|
| `SequenceEditor.sequences` | `SequenceEditor.strips` |
| `context.selected_sequences` | `context.selected_strips` |

**Before (≤4.3):**
```python
for s in scene.sequence_editor.sequences:
    print(type(s).__name__)
```

**After (4.4+):**
```python
for s in scene.sequence_editor.strips:
    print(type(s).__name__)
```

## Effect strip input renames (4.5)

Effect strip inputs `seq1` / `seq2` were renamed to `input1` / `input2` in Blender 4.5. Update any code that reads or writes these attributes on effect strips (e.g., `CrossStrip`, `GlowStrip`, etc.).

## Migration notes

- The old `Sequence`-based names are deprecated aliases in 4.4 and may be removed in a future release; replace them proactively.
- `context.selected_sequences` → `context.selected_strips` affects operators and panels that iterate selected strips.
- The base class rename (`bpy.types.Sequence` → `bpy.types.Strip`) affects `isinstance()` checks and type annotations in add-on code.

[^n6tmzkxdkn]: "All video-sequencer 'Sequence' types were renamed to 'Strip' in 4.4 (ImageSequence → ImageStrip, MovieSequence → MovieStrip" (apiChange-sequence-to-strip, line 7)

[^vrqyoh3byh]: "The old property names are deprecated aliases" (apiChange-sequence-to-strip, line 7)
