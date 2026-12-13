# Add-on Development & Registration

bl_info/manifest (4.2), class registration, bl_idname conventions, property annotations, preferences API renames, temp_override; UI panels, sub-panels, active tools, icon renames, layout panels (4.1+); bpy.app.timers, handler callbacks (3.6), asset context renames, AssetRepresentation

## bl_info and Version Requirements (2.80+)

The `"blender"` key in `bl_info` must use the full three-part tuple. For Blender 2.80, set `"blender": (2, 80, 0)` — **not** `(2, 8, 0)` or `(2, 79, 0)`. An incorrect value produces: `Exception: Add-on 'ADDON_NAME' has not been upgraded to 2.8, ignoring` [^rssjl2j7kp].

## Class Registration (2.80+)

`bpy.utils.register_module` was **removed in 2.80**. Add-ons must maintain an explicit `classes` tuple/list and register each class individually [^j4eh43vjiv]:

```python
classes = (
    FooClass,
    BarClass,
    BazClass,
)

def register():
    from bpy.utils import register_class
    for cls in classes:
        register_class(cls)

def unregister():
    from bpy.utils import unregister_class
    for cls in reversed(classes):
        unregister_class(cls)
```

Alternatively, use the `bpy.utils.register_classes_factory(classes)` helper to generate both functions automatically. When registering a single class, the tuple must still have a trailing comma to avoid `TypeError: 'RNAMetaPropGroup' object is not iterable` [^atq7ukz543].

Registered add-on classes are no longer available in `bpy.types` (except subclasses of Header, Menu, Operator, Panel, UIList). Import your own module to access classes directly [^3u3thnkych].

## bl_idname Naming Conventions (2.80+)

2.80 enforces `UPPER_CASE_{SEPARATOR}_mixed_case` for `bl_idname`. For headers, menus, and panels the `bl_idname` must match the class name. Operator convention is unchanged from 2.7x [^7ho7es44jl].

| Class type | Separator | Example |
|------------|-----------|---------|
| Header | `_HT_` | `SOME_HEADER_HT_my_header` |
| Menu | `_MT_` | `MYADDON_MT_MyFancyTool` |
| Operator | `_OT_` | `OBJECT_OT_fancy_tool` → `bl_idname = "object.fancy_tool"` |
| Panel | `_PT_` | `PANEL123_PT_myPanel` |
| UIList | `_UL_` | — |

Menu regex: `[A-Z][A-Z0-9_]*_MT_[A-Za-z0-9_]+` [^gmuazygwyh].

## Property Annotations (2.80+)

`bpy.props` properties must use Python type-annotation syntax (`:`) instead of assignment (`=`) [^scdqa4xxtw]:

```python
# 2.7x (broken in 2.80+)
class MyOperator(Operator):
    value = IntProperty()

# 2.80+
class MyOperator(Operator):
    value: IntProperty()
```

Using `=` in 2.80+ produces: `Warning: class Foo "contains a property which should be an annotation!"` [^54gt5qoc5q].

## Preferences API Renames (2.80+)

`bpy.context.user_preferences` was renamed to `bpy.context.preferences` in 2.80. Several sub-members also moved:

| Old | New |
|-----|-----|
| `bpy.context.user_preferences` | `bpy.context.preferences` |
| `system.use_weight_color_range` | `view.use_weight_color_range` |
| `system.weight_color_range` | `view.weight_color_range` |
| `system.color_picker_type` | `view.color_picker_type` |
| `view.use_quit_dialog` | `view.use_save_prompt` |
| `view.use_mouse_depth_navigate` | `input.use_mouse_depth_navigate` |
| `view.use_mouse_depth_cursor` | `input.use_mouse_depth_cursor` |
| `view.use_cursor_lock_adjust` | `input.use_cursor_lock_adjust` |
| `view.use_camera_lock_parent` | `input.use_camera_lock_parent` |
| `view.use_zoom_to_mouse` | `input.use_zoom_to_mouse` |
| `view.use_auto_perspective` | `input.use_auto_perspective` |
| `view.use_rotate_around_active` | `input.use_rotate_around_active` |
| `system.use_text_antialiasing` | `view.use_text_antialiasing` |
| `system.text_hinting` | `view.text_hinting` |
| `system.font_path_ui` | `view.font_path_ui` |
| `system.font_path_ui_mono` | `view.font_path_ui_mono` |
| `system.use_international_fonts` | `view.use_international_fonts` |
| `system.language` | `view.language` |
| `system.use_translate_tooltips` | `view.use_translate_tooltips` |
| `system.use_translate_interface` | `view.use_translate_interface` |
| `system.use_translate_new_dataname` | `view.use_translate_new_dataname` |
| `input.show_ui_keyconfig` | `keymap.show_ui_keyconfig` |
| `input.active_keyconfig` | `keymap.active_keyconfig` |
| `system.author` | `filepaths.author` |
| `system.use_scripts_auto_execute` | `filepaths.use_scripts_auto_execute` |
| `system.use_tabs_as_spaces` | `filepaths.use_tabs_as_spaces` |

