import bpy
c = bpy.data.objects['Cube']
assert not any(m.type == 'BOOLEAN' for m in c.modifiers), 'Boolean modifier was not applied'
assert len(c.data.vertices) > 8, 'mesh still has only the original 8 vertices'
