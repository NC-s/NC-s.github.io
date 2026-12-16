# System Observatory

[Investigate an incident](https://nc-s.github.io/system-observatory/?lang=en#guide) · [繁中導覽](https://nc-s.github.io/system-observatory/?lang=zh-Hant#guide) · [Trace waterfall](https://nc-s.github.io/system-observatory/#waterfall) · [Incident timeline](https://nc-s.github.io/system-observatory/#incidents)

Follow a simulated request from the gateway to storage. Each batch uses the current second as the random seed. Feeding the same batch to two fault scenarios isolates the effect of the fault.

```mermaid
flowchart LR
  Gateway --> Identity
  Gateway --> Catalog
  Gateway --> Checkout
  Identity --> Redis
  Catalog --> Redis
  Catalog --> Postgres
  Checkout --> Postgres
```

## Reproduce a slowdown

1. Open the [slow query scenario](https://nc-s.github.io/system-observatory/#slow-queries). Compare the gateway with the application services. Session requests only reach Redis.
2. Inspect a trace and switch between total and self time. Each parent includes its child. Adding all three bars counts the database time more than once.
3. Check the [service objective](https://nc-s.github.io/system-observatory/#slo). The window pools individual durations before finding P50, P95 and P99. An average of one-second percentiles would give a quiet second the same influence as a busy second.
4. Try [a canary rollout](https://nc-s.github.io/system-observatory/#canary). Compare outcomes by build, roll back, then replay the recorded window.

The [simulation](./workload.min.js) is shared by the homepage, [dashboard](./app.js) and [tests](./workload.test.cjs). Typed arrays keep the window in memory. The service map models synchronous calls with a single child per span. All requests, traces and incidents are synthetic.

Run the tests from this directory with Node.js 20 or newer.

```sh
node --test workload.test.cjs
```
