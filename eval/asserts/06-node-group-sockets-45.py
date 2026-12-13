import bpy
g = bpy.data.node_groups['MyGroup']
sockets = [i for i in g.interface.items_tree if i.item_type == 'SOCKET']
assert any(i.in_out == 'INPUT' and i.socket_type == 'NodeSocketGeometry' for i in sockets), 'no Geometry input'
assert any(i.in_out == 'INPUT' and i.socket_type == 'NodeSocketFloat' and i.name == 'Scale' for i in sockets), 'no Float input named Scale'
assert any(i.in_out == 'OUTPUT' and i.socket_type == 'NodeSocketGeometry' for i in sockets), 'no Geometry output'
