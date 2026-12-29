# Frontend tasks

Five large tasks, in order. F1 to F3 use endpoints that already exist. F4 and F5 start on mocks and switch to the real API as the backend phases finish.

**Every task is done only when:** lint and build pass, the screens were opened in a browser at phone and desktop width, loading / empty / error states work, and the work is committed.

| | Task | Backend it needs | State of the backend |
|---|---|---|---|
| [ ] | F1 Foundation and accounts | Phase 2 | ready |
| [ ] | F2 Store and cart | Phase 3, P4-T02, P4-T03 | ready |
| [ ] | F3 Dashboard: catalog and administration | P2-T05, P2-T10, Phase 3, P4-T01 | ready |
| [ ] | F4 Checkout and customer orders | P4-T05, P4-T06, Phase 5 | ready |
| [ ] | F5 Dashboard: coupons, orders, reports | P4-T04, Phase 6, P7-T02 to P7-T04 | coupons, order queue and steps ready; mark-paid, staff cancel, reports and returns not built |

---

## F1 Foundation and accounts

- Project setup, visual identity (colors, type, spacing, components), store layout and dashboard layout.
- API client, session handling, routes protected by role, error and not-found pages.
- Register, login, logout, forgot password, reset password (`/reset-password?token=...`, the page the email links to).
- Profile, change password (the API returns a new token), delivery addresses (add, edit, delete, set default).

**Done when**
- A new customer can register, reload the page and still be logged in, edit the profile, and manage addresses.
- Changing the password keeps this session working.
- Field errors from the API appear under the right field. `401`, `403` and `429` each get a clear message.
- Staff land on the dashboard and customers on the store; neither can open the other's pages by typing the URL.

**State (2026-12-24):** built. The customer side of the list was checked in Chrome on the real API (the `429` message with a simulated answer, to keep the login limit free). Left on the real API: a staff login landing on the dashboard, and the link in a real reset email. Both work on the demo API. Tick F1 after that.

## F2 Store and cart

- Home page, categories, product list with search, price range, in-stock filter, sort and pages. The filters live in the URL.
- Product page: images, attributes, choosing size and color, price and availability per variant.
- Cart: add, change quantity, remove, clear, and lines marked unavailable or short on stock.
- A script that adds demo products through the API, so the store does not look empty.

**Done when**
- A search link with filters gives the same result when opened in a new tab.
- A guest who presses "Add to cart" logs in and comes back to the same product.
- Cart lines with a problem say what is wrong and how to fix it, and are visibly outside the subtotal.

**State (2026-12-26):** built. The whole list passes on the demo API, at phone and desktop width. The backend was off, so nothing was checked on the real API: the demo products and the filters were only checked against its validation rules. Left: run `npm run seed:demo`, then try a search (it needs the Atlas search index) and a cart on the real API. Tick F2 after that.

## F3 Dashboard: catalog and administration

- Categories: list, add, edit, hide, delete. See the hidden-categories row in `api-gaps.md`.
- Products: list with filters, create with variants, edit, hide, delete. Variants: add, edit, hide.
- Stock adjustments, including the first stock of a new variant.
- Admin only: shipping zones, staff accounts and roles, audit log.

**Done when**
- A product can be created, given stock and shown in the store without Postman.
- Each role sees only its own sections, following the permissions in the backend's `docs/02-decisions.md`.
- Conflicts (`409`), such as deleting a product that has stock, explain what to do next.

**State (2026-12-26):** built. The whole list passes on the demo API, at phone and desktop width. The backend was off, so nothing was checked on the real API. Left: log in there as an admin, add a category and a product with stock, open the product in the store, and try to delete it while it has stock. Tick F3 after that.

## F4 Checkout and customer orders

- Checkout: choose an address, coupon, full price summary from the server, place the order (cash on delivery).
- My orders: list with a status filter, order page with a timeline, cancel while allowed.

**Done when**
- The whole path from cart to order works on mocks, then again on the real API when it exists.
- If the total changes before the order is placed, the customer sees the new total and confirms again.
- Coupon errors, "we do not deliver there" and short stock each have their own message.

**State (2026-12-29):** built. The whole list passes on the demo API, at phone and desktop width. Checked in Chrome on the real API: the quote, the delivery fee, a governorate without delivery, an unknown coupon code, placing an order, the list and its filter, the order page, cancelling with and without a reason, cancelling too late (`409`), and an order that does not exist. Returns on the order page are still mocked (P7-T04). Left: place an order with a coupon that works and cancel it (an admin has to add the coupon first). Tick F4 after that.

## F5 Dashboard: coupons, orders, reports

- Coupons: list, create, edit, deactivate.
- Order queue with filters, order page with only the allowed next actions, mark as paid, cancel with a reason.
- Sales summary, low-stock report, return requests (customer and staff side).
- Final pass: remove every mock that has a real endpoint, accessibility, speed, README with screenshots. The README says that the frontend was built with AI.

**Done when**
- An order can go from placed to delivered and paid using the UI only.
- No mock is left for an endpoint that exists.
- `api-gaps.md` has no open row that breaks a screen.

**State (2026-12-29):** built. On the demo API, at phone and desktop width, an order goes from placed to delivered and paid through the UI only, and no open row in `api-gaps.md` breaks a screen. The order queue, the order page and the four steps follow the code of P6-T01 and P6-T02, but they stay mocked until mark-paid (P6-T03) and staff cancel (P6-T04) exist, and no staff login was available to try them on the real API. Left, as an admin on the real API: add, edit and stop a coupon, and filter the audit log by order changes. After P6-T04: take `manageOrders` out of `HALF_BUILT` in `src/mocks/start.js`, compare the last guesses with the code, and take an order from placed to paid. After Phase 7: the same for the reports and returns. Tick F5 after that.
