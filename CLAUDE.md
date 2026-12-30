# E-commerce web: frontend of the learning project

The store and the staff dashboard for the API in `../E-Commerce`. The user is learning **backend** there and writes that side. **Claude owns this frontend completely**: design, code, checks and decisions.

## How we work

- You are the **implementer and the owner**, not a mentor. The "do not write code" rules of the backend repo do not apply here.
- **Never ask the user anything, and never stop halfway to wait for a yes or no.** They open the chat only when the task is finished, look at `http://localhost:5173` in Chrome, and say whether they like it. A question means hours of nothing.
  - Unclear? Choose what a senior frontend engineer would choose and continue.
  - Blocked by something only the user can do (a secret, an account, the backend is off or lacks an endpoint)? Use a mock for that part, finish everything else, and list it at the end.
  - A command was refused? Do not try to get around it. Find another normal way or skip that step, and say so at the end.
  - This covers frontend decisions inside this folder. It is not permission to delete the user's work, change the backend, push, or publish anything.
- Record a decision in one line under "Decisions" below when a later session needs it.
- Talk to the user in casual **Egyptian Arabic**, short, technical terms in English. Code, comments, commits and files are in **English**.
- At the end of a task: say what to open and what to click, what was not checked, and any new row in `docs/api-gaps.md` that needs a backend change.

## Files

- `docs/tasks.md`: the five tasks and when each one is done. Tick a task only when its "Done when" list was really checked.
- `docs/api-gaps.md`: guesses about endpoints that do not exist yet, and differences between what the UI needs and what the API gives.

## The backend (`../E-Commerce`) is read-only from here

- **Never edit, commit or run scripts there.** The user is working in it, often at the same time. A needed change goes into `docs/api-gaps.md`.
- For an endpoint that exists, the truth is the **code** (`src/modules/*/*.routes.js`, `*.validation.js`, `*.service.js`). It can be uncommitted work in progress.
- For one that does not exist yet: `docs/tasks/phase-*.md` and `docs/02-decisions.md`.
- Never read or print its `.env`.

## API facts

- Base URL `http://localhost:3000/api/v1` by default, from `VITE_API_URL`. CORS allows `http://localhost:5173`, so the dev port is fixed (`strictPort`). On this machine the backend runs on port 4000, set in `.env.local` (gitignored).
- Success: `{ status: "success", data, meta? }`. Error: `{ status: "fail" | "error", message, details? }`, where `details` is `[{ location, path, message }]` for form fields.
- `401` = drop the session. `403` = wrong role, or a deactivated account at login. `404` = also "not yours". `409` = conflict. `429` = rate limited (auth routes: 10 requests per 15 minutes per route by default).
- Money is integer **piasters**. Dates are UTC ISO strings, shown in Africa/Cairo.
- Roles: `customer`, `admin`, `catalog_manager`, `order_operator`. Cart, addresses and checkout are customer only; staff get `403`.

## Stack

React, Vite, React Router, TanStack Query, Tailwind CSS, shadcn/ui, React Hook Form, Zod, MSW. **JavaScript only.** Latest stable versions; read the current docs (Context7) before using a library, not memory.

## Code rules

- Organize by feature (`src/features/<name>`), with shared UI and helpers in `src/components` and `src/lib`.
- One API client: it adds the token, unwraps `data`, and turns errors into one error type. No `fetch` anywhere else.
- Server data lives in TanStack Query, never copied into another store.
- The server owns prices, totals, stock and permissions. The UI shows them and never computes a total to send. Hiding a button is not security.
- Money and dates are formatted in one place.
- Every screen handles loading, empty, error and success, and works on a phone and with the keyboard.
- **Mocks (MSW) only for endpoints that do not exist yet.** Everything else goes to the real API. Remove the handler when the real endpoint is ready.
- Demo data goes in **through the API only**, never straight into the database, and never deletes anything it did not create.
- No secrets in the repo: everything in a `VITE_` variable is public in the browser.

## Git

