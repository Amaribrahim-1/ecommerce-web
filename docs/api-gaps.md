# API gaps

The backend is the source of truth. This file holds what the frontend needs but does not have. When a row is settled, delete it.

## Differences (the endpoint exists)

None open.

## Known limits (left out on purpose)

- A `409` answer has no error code, only a sentence, and a repeated SKU is not named. The UI matches words in the sentence, so rewording one in the backend can lose the better text. At checkout the words also decide where the reason is shown (`src/features/checkout/problems.js`). With several variants, the form cannot mark the wrong SKU.
- Product images belong to the product, not to a color, so choosing "green" cannot show only the green photos.
- With Resend's test sender, the reset email reaches only the Resend account's own address.
- Auth routes allow 10 requests per 15 minutes per route by default. Repeated login tests can hit `429`.
- `POST /orders` allows 10 requests per 15 minutes for each customer account.
- The low-stock page always sends its own threshold and starts at 5 (`src/features/reports/thresholds.js`), so the backend's `LOW_STOCK_THRESHOLD` does not change it.
