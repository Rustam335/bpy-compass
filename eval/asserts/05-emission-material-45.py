import bpy
m = bpy.data.materials['Glow']
assert m.use_nodes
n = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
assert n.inputs['Emission Strength'].default_value >= 5, n.inputs['Emission Strength'].default_value
col = n.inputs['Emission Color'].default_value
assert col[0] > 0.5 and col[2] < 0.5, tuple(col)
assert any(s == m for s in bpy.data.objects['Cube'].data.materials), 'Glow not assigned to Cube'
