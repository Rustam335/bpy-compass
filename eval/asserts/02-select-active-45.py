import bpy
c = bpy.data.objects['Cube']
assert c.select_get(), 'Cube not selected'
assert bpy.context.view_layer.objects.active == c, 'Cube not active'
assert all(not o.select_get() for o in bpy.context.scene.objects if o != c), 'other objects still selected'
