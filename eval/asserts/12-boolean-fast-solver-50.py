import bpy
c = bpy.data.objects['Cube']
m = next(m for m in c.modifiers if m.type == 'BOOLEAN')
assert m.operation == 'DIFFERENCE', m.operation
assert m.solver == 'FLOAT', m.solver
