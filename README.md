# Dukkan: store and staff dashboard

The frontend of an e-commerce learning project: a clothes store for customers, and a dashboard for the people who run it.

**Live:** [ecommerce-web-rho-nine.vercel.app](https://ecommerce-web-rho-nine.vercel.app). The server is on a free plan, so the first page can take about a minute to load.

**This frontend was built with AI.** Claude (Anthropic) made the design, the code, the tests and this file. The backend is a separate project, [ecommerce-api](https://github.com/Amaribrahim-1/ecommerce-api) (Node.js, Express, MongoDB). Its owner built it to learn backend development, with Claude as mentor and co-writer. This side exists so that the API has a real client.

![The home page of the store](docs/screenshots/store-home.png)

## What it does

**Customers** search and filter products, choose a size and color, fill a cart, save addresses, check a coupon and place a cash-on-delivery order. They follow the order, cancel it while that is allowed, and ask for a return.

**Staff** see only the sections of their role:

| Role | Sections |
|---|---|
| Catalog manager | products, variants, stock, categories, low stock |
| Order operator | orders, returns |
| Admin | all of these, and coupons, sales, shipping zones, staff accounts, audit log |

| | |
|---|---|
| ![Product list with filters](docs/screenshots/store-products.png) | ![Product page](docs/screenshots/store-product.png) |
| ![Dashboard overview](docs/screenshots/dashboard-overview.png) | ![Order queue](docs/screenshots/dashboard-orders.png) |
| ![One order with its next actions](docs/screenshots/dashboard-order.png) | ![Sales summary](docs/screenshots/dashboard-sales.png) |

On a phone:

<p>
  <img src="docs/screenshots/phone-home.png" width="240" alt="Home page on a phone">
  <img src="docs/screenshots/phone-orders.png" width="240" alt="A customer's orders on a phone">
  <img src="docs/screenshots/phone-order.png" width="240" alt="One order with its timeline on a phone">
</p>

## Run it

You need Node.js 24 or later. The backend is optional.

```sh
npm install
npm run dev
```

Open <http://localhost:5173>. If the API does not answer, a **demo API** inside the browser takes its place, and a yellow bar says so. Its accounts all use the password `demo-password`:

| Email | Role |
|---|---|
| `customer@demo.test` | customer |
| `admin@demo.test` | admin |
| `catalog@demo.test` | catalog manager |
| `orders@demo.test` | order operator |

To use the real API, copy `.env.example` to `.env.local` and set its address:

| Variable | Default | Meaning |
|---|---|---|
| `VITE_API_URL` | `http://localhost:3000/api/v1` | Where the API is. It must allow `http://localhost:5173` in CORS. |
| `VITE_DEMO` | `auto` | `auto`: the demo API answers when the real one is off. `on`: always. `off`: never. |

Every `VITE_` variable is public in the browser, so never put a secret in one. A production build does not contain the demo API.

`npm run seed:demo` adds demo products to the real API, through the API. It asks for a staff login and only adds.

## State

Every screen uses the real API, for customers and for staff. What the screens still miss from it is listed in [docs/api-gaps.md](docs/api-gaps.md).

## Checks

```sh
npm run lint
npm test            # unit tests
npm run test:e2e    # in Chrome, desktop and phone size, on the demo API
npm run build
```

The end-to-end tests need Google Chrome. They include an accessibility scan (axe) of the pages and dialogs.

`npm run check:real` takes two orders and a return through the UI on the real API, with every staff role. It needs both servers running and the login of an admin, and only a development database: it leaves a few accounts, orders and returns named "Check".

## How it is built

React, Vite, React Router, TanStack Query, Tailwind CSS, shadcn/ui, React Hook Form and Zod, in JavaScript. MSW is the demo API.

```
src/app         routes and providers
src/features    one folder for each feature, with its pages, requests and rules
src/components  shared UI
src/lib         API client, money and dates
src/mocks       the demo API
tests           unit and end-to-end tests
```

- The server decides prices, totals, stock and permissions. The UI shows them and never computes a total to send.
- Money is in integer piasters. Dates are UTC, shown in Cairo time.
- Filters live in the URL, so a filtered list can be shared as a link.

More decisions and their reasons are in [CLAUDE.md](CLAUDE.md), the working notes for the AI.
