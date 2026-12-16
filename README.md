# NC-s · Portfolio and Harbour Lab

[Portfolio](https://nc-s.github.io/) · [繁體中文](https://nc-s.github.io/?lang=zh-Hant) · [GitHub profile](https://github.com/NC-s)

Personal site of NC-s, an Analyst Programmer based in Hong Kong. The portfolio covers full-stack mobile and web development, systems integration and cloud deployment. The interactive projects use simulated traffic, procedural geometry or files you choose on your device.

## Featured Projects

| Try it | What to look for | Design and tests |
| --- | --- | --- |
| [System Observatory](https://nc-s.github.io/system-observatory/#guide) | Find the slow span, compare latency percentiles and replay a rollback. | [Service map and metrics](./system-observatory/README.md) |
| [Booking Engine](https://nc-s.github.io/booking-engine/#conflict) | Race for one slot. Retry the winning request and inspect the audit trail. | [Data model and transactions](./booking-engine/README.md) |
| [3D Model Viewer](https://nc-s.github.io/model-viewer/#assembly) | Take a switch apart, isolate the spring and compare two finishes. | [Rendering pipeline](./model-viewer/README.md) |

## Harbour Lab

- [Harbour Rain](https://nc-s.github.io/rain.html) opens on a rainy night. Dawn begins a minute later. Try mist, a thunderstorm or Hong Kong time.
- [Shader Lab](https://nc-s.github.io/shader.html#editor) lets you edit GLSL, tune the uniforms and export a fragment shader. The WebGL renderer keeps the last successful program after a compile error. Canvas provides a fallback for the built-in scenes.
- [Pixel Studio](https://nc-s.github.io/pixel.html#edit) combines a palette converter with a layered pixel editor. Export a PNG, animated GIF or a 24-frame sprite sheet.
- [AI Character Lab](https://nc-s.github.io/voice.html) pairs a pixel cat with scripted replies and optional on-device speech. Word events and text timing drive its expressions and mouth animation.
- [Palette Studio](https://nc-s.github.io/colour.html) generates colour scales from a local photo or a chosen colour. Preview colour vision differences and export CSS, Tailwind or JSON.
- [Motion Studies](https://nc-s.github.io/motion.html) lets you tune 36 interactions, inspect the spring curve and copy the animation.
- [Design DNA](https://nc-s.github.io/material.html) compares six visual styles on one timer and exports a DESIGN.md for the selected design.
- [Dot Foundry](https://nc-s.github.io/type.html) exports animated dot lettering as SVG or GIF and stills as transparent PNGs.

## How the site works

```mermaid
flowchart TD
  Home[Portfolio] --> Search[Command palette]
  Search --> Demos[Engineering demos]
  Search --> Lab[Harbour Lab]
  Demos --> Simulation[Local simulations]
  Demos --> Mesh[Local mesh renderer]
  Lab --> Art[Canvas and WebGL]
  Lab --> Sound[Web Audio and device speech]
```

Press Ctrl+K or Command+K to search across English and Traditional Chinese, run a scenario or control the rain. Only recent command IDs and preferences are saved on the device. Share a link with `?lang=zh-Hant` or `?lang=en` before the fragment to keep the same language.

[harbour.js](./harbour.js) draws a seeded pixel skyline. [rain.js](./rain.js) animates reflections, ferry routes, changing light and weather. It pauses off screen and adapts to reduced motion. Rain, waves and thunder come from Web Audio after a user gesture.

## Run and verify

GitHub Pages serves static HTML, CSS and JavaScript directly. To run locally, start an HTTP server for ES modules, then open [localhost](http://localhost:8080/).

```sh
python3 -m http.server 8080 --bind 127.0.0.1
```

From the repository root, run the checks with Python 3.10+ and Node.js 20+. Neither command installs dependencies.

```sh
node --test booking-engine/*.test.js model-viewer/*.test.cjs system-observatory/*.test.cjs
python3 tools/review.py
```

The [release check](./tools/review.py) compares public paths and reviewed artwork against an explicit manifest. It checks image metadata, local links, contact details, common credential formats and outbound URLs. For additional names, set `PORTFOLIO_EXCLUSIONS` to the path of a local UTF-8 file outside the repository with one excluded phrase per line. Matches are reported by category only. Review new assets and their hashes before adding them to the manifest.

To run the checks against the staged tree at commit time, enable the optional hook in a local clone with `git config core.hooksPath .githooks`. To include the profile in a manual check, run `python3 tools/review.py --profile ../NC-s` with the profile checkout in that directory. A person still needs to review the meaning of new copy and the pixels in new artwork.

### Check how ripples interact with the ferry

Open the [home page](https://nc-s.github.io/) and [Harbour Rain](https://nc-s.github.io/rain.html) with motion enabled. To test a local build, use `/` and `/rain.html` on the local server. Try the following with a mouse and a touchscreen.

1. Click or tap the water just ahead of the bow. The ripple should spread across the water and disappear behind the hull. Repeat when the ferry travels in the opposite direction.
2. Click or tap the middle of the hull. No new ripple should start there. The wake should stay on the water, even as the ferry passes through a ripple.
3. In Harbour Rain, repeat the checks with **Dot matrix** on and off. Ripples should stay hidden behind the hull, even between dots. Falling rain can still pass in front of the ferry.
4. Pause the scene and tap the water. Resume playback. The tap should leave no ripple.

Turn on reduced motion and repeat the first step. Neither page should produce a ripple.
