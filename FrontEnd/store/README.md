# Learn Me Store — React + Vite

A customer-facing electronics catalogue and a staff workspace for sales, cash collection, delivery follow-up, customer history, proforma quotations, and formation product links.

## Requirements

- Node.js 22 or newer
- The existing Django project running at `http://127.0.0.1:8000`

## Development

```bash
npm install
npm run dev
```

Open `http://127.0.0.1:5174`. Vite proxies the existing Django API and media routes to port `8000`. The store uses the backend's existing `/store/api/`, `/stock/api/`, and `/formations/api/` endpoints. No backend project or migration is included in this app.

## Production build

From this directory:

```bash
npm run build
```

The build outputs application assets to `store/static/store/` and moves the generated HTML entry point to `store/templates/store/index.html`, which is the template rendered by the existing `store.views.index` view. Run the build from this app directory so the relative output paths resolve correctly.

## Notes about supported backend operations

- Stock creation, stock corrections, and storage locations remain in the Stock workspace (`/stock/`).
- Formation catalog entries can be linked to store products using `required_product_ids`.
- Season component availability is displayed from the existing components endpoint. The current backend exposes this endpoint as read-only, so per-student component quantities cannot be edited from this UI without extending the backend API.
- Orders and sales are recorded without online payment. Staff can record cash payments and outstanding balances.
- Marking a delivery as returned uses the backend return action, which restores the sale items to stock. Marking it delivered completes the sale and removes it from the awaiting-delivery queue.
