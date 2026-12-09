# Store — Django

Electronics catalogue, customers, wishlist/cart, order requests, sales, payments,
deliveries, product pricing and PDF invoices/proforma quotations.
Client: [`FrontEnd/store`](../FrontEnd/store/README.md).

## Routes and roles

- `/store/`: public catalogue; signed-in customers also access their account,
  cart, favourites and orders.
- `/store/?workspace=1`: explicit staff workspace.
- `/store/api/`: catalogue, customer and staff resources; see `urls.py` for router
  actions and document routes.

Visitors browse products; customers submit order requests and see only their own
records. Staff manage sales, delivery status, cash payments, customers, quotations
and prices. Payments are arranged offline. Sales deduct stock; returned items
restore it using the backend's transaction logic.

Product inventory is owned by `stock`. Use the workspace's Stock link to create
products, blocks and subblocks. Formation product requirements are shared with
`formations`; manage categories, teachers, seasons and class hours there.
New customer accounts and quotations can be created directly in the store workspace.

## Development

Use the root [setup guide](../README.md). From the repository root:

```sh
python manage.py migrate
python manage.py check
python manage.py test store stock
python manage.py runserver_lan
```

Build the paired Vite app for templates/static assets. Configure database/media
storage through the project settings; no separate database is needed per app.
