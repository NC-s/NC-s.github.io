// Node 20+ / no browser, downloads or fixtures needed.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const F = require('./engine.js');
const read = require('./gltf.js');

const model = F.switchAssembly();
const width = 304;
const height = 280;
function render(subject, options) {
  const renderer = F.renderer();
  const frame = renderer.frame(subject, options, width, height);
  return { pixels: Buffer.from(frame.data), pick: renderer.pick };
}
const square = [
  'v -10 -3 0',
  'v 10 -3 0',
  'v 10 3 0',
  'v -10 3 0',
  'f 1 2 3 4'
].join('\n');

test('separation translates parts vertically without changing their dimensions', () => {
  let previousHeight = 0;
  for (const explode of [0, .2, .5, .74, 1]) {
    const pose = { ...F.defaults, explode };
    const extent = F.bounds(model, pose);
    assert.ok(extent.span[1] > previousHeight);
    previousHeight = extent.span[1];
    model.parts.forEach((part, focus) => {
      const home = F.bounds(model, { ...pose, focus, explode: 0 }, true);
      const moved = F.bounds(model, { ...pose, focus }, true);
      for (const axis of [0, 1, 2]) {
        const shift = axis === 1 ? part.offset * explode : 0;
        assert.ok(Math.abs(moved.lo[axis] - home.lo[axis] - shift) < 1e-7);
        assert.ok(Math.abs(moved.span[axis] - home.span[axis]) < 1e-7);
      }
    });
  }
});

test('visible geometry counts follow the same bit mask as the renderer', () => {
  const { visible, total } = F.geometryCounts(model, 62);
  assert.deepEqual(total, [6, 29912, 15120]);
  assert.deepEqual(visible, [1, model.parts[0].faces.length / 4, model.parts[0].vertices.length / 7]);
  assert.deepEqual(F.geometryCounts(model, 63).visible, [0, 0, 0]);
  assert.equal(F.bounds(model, { ...F.defaults, hidden: 63 }), null);
  assert.ok(render(model, { hidden: 63 }).pixels.every(value => value === 0));
});

test('orthographic camera presets look down the expected world axis', () => {
  const axis = {
    front: [0, 0, 1], back: [0, 0, -1],
    left: [-1, 0, 0], right: [1, 0, 0],
    top: [0, 1, 0], bottom: [0, -1, 0]
  };
  for (const [name, [yaw, pitch]] of Object.entries(F.cameras)) {
    if (axis[name]) {
      const [x, y, z] = F.camera(yaw, pitch)(...axis[name]);
      assert.ok(Math.abs(x) + Math.abs(y) + Math.abs(z - 1) < 1e-7, name);
    }
    assert.ok(render(model, { yaw, pitch }).pixels.some(Boolean), name);
  }
});

test('roughness and specular strength independently affect the image', () => {
  const custom = { roughness: 50, specular: 100 };
  const original = render(model, { finish: 'satin' }).pixels;
  assert.deepEqual(render(model, { custom }).pixels, original);
  for (const variant of [{ roughness: 85 }, { specular: 15 }]) {
    const changed = render(model, { custom: { ...custom, ...variant } }).pixels;
    assert.ok(!changed.equals(original));
  }
});

test('each side of the comparison matches an independent render pixel for pixel', () => {
  const a = { tone: 1, custom: { roughness: 90, specular: 125 } };
  const b = { tone: 3, custom: { roughness: 5, specular: 35 } };
  const left = render(model, a).pixels;
  const right = render(model, b).pixels;
  const both = render(model, { ...a, compare: true, split: 62, toneB: b.tone, customB: b.custom }).pixels;
  for (let i = 0; i < width * height; i++) {
    const expected = i % width < width * .62 ? left : right;
    assert.equal(both.readUInt32LE(i * 4), expected.readUInt32LE(i * 4), 'pixel ' + i);
  }
});

test('OBJ dimensions survive import scaling, including a zero-depth plane', async () => {
  const obj = await read([new File([square], 'panel.obj')]);
  const dims = F.bounds(obj, F.defaults).span.map(size => size * obj.unitScale);
  assert.deepEqual(dims, [20, 6, 0]);
  const front = { pitch: 0, yaw: 0 };
  const flatCut = render(obj, { ...front, cut: true, plane: 2 });
  assert.deepEqual(flatCut.pixels, render(obj, front).pixels);
});

test('clipping updates hit testing on both sides of the plane', () => {
  const obj = F.parseOBJ(square);
  for (const flip of [true, false]) {
    const { pick } = render(obj, { yaw: 0, pitch: 0, cut: true, plane: 0, cutAt: 50, flip });
    assert.equal(pick(.4, .5), flip ? -1 : 0);
    assert.equal(pick(.6, .5), flip ? 0 : -1);
  }
});

test('glTF keeps named subassemblies and reads buffers only from local data', async () => {
  const mesh = new Float32Array([0,0,0, 1,0,0, 0,1,0]);
  const bytes = Buffer.from(mesh.buffer);
  const file = uri => new File([JSON.stringify({
    asset: { version: '2.0' },
    buffers: [{ byteLength: bytes.length, uri }],
    bufferViews: [{ buffer: 0, byteLength: bytes.length }],
    accessors: [{ bufferView: 0, type: 'VEC3', componentType: 5126, count: 3 }],
    scenes: [{ nodes: [0] }],
    nodes: [
      { name: 'Bracket', children: [1, 2] },
      { name: 'Left', mesh: 0 },
      { name: 'Right', mesh: 0, translation: [2, 0, 0] }
    ],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }]
  })], 'bracket.gltf');
  const assembly = await read([file('geometry.bin'), new File([bytes], 'geometry.bin')]);
  assert.deepEqual(assembly.parts.map(p => p.name), ['Left', 'Right']);
  assert.deepEqual(assembly.parts.map(p => p.branch[0].name), ['Bracket', 'Bracket']);
  assert.equal(F.bounds(assembly, F.defaults).span[0] * assembly.unitScale, 3);
  assembly.spread = F.spreadDirections(assembly.parts);
  const home = F.bounds(assembly, { ...F.defaults, explode: 0 }).span;
  const apart = F.bounds(assembly, { ...F.defaults, explode: 1 }).span;
  assert.ok(apart[0] > home[0]);
  assert.equal(apart[1], home[1]);
  assert.equal(apart[2], home[2]);
  await assert.rejects(read([file('missing.bin')]), /buffer/);
});