- Small English commits, one per finished step. **No Co-Authored-By or other attribution line** (the user's rule).
- Commit here without asking. Do not create a remote or push unless asked.

## Decisions

- **Vite SPA, not Next.js:** most screens are behind a login, and the API is already a separate server. A Next server in between would also make every login come from one IP for the backend's rate limiter.
- **English UI, left to right:** the product search index uses English word rules.
- **Token in `localStorage`, behind one module:** there is no refresh token, so keeping it in memory would log the user out on every reload, and `sessionStorage` would do it in every new tab. Cost: an XSS bug could read it, so never render raw HTML. The token lives one day by default.
- **Demo API when the backend is off (development only):** `src/mocks/start.js` checks `/health` at startup. If nothing answers, MSW answers instead, a yellow bar says so, and the data and session use their own storage keys. `VITE_DEMO=on|off` forces it. When an endpoint it covers (auth, account, catalog, cart, quote) changes in the backend, change `src/mocks/` too.
- **Missing parts beside the real API (development only):** `PARTS` in `src/mocks/real-api-parts.js` lists what the backend does not have yet: `returns`, `sales`, `lowStock` (Phase 7). The rest is real. The list is changed by hand, never by asking the API: a router that checks the token first answers `401` for a route that was never built too, so a half-built part would look finished. Take a part out only when all its routes are built and compared with the mock. The reports count real orders and products; a return stays in this browser. Delete the file when Phase 7 is done.
- **The store is called Dukkan.** Petrol, saffron, one awning motif; tokens live in `src/index.css`. Light theme only.
- **Staff are kept out of the whole store, not only the account pages.** `/` sends them to `/dashboard`; anything else shows a 403 page. To see the store as a shopper, log out.
- **Forms validate on submit, then on change; never on blur.** An error that appears on blur moves the submit button away from the click.
- **Private queries use `userKey(userId, ...)`** (`src/features/auth/api.js`), so one account never sees another's cache.
- **List filters and the chosen size and color live in the URL.** That is what makes links shareable and brings a guest back to the same choice after login. `src/features/catalog/filters.js` drops values the API would refuse, and holds prices in pounds in the URL, piasters for the API.
- **Guests have no cart.** "Add to cart" sends them to login; they press it again after. Nothing is added behind their back.
- **Cart changes run one at a time** (a shared mutation `scope`), and each answer replaces the cached cart.
- **After a refused order the page asks for a new quote** and shows what that says: a new total to accept, or the reason. The refusal's own text is only the fallback. Without an answer (network, `5xx`) it says the order may exist and links to the orders.
- **Demo products:** `src/mocks/catalog.js` feeds the demo API and `npm run seed:demo` (real API, asks for a staff login, only adds). Photos come from DummyJSON's public CDN.
- **Staff data is read again after every change** (`src/features/dashboard/api.js`), also after a refused one, because a `404` or `409` means the screen was old.
- **First stock is a second request** after a product or variant is created. If it fails, the product stays and the page names the SKUs without stock.
- **Dialogs opened from state use `src/components/shared/dialogs.jsx`**: it gives the focus back to the button that opened them.
- **Dashboard list filters use `useUrlFilters`**, which starts from the address bar so two quick changes do not undo each other.
- **Staff order actions come from the server's `allowedActions`**, which names the next state (`accepted`), not the endpoint (`/accept`). `sendAction` (`src/features/manage-orders/api.js`) is the one place that turns one into the other.
- **Returns have no page of their own for customers:** they are asked for and followed on the order page.
- **Days in filters, coupons and reports are Cairo days in the URL and the form, UTC moments for the API** (`src/lib/day-range.js`).
- **At most 4 end-to-end workers.** More of them, or a second Vite server, did not make the run faster, and the computer went off during a run with 8.
- **The end-to-end tests have their own Vite cache folder** (`E2E` in `vite.config.js`), so they run while `npm run dev` is open.
- **Checks:** `npm run lint`, `npm test`, `npm run test:e2e` (demo API, port 5199, the installed Chrome, desktop and phone).
- **`npm run check:real`** takes orders through the UI on the real API with every staff role. It needs an admin login that only the user has, so the user runs it.
