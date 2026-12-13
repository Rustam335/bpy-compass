import bpy
s = bpy.context.scene
assert s.render.engine == 'BLENDER_EEVEE_NEXT', s.render.engine
assert (s.render.resolution_x, s.render.resolution_y) == (640, 480)
