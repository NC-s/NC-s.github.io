// Run from the repository root with node --test system-observatory/workload.test.cjs
const test = require('node:test')
const assert = require('node:assert/strict')
const { generate, sample, metric, objective, breakdown } = require('./workload.min.js')

test('the same second produces the same traces in the preview and the dashboard', () => {
  const batch = generate(12345)
  assert.deepEqual(batch, generate(12345))
  for (const mode of ['', 'cache', 'query', 'queue']) {
    assert.deepEqual(sample(batch, mode, false).stats, sample(batch, mode).stats)
  }
})

test('nearest rank uses the complete distribution including its tail', () => {
  const values = Array.from({ length: 100 }, (_, i) => 100 - i)
  const { p50, p95, p99 } = metric(values, 0)
  assert.deepEqual([p50, p95, p99], [50, 95, 99])
})

test('window percentiles weight every request equally across unequal batches', () => {
  const briefPeak = { n: 1, misses: 1, durations: [700] }
  const regularTraffic = { n: 98, misses: 0, durations: Array(98).fill(50) }
  const window = objective([briefPeak, regularTraffic])
  assert.deepEqual([window.p50, window.p95, window.p99], [50, 50, 700])
  assert.equal(window.left, -1)
})

test('a request late and unsuccessful only consumes one unit of the error budget', () => {
  // Row shape is [route, gateway time, compute time, read time, random roll].
  const rows = [
    [1, 10, 40, 200, 900000],
    [1, 10, 40, 201, 900000],
    [1, 10, 40, 200, 0],
    [1, 10, 40, 201, 0]
  ]
  const { stats } = sample({ t: 50, rows })
  assert.equal(stats[0].errors, 2)
  assert.equal(stats[0].misses, 3)
  assert.equal(stats[2].misses, 2)
  assert.equal(objective([stats[0]]).compliance, 25)
})

test('the 99.9% objective allows exactly one miss per thousand', () => {
  const series = [{ n: 1000, misses: 1, durations: Array(1000).fill(13) }]
  assert.equal(objective(series, 999).left, 0)
  assert.equal(objective(series, 995).left, 4)
  assert.equal(objective(series, 990).left, 9)
  assert.equal(objective([]).compliance, null)
})

test('a rejected checkout never creates a database span', () => {
  const { stats, traces } = sample({ t: 5, rows: [[3, 6, 27, 25, 0]] }, 'queue')
  assert.equal(stats[5].n, 0)
  assert.equal(traces[0].status, 503)
  assert.deepEqual(traces[0].spans.map(([service]) => service), [0, 3])
})

test('waterfall self times add up to total latency without double-counting children', () => {
  for (const mode of ['', 'cache', 'query', 'queue']) {
    for (const trace of sample(generate(131), mode).traces) {
      const spans = breakdown(trace)
      assert.equal(spans.reduce((sum, span) => sum + span.self, 0), trace.total)
      for (const span of spans) {
        assert.ok(span.self > 0)
        assert.equal(span.start + span.duration, trace.total)
      }
    }
  }
})

test('only checkout traffic in the assigned canary cohort sees the queue fault', () => {
  const batch = generate(10)
  const release = sample(batch, 'queue', true, 25)
  const stable = sample(batch)
  const affected = release.traces.filter(trace => trace.affected)
  assert.ok(affected.length > 0 && release.touched === affected.length)
  release.traces.forEach((trace, i) => {
    const enrolled = trace.service === 3 && parseInt(trace.id, 16) % 100 < 25
    assert.equal(trace.affected, enrolled)
    if (!enrolled) assert.deepEqual(trace.spans, stable.traces[i].spans)
  })
  const orders = release.traces.filter(trace => trace.service === 3)
  assert.equal(release.stats[3].n, orders.length)
  assert.equal(release.stats[3].errors, orders.filter(trace => trace.status >= 400).length)
})
