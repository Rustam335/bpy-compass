# GPU Module & Drawing API

Migration from bgl immediate-mode OpenGL to gpu module (Batch, Shader, GPUShader), BGL and Image.bindcode deprecation, gpu.shader.create_from_info(), shader variant requirements for lines/points, OpenGL core profile adoption

Blender 2.80 adopted the OpenGL core profile to support EEVEE and the new viewport [^xpktfdq2jp]. This removed immediate-mode drawing and the fixed-function pipeline. Add-ons that called raw OpenGL via `bgl` must migrate to the `gpu` module, which provides a higher-level API designed to remain stable across future graphics backend changes (including Vulkan) [^jz5slgdp3m].

## Core concepts: Batch and Shader

The `gpu` module replaces immediate mode with two key objects [^tgdqqaf5oq]:

- **`gpu.types.GPUBatch`** — describes geometry to draw; can be reused and cached efficiently.
- **`gpu.types.GPUShader`** — describes how geometry is drawn; supports both built-in utility shaders and custom GLSL code.

## API changes by version

### Blender 2.80
- `bgl` direct OpenGL calls still worked but were already discouraged in favour of `gpu` [^d5lysz7l3v].
- Core profile removes immediate mode and fixed-function shading; `gpu.Batch` + `gpu.Shader` are the replacements [^vfxpnahauh].

### Blender 4.5 LTS (breaking, removal targeted at 5.0)
- **`gpu.types.GPUShader` constructor deprecated** — will be removed in Blender 5.0. Use `gpu.shader.create_from_info()` instead [^shbllj3obf].
- **`shader.program` deprecated** — always returns `-1` from 4.5 onwards [^ydaxs5en5h].
- **`INT_TO_FLOAT` inside `GPUVertFormat.attr_add()` deprecated** — attributes using this conversion must be converted to float before data transfer or explicitly inside the shader [^blwg4aw6dl].
- **Non-4-bytes-aligned vertex formats deprecated** — these attribute types will not be supported in 5.0 [^4w3pequew6].
- **Wide/smooth lines with built-in shaders** now require `POLYLINE` shader variants; passing a `GPUBatch` with built-in shaders directly no longer works for wide or smooth lines [^nuyooyugrw].
- **Point drawing with built-in shaders** now requires `POINT` shader variants [^fugxskqqvr].

## Migration summary

| Old form | Version broken | Replacement |
|---|---|---|
| `bgl` immediate-mode OpenGL | 2.80 (discouraged) | `gpu` module (`GPUBatch`, `GPUShader`) |
| `gpu.types.GPUShader(...)` constructor | Deprecated 4.5, removed 5.0 | `gpu.shader.create_from_info()` |
| `shader.program` | Deprecated 4.5 | No replacement; always returns `-1` |
| `GPUVertFormat.attr_add(INT_TO_FLOAT)` | Deprecated 4.5 | Convert to float before transfer or in shader |
| Non-4-bytes-aligned vertex formats | Deprecated 4.5, removed 5.0 | Use 4-byte-aligned attribute types |
| Built-in shaders for wide/smooth lines | Deprecated 4.5 | `POLYLINE` shader variants |
| Built-in shaders for point drawing | Deprecated 4.5 | `POINT` shader variants |

The available `POLYLINE` and `POINT` shader variants are listed in the [`gpu.shader` API documentation](https://docs.blender.org/api/4.5/gpu.shader.html).

[^xpktfdq2jp]: "Blender now uses the OpenGL core profile, which has all the new functionality required by EEVEE and the new viewport." (Draw - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/2.80/python_api/draw_api/#:~:text=Blender%20now%20uses%20the,and%20the%20new%20viewport.)

[^jz5slgdp3m]: "gpu_ provides a higher level API that will be more future proof for upgrades or adoption of new APIs like Vulkan." (Draw - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/2.80/python_api/draw_api/#:~:text=gpu%20provides%20a%20higher,new%20APIs%20like%20Vulkan.)

[^tgdqqaf5oq]: "These replace immediate mode and fixed function shading functionality that is no longer in OpenGL core" (Draw - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/2.80/python_api/draw_api/#:~:text=These%20replace%20immediate%20mode,longer%20in%20OpenGL%20core)

[^d5lysz7l3v]: "We advise addons to use the _gpu_ module instead of directly using OpenGL through the _bgl_ module" (Draw - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/2.80/python_api/draw_api/#:~:text=We%20advise%20addons%20to,through%20the%20bgl%20module)

[^vfxpnahauh]: "However, this new OpenGL version also removes often-used features like immediate mode and the fixed function pipeline, make it much harder to use for simple drawing." (Draw - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/2.80/python_api/draw_api/#:~:text=However%2C%20this%20new%20OpenGL,use%20for%20simple%20drawing.)

[^shbllj3obf]: "gpu.types.GPUShader` constructor is deprecated and will be removed in Blender 5.0" (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/4.5/python_api/#:~:text=gpu.types.GPUShader%20constructor%20is%20deprecated%20and%20will%20be%20removed%20in%20Blender%205.0)

[^ydaxs5en5h]: "shader.program` has been deprecated and will always return `-1" (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/4.5/python_api/#:~:text=shader.program%20has%20been%20deprecated%20and%20will%20always%20return%20%2D1)

[^blwg4aw6dl]: "The attributes using these must be converted to float either before data transfert, or explicitly inside the shader." (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/4.5/python_api/#:~:text=The%20attributes%20using%20these,explicitly%20inside%20the%20shader.)

[^4w3pequew6]: "Using non-4-bytes-aligned vertex formats has been deprecated" (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/4.5/python_api/#:~:text=Using%20non%2D4%2Dbytes%2Daligned%20vertex%20formats%20has%20been%20deprecated)

[^nuyooyugrw]: "Using `GPUBatch` to draw wide lines or smooth lines with builtin shaders now requires using the `POLYLINE` shader variants." (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/4.5/python_api/#:~:text=Using%20GPUBatch%20to%20draw,the%20POLYLINE%20shader%20variants.)

[^fugxskqqvr]: "Draw points with builtin shaders now requires using the `POINT` shader variants" (Python API - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/4.5/python_api/#:~:text=Draw%20points%20with%20builtin%20shaders%20now%20requires%20using%20the%20POINT%20shader%20variants)
