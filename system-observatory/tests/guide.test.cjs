// Run from the portfolio root with Node.js 20+
// node --test system-observatory/tests/guide.test.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const { routes, generate, sample, guideTrace, objective } = require('../live.00af856f7291.js');

const start = Date.parse('2026-12-27T01:00:03Z') / 1000;
const endpoint = trace => routes[trace.route].slice(0, 2).join(' ');

test('the slowest database request can be a product read while the guide asks about placing an order', () => {
  const frame = sample(generate(start), 'query');
  const impacted = frame.traces.filter(t => t.affected);
  const slowest = impacted.toSorted((a, b) => b.total - a.total)[0];
  assert.equal(endpoint(slowest), 'GET /v1/products/:id');
  const orders = impacted.filter(t => endpoint(t) === 'POST /v1/orders');
  const selected = guideTrace(frame);
  assert.equal(endpoint(selected), 'POST /v1/orders');
  assert.equal(selected.total, Math.max(...orders.map(t => t.total)));
  assert.equal(guideTrace({ mode: 'query', traces: [slowest] }), undefined);
  assert.equal(guideTrace({ mode: 'query', traces: [{ ...selected, affected: false }] }), undefined);
  assert.equal(frame.traces.length, frame.stats[0].n);
});

test('the other guides show cache traffic, a rejected checkout or the affected release', () => {
  const input = generate(start);
  const cache = guideTrace(sample(input, 'cache'));
  assert.equal(cache.affected, true);
  assert.equal(routes[cache.route][3], 4); // Redis
  for (const share of [0, 25]) {
    const rejected = guideTrace(sample(input, 'queue', true, share));
    assert.equal(rejected.status, 503);
    assert.equal(rejected.spans.length, 2); // rejected before storage
    if (share) assert.equal(rejected.build, '1.1');
  }
  assert.equal(guideTrace(sample(input)), undefined);
});

test('the latest second can be slow while most requests across the window are fast', () => {
  // Generate requests with known end-to-end times, sent through the real sampler.
  function second(t, count, ms) {
    const rows = Array.from({ length: count }, () => [3, 5, 10, ms - 15, 500000]);
    return sample({ t, rows }).stats[0];
  }
  const busy = second(start, 99, 40);
  const quiet = second(start + 1, 1, 800);
  assert.equal(quiet.p95, 800);
  const window = objective([busy, quiet]);
  assert.equal(window.n, 100);
  assert.equal(window.p95, 40); // 95th of all 100 requests
  assert.notEqual(window.p95, (busy.p95 + quiet.p95) / 2);
  assert.equal(window.bad, 1);
});

test('five minutes of guided samples agree with independently ranked Gateway latencies', () => {
  const frames = [];
  const times = [];
  for (let t = start; t < start + 300; t++) {
    const frame = sample(generate(t), 'query');
    assert.equal(endpoint(guideTrace(frame)), 'POST /v1/orders');
    const second = frame.traces.map(trace => trace.total).sort((a, b) => a - b);
    assert.equal(frame.stats[0].p95, second[Math.ceil(second.length * .95) - 1]);
    frames.push(frame.stats[0]);
    times.push(...second);
  }
  const window = objective(frames);
  times.sort((a, b) => a - b);
  assert.equal(window.n, times.length);
  for (const p of [50, 95, 99]) {
    assert.equal(window['p' + p], times[Math.ceil(times.length * p / 100) - 1]);
  }
});
