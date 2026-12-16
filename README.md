# NC-s · Portfolio and Harbour Lab

[Portfolio](https://nc-s.github.io/) · [繁體中文](https://nc-s.github.io/?lang=zh-Hant) · [GitHub profile](https://github.com/NC-s)

I’m an Analyst Programmer in Hong Kong. I develop mobile apps, web interfaces and the services behind them. The portfolio brings together three interactive projects and eight browser experiments. All demos use simulated data, generated artwork or files you choose on your device.

## Featured Projects

### [System Observatory](https://nc-s.github.io/system-observatory/)

Follow a request through six simulated services. The [guided tour](https://nc-s.github.io/system-observatory/#guide) walks through a slow database, a saturated cache, an overloaded checkout or a canary rollout. Inspect a trace, compare service timings and replay the incident.

[Architecture](https://nc-s.github.io/#system-observatory-architecture) · [Engineering Notes](https://nc-s.github.io/#system-observatory-notes)

### [Booking Engine](https://nc-s.github.io/booking-engine/)

A guest form and staff calendar share a schedule for three studios. Try reserving the same time twice, moving a booking or joining a waitlist. A hold lasts 60 seconds. The simulation runs in the current tab.

[Architecture](https://nc-s.github.io/#booking-engine-architecture) · [Engineering Notes](https://nc-s.github.io/#booking-engine-notes)

### [3D Model Viewer](https://nc-s.github.io/model-viewer/)

Inspect a mechanical switch or open a local OBJ, GLB or glTF file. Compare two materials, slice the mesh, switch to wireframe or measure a part in model units. The viewer works with static, uncompressed meshes and runs locally. Textures, rigging and animations are outside its scope.

[Architecture](https://nc-s.github.io/#model-viewer-architecture) · [Engineering Notes](https://nc-s.github.io/#model-viewer-notes)

## Harbour Lab

- [Harbour Rain](https://nc-s.github.io/rain.html) follows a ferry through Victoria Harbour. The night sky starts to brighten after a minute. Switch to Hong Kong time, try storm mode or hide the controls in full screen.
- [Shader Lab](https://nc-s.github.io/shader.html) renders interactive light, particles, fluid patterns and noise with WebGL and a Canvas fallback.
- [Pixel Studio](https://nc-s.github.io/pixel.html) converts an image to a limited palette and exports a PNG or a two-second looping GIF.
- [AI Character Lab](https://nc-s.github.io/voice.html) pairs a pixel cat with hand-written responses, animated expressions and optional speech.
- [Palette Studio](https://nc-s.github.io/colour.html) compares 200 shades across 20 colour scales. Check contrast and export CSS, Tailwind CSS or JSON.
- [Motion Studies](https://nc-s.github.io/motion.html) lets you adjust spring stiffness and damping and play with 36 controls.
- [Design DNA](https://nc-s.github.io/material.html) compares six visual styles side by side while a single focus timer runs.
- [Dot Foundry](https://nc-s.github.io/type.html) turns a line of type into an animated dot grid and exports a 2400 × 960 poster.

## Navigation

Press Ctrl+K or Command+K to search for skills, demos and project notes. Each featured demo opens in a new tab. All pages support English and Traditional Chinese. Pass `?lang=en` or `?lang=zh-Hant` before a URL fragment to choose a language. The site remembers the choice in local storage when available.

## Run locally

Serve the repository root and open [localhost:8080](http://localhost:8080/).

```sh
python3 -m http.server 8080 --bind 127.0.0.1
```

The site uses static HTML, CSS and JavaScript. The two graphics studios use ES modules, so use a local web server. GitHub Pages serves the main branch without a package install or build step.

## How the harbour works

[harbour.js](./harbour.js) draws a seeded 800 × 340 skyline. [rain.js](./rain.js) layers rain, reflections, a moving ferry and its wake over the scene. Animation pauses off screen and adapts to the visitor’s reduced-motion setting. Audio starts only after the sound control is activated. Web Audio generates the rain, waves and thunder locally.