Undo settings were moved in the UI but their Python paths were intentionally kept unchanged for compatibility [^xvlmj76kex].

## Context Override / temp_override (4.0)

Passing a context override dict as the first positional argument to an operator was **deprecated in 3.2** and **removed in 4.0** [^yek3dsruk2]:

```python
# Before (removed in 4.0)
override = {"object": obj, "active_object": obj}
bpy.ops.object.modifier_apply(override, modifier="Boolean")

# After (4.0+)
with bpy.context.temp_override(object=obj, active_object=obj):
    bpy.ops.object.modifier_apply(modifier="Boolean")
```

Replacement: `bpy.types.Context.temp_override` [^qzj5g46tx2].

## Timer API (2.80+)

`bpy.app.timers` was added in 2.80. Use cases include executing a function every X seconds, executing a function after a delay, or executing a function multiple times with different delays in between [^y2twvojy3g].

## UI Panels and Layout (2.80+)

### Toolbar migration

The 2.80 3D viewport toolbar now only contains active tools. Old 2.7x add-ons that lived in the toolbar should migrate to one of [^5ljymmvmtk]:
- **Sidebar panels** — register tabs/panels in the sidebar (N-panel) for persistent UI.
- **Active tools** — convert to the active tool system for interactive viewport tools.
- **Menus** — add commands to header/context menus with settings in the adjust-last-operation popup.

### Single-column layout

Set `layout.use_property_split = True` in `draw()` for single-column property display, consistent with Blender's own UI [^74f2e6c7g3].

### Sub-panels (2.80+)

Create sub-panels by setting `bl_parent_id` on a child panel class to the `bl_idname` of the parent [^ytkyzcxwz3]:

```python
class RENDER_PT_color_management(RenderButtonsPanel, Panel):
    bl_label = "Color Management"

class RENDER_PT_color_management_curves(RenderButtonsPanel, Panel):
    bl_label = "Use Curves"
    bl_parent_id = "RENDER_PT_color_management"
```

### Icon renames (2.80)

Key icon identifier renames [^ymcxbo7bsi]:

| Old | New |
|-----|-----|
| `ZOOMIN` | `ADD` |
| `ZOOMOUT` | `REMOVE` |
| `NEW` | `FILE_NEW` |
| `LAMP` | `LIGHT` |
| `LAMP_DATA` | `LIGHT_DATA` |
| `OUTLINER_OB_LAMP` | `OUTLINER_OB_LIGHT` |
| `OUTLINER_DATA_LAMP` | `OUTLINER_DATA_LIGHT` |
| `LAMP_POINT` | `LIGHT_POINT` |
| `LAMP_SUN` | `LIGHT_SUN` |
| `LAMP_SPOT` | `LIGHT_SPOT` |
| `LAMP_AREA` | `LIGHT_AREA` |
| `VISIBLE_IPO_ON` | `HIDE_OFF` |
| `VISIBLE_IPO_OFF` | `HIDE_ON` |
| `SCRIPTWIN` | `PREFERENCES` |
| `CURSOR` | `PIVOT_CURSOR` |
| `FULLSCREEN` | `WINDOW` |
| `ORTHO` | `XRAY` |
| `SOLID` | `SHADING_SOLID` |
| `WIRE` | `SHADING_WIRE` |
| `IPO` | `GRAPH` |
| `OOPS` | `OUTLINER` |

Several icons were also **removed** with no direct replacement: `EDIT`, `GAME`, `RADIO`, `MANIPUL`, `BORDER_LASSO`, `MAN_TRANS`, `MAN_ROT`, `MAN_SCALE`, among others. Use the built-in Icon Viewer add-on to browse current identifiers [^enzhu3i7ig].

