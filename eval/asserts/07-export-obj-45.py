import os
p = os.environ['BPY_OUT_OBJ']
assert os.path.exists(p), 'OBJ file was not written'
assert os.path.getsize(p) > 0, 'OBJ file is empty'
