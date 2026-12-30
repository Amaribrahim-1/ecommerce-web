# API gaps

The backend is the source of truth. This file holds what the frontend needs but does not have, and what it guesses until an endpoint exists. When a row is settled, delete it.

## Differences (the endpoint exists)

| Endpoint | What is missing | What the UI does now | Suggested backend change |
|---|---|---|---|
| `GET /cart` | A line has no product image and no slug, so the cart cannot show a picture or link back to the product. | Shows the title, size and color only. | Add `image` and `slug` to each line. |
| `GET /products/:slug` | Images belong to the product, not to a color, so choosing "green" cannot show the green photos. | Shows all photos; the shopper picks. | Optional `color` on each image. Only worth it if the catalog has many colors. |
| `GET /admin/audit-logs` | Only `actorId` is returned, and there is no "get user by id" endpoint. | Finds names in the staff list, and shows the end of the id for anyone else, such as a former staff member. | Return the actor's name with each entry. |
| `GET /admin/products` | No search by title or SKU. | Filters by category and visibility only. | Add `q`, if the catalog grows. |
| Admin categories | There is no staff list, and the public list has active categories only. A category that was hidden cannot be found again to show it. | Reads every product (up to 2,000) and finds hidden categories through them. An empty category cannot be found that way, so the UI offers to delete it instead of hiding it. | Add `GET /admin/categories`, with hidden ones and a product count. |
| `GET /admin/users` | Filters by one role only, so "all staff" is not one list. | One request for each staff role, up to 100 accounts each. | Accept several roles, or add `staff=true`. |
| `GET /admin/audit-logs`, variants and orders | An entry has only the id, and there is no way to look up one variant. An order entry has no order number. | Reads every product to find the name of a variant. An order shows the end of its id. | Return the item's name, or the order's number, with each entry. |
| `409` answers | There is no error code, only a sentence, and a repeated SKU is not named. | Matches words in the sentence, so rewording it can lose the better text. At checkout the words also decide where the reason is shown (address, coupon, items): `src/features/checkout/problems.js`. With several variants, the form cannot mark the wrong SKU. Deleting a product has two reasons, stock and an open order, told apart by the word "order" (`edit-product-page.jsx`). | Add a stable `code`, and the repeated value in `details`. |
| `POST /checkout/quote` | Nothing tells a customer which governorates have delivery before they choose an address. | Says it at checkout, after the address is chosen. | A public list of the governorates with an active zone, with the fee. |
| Auth routes, `429` | `Retry-After` is sent, but CORS does not expose it, so the browser hides it from the page. | Always says "wait 15 minutes". | Add `exposedHeaders: ['Retry-After']` to the `cors()` options in `app.js`. |

| `GET /admin/audit-logs`, filters | `action` and `entityType` accept only a fixed list, which has nothing for returns yet. | Has the texts for those entries, but leaves them out of the filter, because the API would refuse them. | Add the return actions to `AUDIT_ACTIONS` in Phase 7; then change `isKnownToApi` in `src/features/audit/describe.js`. |

## Known limits (no change needed)

- With Resend's test sender, the reset email reaches only the Resend account's own address.
- Auth routes allow 10 requests per 15 minutes per route by default. Repeated login tests can hit `429`.

## Guesses (the endpoint does not exist yet)

Mocks follow these. **Nothing here switches to the real API by itself.** A route that was never built can answer `401`, the same as one that exists, when its router checks the token first: `/users/me/orders/:id/return-requests` does that today, and `/admin/reports` will if it becomes one router. So when a task is done, check its row against the real code, change the UI and the demo API where they differ, then take the part out of `PARTS` in `src/mocks/real-api-parts.js`. The returns are one part: they leave together, when all four routes work.

| Backend task | Endpoint | Guess |
|---|---|---|
| P7-T02 | `/admin/reports/sales` | `GET` with `from` and `to` (at most 366 days), answers `{ report: { from, to, revenue, paidOrders, averageOrderValue, ordersByStatus, couponOrders, totalDiscount } }`. An order belongs to the day it was placed. |
| P7-T03 | `/admin/reports/low-stock` | `GET` with `threshold`, `page`, `limit`, answers `{ variants: [{ variantId, productId, title, sku, size, color, stock }] }` and `meta`. |
| P7-T04 | Return requests, customer | `POST /users/me/orders/:id/return-requests` with `{ items: [{ variantId, quantity }], reason }`. `GET /users/me/return-requests`: the page reads the newest 100 and picks those of the order, so an `orderId` filter would help. Allowed for 14 days after delivery, one open request for each order. |
| P7-T04 | Return requests, staff | `GET /admin/return-requests` with `status`; `PATCH /:id` with `{ status }` or `{ refundStatus: "refunded_manually" }`. A request has `orderNumber`, `customer`, and the title, SKU, size and color of its items. `received` makes the refund `pending`. |

Two wishes for P7-T04: a reason when staff refuse a return, because the customer sees only "Refused" today, and the last day for a return on the order, because the UI cannot know the server's 14 days.
