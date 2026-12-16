# NC-s · Portfolio and Harbour Lab

[Visit the portfolio](https://nc-s.github.io/) · [GitHub profile](https://github.com/NC-s)

I’m an Analyst Programmer in Hong Kong. Explore my [technical experience](https://nc-s.github.io/#expertise), try three interactive projects or visit six browser experiments set against a pixel-art view of Victoria Harbour. The site uses plain HTML, CSS and JavaScript. All artwork and sounds are generated locally or bundled here.

## Featured projects

- [System Observatory](https://nc-s.github.io/system-observatory/) simulates six services. Follow a request through the architecture diagram and trace waterfall, try a canary deployment, roll it back and replay an incident. The homepage preview uses the same workload generator.
- [Booking Engine](https://nc-s.github.io/booking-engine/) keeps a guest booking flow and staff calendar in sync across three studios. Run two simultaneous requests to see how the calendar handles a conflict.
- [3D Model Viewer](https://nc-s.github.io/model-viewer/) renders an exploded key switch and opens local OBJ, GLB and glTF files. Inspect the geometry and try different lighting and materials. The viewer supports static, uncompressed meshes without textures or animation.

## Harbour Lab

- [Harbour Rain](https://nc-s.github.io/rain.html) draws rain and reflections over the skyline. The first minute is a rainy night. The sky brightens over 22 seconds, holds daylight for a minute, then fades through dusk back to night. Switch to Hong Kong time or choose a lighting preset, move the pointer through the drops or export a 2400 × 1020 still. [Pixel view](https://nc-s.github.io/rain.html#smooth) skips the dot matrix.
- [Colour Index](https://nc-s.github.io/colour.html) compares 50 swatches in HEX, RGB and OKLCH. Pick a shade for each role and copy the resulting CSS variables.
- [Motion Studies](https://nc-s.github.io/motion.html) collects 16 small controls. Play the sequence or try each one with a pointer or keyboard.
- [Material Studies](https://nc-s.github.io/material.html) keeps one timer running as the layout changes between Opal, Glass, Paper and Topo.
- [Dot Foundry](https://nc-s.github.io/type.html) samples text into a grid of animated shapes and exports a 2400 × 960 PNG.
- [AI Character Lab](https://nc-s.github.io/voice.html) pairs an animated pixel cat with local, rule-based responses and optional speech synthesis.

## Navigation

Press Ctrl+K or Command+K on the homepage to find a project, experiment or skill. Each featured project opens in a new tab.

## Run locally

From the repository root, run the following command and open [localhost:8080](http://localhost:8080/).

```sh
python3 -m http.server 8080 --bind 127.0.0.1
```

No package install, build step or API keys are needed. GitHub Pages serves the repository root directly from the main branch.

## How the harbour works

[harbour.js](./harbour.js) paints a seeded 800 × 340 panorama for each lighting change. The homepage darkens the left side for the introduction, while the standalone scene keeps the whole waterfront lit.

[rain.js](./rain.js) reuses that canvas behind the particles. It samples the image again only when the lighting, palette or dot matrix changes. Rain starts automatically and pauses off screen. Reduced motion slows the animation and cuts the number of drops. The pause button stops the rain completely. Sound is opt-in and synthesized with Web Audio.

The homepage, three projects and Harbour Rain share the choice of English or Traditional Chinese in local storage. Poster text and exported images stay in the browser.
