# NC-s · Engineering portfolio

[Open the portfolio](https://nc-s.github.io/?lang=en#projects) · [繁體中文](https://nc-s.github.io/?lang=zh-Hant#projects) · [Harbour Lab](https://nc-s.github.io/#lab)

Three interactive investigations cover a slow request, an expensive query and a payment that needs a refund. Each runs in a browser with synthetic data. No account or installation is required.

## Featured projects

| Investigation | What to try | Evidence |
| --- | --- | --- |
| [System Observatory](https://nc-s.github.io/system-observatory/?lang=en#guide) | Trace `POST /v1/orders` from Gateway to Checkout to Postgres. Compare total time with self time. | [Trace selection tests](system-observatory/tests/guide.test.cjs) check that a slower product lookup cannot displace the order in the guide. |
| [SQL Query Visualiser](https://nc-s.github.io/sql-query-visualiser/?lang=en&scenario=lookup&min=910&section=compare&planA=narrow&planB=covered&control=1) | Compare five SQL Server 2022 plans for the same 712 orders. | [Repeat the experiment](https://github.com/NC-s/sql-query-visualiser/blob/main/sql/verify-910-control.sql). The optimiser chose a **90-read** table scan before the covering index was added and a **6-read** seek afterwards. Forcing the non-covering index took **717** logical reads. |
| [Transaction Playground](https://nc-s.github.io/transaction-playground/?lang=en&scenario=compensation&strategy=refund-lost&recovery=crashed&step=5) | Restart the worker, recover the missing job and retry after a lost reply. | Two requests, one refund, zero net charge. [25 PostgreSQL checks](docs/demos/postgres-17.txt) cover worker races, order status and reconciliation. |

[![Two recorded SQL Server plans show the same 712 results and the extra cost of RID lookups.](docs/demos/comparison.webp)](https://nc-s.github.io/sql-query-visualiser/?scenario=lookup&min=910&section=compare&planA=narrow&planB=covered&control=1)

The SQL example uses 32,768 synthetic orders. Its page simulator counts each page once. The recorded SQL Server plans include repeated reads. A lower read count by itself cannot predict how much faster a query will run.

[![Two requests use the same refund key. A single refund balances the charge.](docs/demos/refund.webp)](https://nc-s.github.io/transaction-playground/?scenario=compensation&strategy=refund-lost&recovery=recovered&step=13)

The browser simulates the payment provider. The independent database checks used PostgreSQL 17.12 with multiple sessions and a synthetic provider ledger. In the [unconfirmed cancellation](https://nc-s.github.io/transaction-playground/?scenario=compensation&strategy=refund-lost&recovery=before-cancel&step=5) case, a restart must leave the charge alone until a final cancellation is recorded. [Run the database checks](https://github.com/NC-s/transaction-playground/blob/main/tests/postgres.py).

## More interactive work

| [Cloud Architecture Explorer](https://nc-s.github.io/cloud-architecture-explorer/?architecture=ha&demand=280&initial=2) | [Booking Engine](https://nc-s.github.io/booking-engine/?lang=en#conflict) |
| --- | --- |
| ![Auto scaling and traffic admission](docs/demos/scale-out.webp) | ![Guest booking and staff calendar](docs/demos/conflict.webp) |
| Move from 0 to 15 to 30 seconds. As instances warm up, rejected traffic falls from 180 to 80 to 0 requests per second. Capacity and cost are illustrative. | Resend the winning request and join the waitlist. A staff cancellation gives the next guest 60 seconds to accept the slot. [Booking tests](https://github.com/NC-s/booking-engine/blob/main/transactions.test.js) cover two guests reusing the same request key. |

Explore the [3D Model Viewer](https://nc-s.github.io/model-viewer/) in Harbour Lab, or watch the [original booking walkthrough](https://nc-s.github.io/booking-engine/film.html).

## Check the site locally

Run `python3 -m http.server 8080 --bind 127.0.0.1` at the repository root and open [the local portfolio](http://127.0.0.1:8080/?lang=en#projects). The project links in the table above open the hosted versions.

1. Switch between English and Traditional Chinese. Open the database, backend and cloud skill cards. Each should keep the language and open the corresponding scenario.
2. Press **Ctrl K** or **⌘ K** and search for **refund**, **KMS** or **預約**. Open a result with the keyboard.
3. Compare the SQL plans, recover the payment, step through a traffic spike and try an eight-guest conflict with a failed first write. Expect one booking, one rollback and six rejected requests.
4. Repeat on a narrow screen. The comparison summary, recovery action and guest controls should remain available without horizontal page scrolling.

## Verify the guided investigation

From the repository root, run the selection tests with Node.js 20 or later. The browser test also needs Playwright and Chromium. Set `CHROME` to use an existing Chromium executable.

```sh
node --test system-observatory/tests/guide.test.cjs
node system-observatory/tests/guide.browser.cjs
```

The browser checks cover four incidents in English and Traditional Chinese at 320, 390 and 1366 pixels. They also check that opening the waterfall directly still works outside the guide.