[^rssjl2j7kp]: "Exception: Add-on 'ADDON_NAME' has not been upgraded to 2.8, ignoring" (Addons - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/2.80/python_api/addons/#:~:text=Exception%3A%20Add%2Don%20'ADDON_NAME'%20has%20not%20been%20upgraded%20to%202.8%2C%20ignoring)

[^j4eh43vjiv]: "Add-on's should assign their classes to a tuple or list and register/unregister them directly." (Addons - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/2.80/python_api/addons/#:~:text=Add%2Don's%20should%20assign%20their,and%20register%2Funregister%20them%20directly.)

[^atq7ukz543]: "Tip**: If you need to register only one class, then add a trailing "," to the classes list." (Addons - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/2.80/python_api/addons/#:~:text=Tip%3A%20If%20you%20need,to%20the%20classes%20list.)

[^3u3thnkych]: "Instead addons can import their own modules and access the classes directly." (Addons - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/2.80/python_api/addons/#:~:text=Instead%20addons%20can%20import,access%20the%20classes%20directly.)

[^7ho7es44jl]: "For operator `bl_idname`, the same naming conventions as in 2.7x remain" (Addons - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/2.80/python_api/addons/#:~:text=For%20operator%20bl_idname%2C%20the%20same%20naming%20conventions%20as%20in%202.7x%20remain)

[^gmuazygwyh]: "The `bl_idname` convention is: `UPPER_CASE_{SEPARATOR}_mixed_case`, in the case of a menu the regular expression is: `````[A-Z][A-Z0-9_]*_MT_[A-Za-z0-9" (Addons - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/2.80/python_api/addons/#:~:text=The%20bl_idname%20convention%20is%3A,regular%20expression%20is%3A%20%5BA%2DZ%5D%5BA%2DZ0%2D9%5DMT%5BA%2DZa%2Dz0%2D9)

[^scdqa4xxtw]: "Classes that contain properties from `bpy.props` now use Python's type annotations (see PEP 526) and should be assigned using a single colon `:` in Blender 2.8x instead of equals `=` as was done in 2.7x" (Addons - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/2.80/python_api/addons/#:~:text=Classes%20that%20contain%20properties,was%20done%20in%202.7x)

[^54gt5qoc5q]: "Warning: class Foo "contains a property which should be an annotation" (Addons - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/2.80/python_api/addons/#:~:text=Warning%3A%20class%20Foo%20%22contains%20a%20property%20which%20should%20be%20an%20annotation)

[^xvlmj76kex]: "Note that even though the undo settings were moved to a different section too, decision was to keep their Python paths untouched." (Preferences - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/2.80/python_api/preferences_api/#:~:text=Note%20that%20even%20though,their%20Python%20paths%20untouched.)

[^yek3dsruk2]: "Passing a context override dict as the first positional argument to an operator was deprecated in 3.2 and removed in 4.0" (apiChange-bpy-ops-context-override-dict, line 7)

[^qzj5g46tx2]: "Wrap the call in context.temp_override(...) instead" (apiChange-bpy-ops-context-override-dict, line 7)

[^y2twvojy3g]: "execute a function multiple times with different delays in between" (Timer - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/2.80/python_api/timer_api/#:~:text=execute%20a%20function%20multiple%20times%20with%20different%20delays%20in%20between)

[^5ljymmvmtk]: "In 2.7x, there was a convention to put all addons inside the toolbar (T-key)." (User Interface Design - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/2.80/python_api/ui_design/#:~:text=In%202.7x%2C%20there%20was,inside%20the%20toolbar%20(T%2Dkey).)

[^74f2e6c7g3]: "layout.use_property_split = True # Active single-column layout" (User Interface - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/2.80/python_api/ui_api/#:~:text=layout.use_property_split%20%3D%20True%20%23%20Active%20single%2Dcolumn%20layout)

[^ytkyzcxwz3]: "Sub panels are created by adding a `bl_parent_id` referring to the parent panel" (User Interface - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/2.80/python_api/ui_api/#:~:text=Sub%20panels%20are%20created,to%20the%20parent%20panel)

[^ymcxbo7bsi]: "Renamed [¶](https://developer.blender.org/docs/release_notes/2.80/python_api/ui_api/#renamed "Permanent link") ``` Old New ZOOMIN ADD ZOOMOUT REMOVE NEW FILE_NEW" (User Interface - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/2.80/python_api/ui_api/#:~:text=Renamed%20%C2%B6%20Old%20New,ZOOMOUT%20REMOVE%20NEW%20FILE_NEW)

[^enzhu3i7ig]: "The Icon Viewer addon built into Blender can be used to get an overview of all the new icons." (User Interface - Blender Developer Documentation, https://developer.blender.org/docs/release_notes/2.80/python_api/ui_api/#:~:text=The%20Icon%20Viewer%20addon,all%20the%20new%20icons.)
