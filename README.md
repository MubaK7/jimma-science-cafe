# Jimma Science Cafe — QR Table Ordering & Staff Dashboard

Mobile-first QR table ordering web application for **Jimma Science Cafe** (Jimma, Ethiopia), paired with a login-protected staff dashboard and a SQLite-backed Node/Express API (plus a standalone browser Demo Mode fallback).

> **Important:** All menu categories, dishes, descriptions, ETB prices, and sample images shipped in this repository are **editable sample placeholders** for demonstration only. Replace them with Jimma Science Cafe’s finalized menu before live service.

---

## Features & Routes

### Guest Ordering Experience
- **`/?table=12`** — Menu home: reads table number from URL, persists in `sessionStorage`, shows persistent `Table 12` chip, warm Ethiopian-inspired header border, search bar, horizontally scrollable category tabs, 4:3 lazy-loaded food cards, unavailable item states, loading skeletons, and error retry state.
- **No/Invalid table (`/` or `/?table=abc`)** — Prompts the guest to enter or select an active table (1–20) before ordering while still allowing menu browsing.
- **Item detail modal** — Large 4:3 photo, full description, ETB price, required & optional choices with extra pricing, quantity selector (`1–20`), special request note, and live line total.
- **Cart drawer** — Adjust quantities, remove items, highlights items that become unavailable (blocking checkout until removed), and friendly empty-cart state.
- **`/review`** — Order confirmation screen displaying the table number, full itemized summary, and total ETB. Uses a client-generated `order_key` so double-taps or network retries never create duplicate orders.
- **`/order/:id`** — Confirmation & live polling status tracker (`Received` → `Preparing` → `Ready`, plus `Served` completion).
- **Call waiter sheet** — Accessible from the floating bottom bar on every guest screen (`Assistance`, `Napkins / Cutlery`, `Water`, `The bill`, `Other` + optional note). Prevents duplicate open spam for the same table and request type.

### Staff Dashboard (Separate, Login-Protected)
Never linked from the public guest menu.
- **`/staff/login`** — Username/password authentication with scrypt-hashed passwords and 30-minute inactivity session expiry.
  - Initial test credentials (replace before live service):
    - Waiter / Kitchen (`staff` role): `staff` / `staff123`
    - Manager (`manager` role): `manager` / `manager123`
- **`/staff`** — Live Orders Board with `Active`, `Ready`, and `Served / Completed` tabs, newest/oldest sort, optional sound alert chime, sequential status buttons (`Received → Preparing → Ready → Served`), and manager-only order cancellation.
- **`/staff/requests`** — Open waiter calls with table number, request type, note, age, `Resolve` action, and resolved history.
- **`/staff/menu`** — Instant on/off availability switches for all staff, manager-only item/category creation & editing, plus a Table QR Code preview tool.

### Server Mode vs. Demo Mode
- **Local Server Mode (`npm start` / `npm run dev`):** Connects to the Express + `node:sqlite` backend (`data/jimma-science-cafe.sqlite`). Orders and waiter requests are persisted on the server and shared across devices/tabs with `/staff`.
- **Demo Mode (`/?mode=demo`, or automatically when no backend is reachable):** Stores orders, waiter requests, and menu edits in `localStorage` on one browser only. Displays a visible `"Demo mode – orders stay in this browser and are not sent to the cafe"` banner, never claims orders reached the cafe, and provides a `"Demo tools: test tables"` helper panel.

---

## Running Locally

```bash
npm install
npm run build
npm start
```

Open `http://localhost:3001/?table=12` for the guest view and `http://localhost:3001/staff/login` for staff.

For development with hot reload (`vite` on `:5173` + Express API on `:3001`):

```bash
npm run dev
```

Run tests:

```bash
npm test
npm run typecheck
```
