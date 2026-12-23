# Character Creator for Android

Make a 3D character on your phone, rotate it in the editor, save variations on the device, and export to local storage. There is no account, runtime asset download, or internet permission. The APK targets Android 15 with a minimum of Android 8, a current Android System WebView with WebGL 2 and OpenGL ES 3.0. Development builds are debug-signed. Keep the signing key private if distributing updates.

## Start here

1. Open **Base**. Pip and Luma are Chibi. Miso and Bean are SD mini. Each supports Female and Male with separate head size, build, waist, limb and eye controls. The human section includes the 10 original non-mini MakeHuman starting points, 6 more character recipes and 4 community wardrobe looks.
2. Drag to turn, pinch to zoom, then drag vertically to pan. Use the crosshair to reframe and the corner icon for full screen. In landscape the editor sits alongside the preview.
3. Pick **Hair**, **Tops** and **Pants**. There are 10 men's and 10 women's styles shared by all characters, 20 shirts, 20 T-shirts and 20 pants. Some variations change shape and others change the panels or detailing. A separate top or bottom replaces a one-piece outfit. Tap a colour chip to use the wheel, brightness or a hex code. Scroll the tabs horizontally to see the full editor.
4. On a human model, **Originals** has MakeHuman outfits, shoes, hats and textures. The extra community hair and separates appear in their own selectors. **Body** can estimate shape from an upright Y-up GLB with embedded float positions or OBJ. Fitting uses a height-normalized silhouette and adjusts sliders. The retained reference is a profile, so textures and reference animation are excluded.
5. Tap the save icon beside the name to store a snapshot. Open the folder icon to recover or remove one. The current draft is also autosaved. Clearing app data or uninstalling removes these local copies. Save your exports separately.

## Export

On Android 10 and newer, look under **Downloads → Character Creator**. The app checks the private export, writes a pending file, closes it and reads the destination back in full. It publishes the file only if every byte matches. On Android 8 and 9 choose a local folder in the document picker and wait for the verification message. An old empty file contains no model data. Reopen the saved character or current draft and export again.

| File | Contents |
| --- | --- |
| GLB | Skinned mesh parts, bone hierarchy, material colours and applicable embedded textures. 163 MakeHuman joints or 17 joints for stylized bodies. Prefer this for animation. |
| FBX | Binary 7.4 static mesh, per-face material slots and flat colours. |
| BLEND | Editable Blender 4.3 mesh with material slots, generated from a 4.3.2 template. |

The desktop mesh formats flatten the assembled model, approximate texture colours and omit skeletons, image maps and motion. To retain a rig in Blender, import the GLB. The stylized models use Blender-remeshed bodies with separate sculpted heads and layered features, with simplified hands and rigid details. They have no finger or facial rig. Extreme proportions can expose intersections at seams. Fit to reference and surface refinement use local approximations of the original Blender tools. This build does not include photo projection, Blender's Rigify controls or the original image generation pipeline.

## Build

The app is a small Android Java host and a bundled Three.js editor. Build on Linux with JDK 17, Android SDK platform 35, Build Tools 34.0.0, Node 22, Python 3.11+, curl, zip and unzip. Set JAVA_HOME and ANDROID_HOME. The first build downloads source assets into build/ and verifies their hashes. The build never bundles the debug keystore.

~~~sh
npm ci
python3 -m pip install numpy pillow
bash build.sh
bash tests/run.sh
~~~

The output is `build/Character-Creator-1.1.apk`. The same build can be started under Actions → Android. Each clean CI build uses a new debug key. A different key cannot update an existing installation. Export your work before removing any earlier build.

## Development and verification

- Blender 4.3.2 generated the offline mesh library in `tools/sculpt.zip`. After a normal build, run `blender -b --factory-startup --python-exit-code 1 -P tools/sculpt.py` to regenerate it. Inspect `build/Pattern-Library.blend` and copy `build/sculpt.zip` to `tools/sculpt.zip` before rebuilding. These are fitting patterns. Clothing colours, shaping, face detail, hair, shoes and rigging are applied at runtime. The Blender project is unnecessary on the phone.
- `src/patterns.js` fits the human clothing against the moving MakeHuman proxy triangles using Blender-baked barycentric coordinates. Miniature clothing shares the limb and waist transforms of the sculpted bodies.
- `src/human.js` evaluates sparse MakeHuman targets, joint locations, proxy fitting, clothing masks and skin weights. `src/reference.js` handles silhouette matching. `src/toy.js` creates the stylized bases independently of MakeHuman. `src/hair.js` and `src/cuts.js` contain the shared wardrobe designs.
- `tests/run.sh` exercises 140 character combinations including every new design. For a Blender round trip use `blender -b --factory-startup --python-exit-code 1 -P tests/reopen.py -- "$PWD/build/test.blend" "$PWD/build/test.fbx"`. To check exported GLBs install gltf-validator with npm and run `node tests/check.cjs model.glb`.
- To regenerate the included WebP catalogue after editing geometry, install Python Playwright, set CHROME to a Chromium executable and run `python3 tools/cards.py`. The binary templates are gzip data encoded as text. Regenerate only with Blender 4.3.2 via `blender -b -P tools/template.py` and then `python3 tools/encode.py`. Changes to Blender DNA require updating the writer and rerunning the round trips.
- Asset origins and reuse notices are in [ASSETS.md](ASSETS.md).
