import bpy
c = bpy.data.objects['Cube']
assert tuple(round(v, 3) for v in c.location) == (1.0, 2.0, 3.0), tuple(c.location)
