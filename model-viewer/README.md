# Facet · 3D Model Viewer

[Explode the switch](https://nc-s.github.io/model-viewer/?lang=en#assembly) · [Inspect a section](https://nc-s.github.io/model-viewer/?lang=en#section) · [Compare finishes](https://nc-s.github.io/model-viewer/?lang=en#compare) · [繁體中文](https://nc-s.github.io/model-viewer/?lang=zh-Hant#assembly)

Facet draws a mechanical key switch from six procedural meshes. Drag to orbit, pinch or scroll to zoom, then try the cube menu for eight camera views. Use the component tree to hide a housing or isolate the spring. **Stats** compares the visible mesh with the full assembly.

## Three experiments

- **Assembly** animates the positions of the parts. Pause at any point or move the slider. With reduced motion enabled, the switch moves directly to the requested pose.
- **Section** clips the mesh against a plane fixed in world space. Rotate the camera to check that the cut stays in place. **Measure** reports the selected part or the visible assembly before clipping. Reassemble first to exclude the spacing between components.
- **Compare** draws both finishes from a single camera. In **Material settings**, select A or B and vary roughness or specular strength. Swap the two finishes to check how each responds to the same lighting.

Use the arrow keys on the canvas to orbit. Press **P** for pan, **O** for orbit, **F** to fit the model or **Space** for automatic rotation.

## Rendering pipeline

```mermaid
flowchart LR
  A[Procedural switch] --> C[Part geometry]
  B[Local mesh] --> C
  C --> D[Assembly transforms]
  D --> E[Orthographic projection]
  E --> F[Triangle rasterisation]
  F --> G[Depth and part IDs]
  F --> H[Canvas and PNG]
```

[engine.js](./engine.js) projects triangles on the CPU. It interpolates lighting and the signed distance to the section plane. Discarding clipped pixels before the depth test writes its result keeps selection aligned with the visible surface. A second light field makes the two sides of the comparison independent without duplicating geometry.

[app.js](./app.js) renders at lower resolution while the camera or model moves and restores detail when movement stops. [gltf.js](./gltf.js) reads local buffers, applies node transforms and retains the hierarchy for the component tree. Model data stays in the browser.

## Import limits

OBJ loads as a single mesh with a 6 MB limit. For a static glTF 2.0 model, choose a GLB or select the glTF file together with its BIN files. The combined limit is 20 MB, 48,000 triangles and 30 mesh primitives. The viewer reads geometry, normals and glTF colours. Textures, animation tracks, skinning and compressed geometry are outside its scope.

Multi-part glTF models separate according to mesh centres. This is an illustrative layout. The switch uses authored offsets along its vertical axis. Dimensions use model coordinates and the statistics count the vertices passed to the renderer, including repeated vertices.

## Run the tests

From the repository root, use Node.js 20 or newer. The tests generate their own geometry and need no package installation.

```sh
node model-viewer/engine.test.cjs
```

The [test suite](./engine.test.cjs) checks transforms, part masks, camera views, material response, the A/B split, clipping, hit testing and local model import. To try the interface, serve the repository root with `python3 -m http.server 8080 --bind 127.0.0.1` and open [Facet locally](http://127.0.0.1:8080/model-viewer/#assembly).
