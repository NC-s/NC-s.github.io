# NC-s · Engineering portfolio

[Open the portfolio](https://nc-s.github.io/?lang=en#projects) · [繁體中文](https://nc-s.github.io/?lang=zh-Hant#projects) · [Harbour Lab](https://nc-s.github.io/#lab)

Three interactive investigations cover a slow request, an expensive query and a payment that needs a refund. Each runs in a browser with synthetic data. No account or installation is required.

## Featured projects

| Investigation | What to try | Evidence |
| --- | --- | --- |
| [System Observatory](https://nc-s.github.io/system-observatory/?lang=en#guide) | Trigger a slow query, inspect the waterfall and restore the service. | Service latency and span self time from a simulated workload. |
| [SQL Query Visualiser](https://nc-s.github.io/sql-query-visualiser/?lang=en&scenario=lookup&min=910&section=compare&planA=narrow&planB=covered) | Compare a non-covering index with a covering index for the same 712 orders. | SQL Server 2022 recorded **717 vs 6** source logical reads with the two index hints. The optimiser also chose the covering plan at 6 reads. A heap scan took 90. |
| [Transaction Playground](https://nc-s.github.io/transaction-playground/?lang=en&scenario=compensation&strategy=refund-lost&recovery=crashed&step=5) | Restart the worker, recover the missing job and retry after a lost reply. | Two requests, one refund, zero net charge. [PostgreSQL verification](docs/demos/postgres-17.txt) covers worker races and reconciliation. |

[![Two recorded SQL Server plans show the same 712 results and the extra cost of RID lookups.](docs/demos/comparison.webp)](https://nc-s.github.io/sql-query-visualiser/?scenario=lookup&min=910&section=compare&planA=narrow&planB=covered)

The SQL example uses 32,768 synthetic orders. Its page simulator counts each page once. The recorded SQL Server plans include repeated reads. A lower read count by itself cannot predict how much faster a query will run.

[![Two requests use the same refund key. A single refund balances the charge.](docs/demos/refund.webp)](https://nc-s.github.io/transaction-playground/?scenario=compensation&strategy=refund-lost&recovery=recovered&step=13)

The browser simulates the payment provider. The independent database checks used PostgreSQL 17.12 with multiple sessions and a synthetic provider ledger. Try **Short refund** to see a mismatched amount stay open for manual review.

## More interactive work

| [Cloud Architecture Explorer](https://nc-s.github.io/cloud-architecture-explorer/?architecture=ha&demand=280&initial=2) | [Booking Engine](https://nc-s.github.io/booking-engine/?lang=en#conflict) |
| --- | --- |
| ![Auto scaling and traffic admission](docs/demos/scale-out.webp) | ![Guest booking and staff calendar](docs/demos/conflict.webp) |
| Move from 0 to 15 to 30 seconds. As instances warm up, rejected traffic falls from 180 to 80 to 0 requests per second. Capacity and cost are illustrative. | Resend the winning request and join the waitlist. A staff cancellation gives the next guest 60 seconds to accept the slot. |

Explore the [3D Model Viewer](https://nc-s.github.io/model-viewer/) in Harbour Lab, or watch the [original booking walkthrough](https://nc-s.github.io/booking-engine/film.html).

## Check the site locally

Run `python3 -m http.server 8080 --bind 127.0.0.1` at the repository root and open [the local portfolio](http://127.0.0.1:8080/?lang=en#projects). The project links in the table above open the hosted versions.

1. Switch between English and Traditional Chinese. Open the database, backend and cloud skill cards. Each should keep the language and open the corresponding scenario.
2. Press **Ctrl K** or **⌘ K** and search for **refund**, **KMS** or **預約**. Open a result with the keyboard.
3. Compare the SQL plans, recover the payment, step through a traffic spike and try an eight-guest conflict with a failed first write. Expect one booking, one rollback and six rejected requests.
4. Repeat on a narrow screen. The comparison summary, recovery action and guest controls should remain available without horizontal page scrolling.
