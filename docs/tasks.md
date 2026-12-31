# Frontend tasks

Five large tasks, in order. F1 to F3 use endpoints that already exist. F4 and F5 start on mocks and switch to the real API as the backend phases finish.

**Every task is done only when:** lint and build pass, the screens were opened in a browser at phone and desktop width, loading / empty / error states work, and the work is committed.

| | Task | Backend it needs | State of the backend |
|---|---|---|---|
| [ ] | F1 Foundation and accounts | Phase 2 | ready |
| [x] | F2 Store and cart | Phase 3, P4-T02, P4-T03 | ready |
| [x] | F3 Dashboard: catalog and administration | P2-T05, P2-T10, Phase 3, P4-T01 | ready |
| [x] | F4 Checkout and customer orders | P4-T05, P4-T06, Phase 5 | ready |
| [ ] | F5 Dashboard: coupons, orders, reports | P4-T04, Phase 6, P7-T02 to P7-T04 | all ready but the returns (P7-T04) |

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

**State (2026-12-30):** built. The customer side and an admin login landing on the dashboard were checked in Chrome on the real API (the `429` message with a simulated answer, to keep the login limit free). Left: the link in a real reset email, which only the owner of the Resend account can open. It works on the demo API. Tick F1 after that.

## F2 Store and cart

- Home page, categories, product list with search, price range, in-stock filter, sort and pages. The filters live in the URL.
- Product page: images, attributes, choosing size and color, price and availability per variant.
- Cart: add, change quantity, remove, clear, and lines marked unavailable or short on stock.
- A script that adds demo products through the API, so the store does not look empty.

**Done when**
- A search link with filters gives the same result when opened in a new tab.
- A guest who presses "Add to cart" logs in and comes back to the same product.
- Cart lines with a problem say what is wrong and how to fix it, and are visibly outside the subtotal.

**State (2026-12-30):** done. Checked on the demo API at phone and desktop width, and on the real API in Chrome: a search with filters in a new tab, a guest who logs in and comes back to the same choice, and cart lines that are short on stock or no longer sold.

## F3 Dashboard: catalog and administration

- Categories: list, add, edit, hide, delete. See the hidden-categories row in `api-gaps.md`.
- Products: list with filters, create with variants, edit, hide, delete. Variants: add, edit, hide.
- Stock adjustments, including the first stock of a new variant.
- Admin only: shipping zones, staff accounts and roles, audit log.

**Done when**
- A product can be created, given stock and shown in the store without Postman.
- Each role sees only its own sections, following the permissions in the backend's `docs/02-decisions.md`.
- Conflicts (`409`), such as deleting a product that has stock, explain what to do next.

**State (2026-12-30):** done. Checked on the demo API at phone and desktop width, with every role. On the real API, as an admin: a category and a product with stock, the product in the store, and deleting it with stock and while an open order holds it. The sections and guards match the backend's `docs/design/permissions-matrix.md`. The two other staff roles were still not tried there: `npm run check:real` does it, and needs an admin login.

## F4 Checkout and customer orders

- Checkout: choose an address, coupon, full price summary from the server, place the order (cash on delivery).
- My orders: list with a status filter, order page with a timeline, cancel while allowed.

**Done when**
- The whole path from cart to order works on mocks, then again on the real API when it exists.
- If the total changes before the order is placed, the customer sees the new total and confirms again.
- Coupon errors, "we do not deliver there" and short stock each have their own message.

**State (2026-12-30):** done. Checked on the demo API at phone and desktop width, and on the real API in Chrome: the quote, the delivery fee, a governorate without delivery, coupons that work and that do not, placing an order, the list and its filter, the order page, cancelling (also too late), and the stock and the coupon use coming back. Returns on the order page are still mocked (P7-T04); they belong to F5.

## F5 Dashboard: coupons, orders, reports

- Coupons: list, create, edit, deactivate.
- Order queue with filters, order page with only the allowed next actions, mark as paid, cancel with a reason.
- Sales summary, low-stock report, return requests (customer and staff side).
- Final pass: remove every mock that has a real endpoint, accessibility, speed, README with screenshots. The README says that the frontend was built with AI.

**Done when**
- An order can go from placed to delivered and paid using the UI only.
- No mock is left for an endpoint that exists.
- `api-gaps.md` has no open row that breaks a screen.

**State (2026-12-31):** open until P7-T04. Everything is built, and only the returns are still mocked beside the real API. The sales summary and the low-stock report were checked in Chrome, at phone and desktop width, on the real backend code with a temporary database: right numbers, no demo bar, and a range that is too long says why. On the demo API, at phone and desktop width, an order goes from placed to delivered and paid through the UI only. No open row in `api-gaps.md` breaks a screen.

Checked on the real API as an admin, before Phase 6 ended: coupons, the audit log by order changes, the order queue, and an order from placed to delivered. Checked there after it, with normal settings: a customer places and cancels an order, and gets `403` for every staff request.

Left:
- **`npm run check:real`, once, with an admin login.** It covers mark-paid, staff cancel from packing with a coupon, two tabs on one order, the audit log and all three staff roles. It passed on the demo API; it has not run on the real one yet.
- P7-T04 (returns): compare the guess in `api-gaps.md` with the code, then delete `src/mocks/real-api-parts.js` and tick F5.
