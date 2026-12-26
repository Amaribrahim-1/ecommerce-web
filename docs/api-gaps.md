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
| `GET /admin/audit-logs`, variants | An entry has only the variant's id, and there is no way to look up one variant. | Reads every product to find the name. | Return the item's name with each entry. |
| `409` answers | There is no error code, only a sentence, and a repeated SKU is not named. | Matches words in the sentence, so rewording it can lose the better text. At checkout the words also decide where the reason is shown (address, coupon, items): `src/features/checkout/problems.js`. With several variants, the form cannot mark the wrong SKU. | Add a stable `code`, and the repeated value in `details`. |
| `POST /checkout/quote` | Nothing tells a customer which governorates have delivery before they choose an address. | Says it at checkout, after the address is chosen. | A public list of the governorates with an active zone, with the fee. |
| Auth routes, `429` | `Retry-After` is sent, but CORS does not expose it, so the browser hides it from the page. | Always says "wait 15 minutes". | Add `exposedHeaders: ['Retry-After']` to the `cors()` options in `app.js`. |

## Known limits (no change needed)

- With Resend's test sender, the reset email reaches only the Resend account's own address.
- Auth routes allow 10 requests per 15 minutes per route by default. Repeated login tests can hit `429`.

## Guesses (the endpoint does not exist yet)

Mocks follow these. Check each one against the real code when its task is done.

| Backend task | Endpoint | Guess |
|---|---|---|
| P5-T01 | `POST /orders` | Body `{ addressId, couponCode?, expectedTotal, paymentMethod: "cod" }`, answer `201 { order }`, fields as in the backend's `docs/design/data-model.md`. A different total is a `409`; the new total is not needed in it, because the page asks for a new quote after every refusal. The cart is emptied. |
| P5-T04, P5-T05 | `/users/me/orders` | `GET /` with `status`, `page`, `limit`, answers `{ orders }` with whole orders and `meta`. `GET /:id` and `POST /:id/cancel` (optional `reason`) answer `{ order }`. Cancelling too late is a `409`. An order item has no slug and no image, so it has no picture and no link to the product. |
| P6-T01 | `/admin/orders` | List with filters, and `GET /:id` with the allowed next actions. |
| P6-T02 | Status change | Either one `PATCH /:id/status` or one endpoint per action. Open, so it stays behind one function. |
| P6-T03, P6-T04 | `/admin/orders/:id/mark-paid`, `/cancel` | `POST`; cancelling needs a `reason`. |
| P7-T02, P7-T03 | `/admin/reports/sales`, `/low-stock` | `GET` with a date range, and with a `threshold`. |
| P7-T04 | Return requests | As written in the backend's phase 7 file. |
