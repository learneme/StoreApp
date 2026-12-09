# Stock — React + TypeScript + Vite

Staff inventory dashboard at `/stock/`. Backend: [`stock`](../../stock/README.md).
Visitors and customer/student accounts cannot load inventory data.

## Workflows

- Search/filter products by block/subblock or catalogue category and load
  additional pages.
- Open **Manage blocks & subblocks** to create, rename, move or delete locations.
  Create a block before its subblocks. Product-bearing locations cannot be deleted.
- Open **Manage product categories** to group products by what they are,
  independently of where they are stored. Deleting a category leaves its
  products uncategorised.
- Add/edit products, images, references, prices, category and storage location.
  Category, block and subblock fields use searchable dropdowns.
- Initial quantities are supported at creation; subsequent quantity changes are
  recorded through stock-movement operations.

`components/Locations.tsx` manages location forms; `ProductCategories.tsx`
manages catalogue categories; `ProductFormModal.tsx` manages products;
`components/SearchSelect.tsx` is the reusable searchable dropdown;
`lib/api.ts` handles staff APIs, CSRF and full location-directory pagination.
English/French/Arabic copy and site navigation come from `../shared`.

## Development

Run Django on port 8000 (root setup guide), install Node.js 22+, then from here:

```sh
npm ci
npm run dev
npm run lint
npm run build
```

Use the printed Vite URL with `/static/stock/`, or build and open Django `/stock/`
for shared session testing. Builds type-check and write `stock/static/stock/` and
`stock/templates/stock/index.html`. Run `collectstatic` for deployment.
Backend checks: `python manage.py test stock` from the repository root.
