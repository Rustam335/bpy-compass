import bpy
o = bpy.data.objects['Tri']
assert o.type == 'MESH', o.type
assert o.name in bpy.context.scene.objects, 'Tri is not linked to the scene'
assert len(o.data.polygons) >= 1
