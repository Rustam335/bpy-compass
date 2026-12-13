import bpy
c = bpy.data.objects['Cube']
smooth_faces = all(p.use_smooth for p in c.data.polygons)
has_sharp_attr = 'sharp_edge' in c.data.attributes
has_nodes_mod = any(m.type == 'NODES' for m in c.modifiers)
assert smooth_faces or has_sharp_attr or has_nodes_mod, 'no smooth shading, sharp_edge attribute or Smooth by Angle modifier found'
