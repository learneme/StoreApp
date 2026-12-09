# Stock — Django

Owns inventory, product storage and stock movements. Products are shared with the
store and formation component kits. See the [Vite client](../FrontEnd/stock/README.md).

## Routes and roles

- `/stock/`: inventory workspace.
- `/stock/api/blocks/`, `/subblocks/`, `/product-categories/`, `/products/`,
  `/stock-updates/` (all under `/stock/api/`): staff/superuser-only endpoints.
- Public product discovery uses the store API, not the internal inventory API.

## Workflow

Open **Manage blocks & subblocks** to create a block, then a child subblock.
Create/edit/delete locations in this panel; select the location in the product
form. Blocks have unique names, and subblock names are unique within their block.
Deleting a location containing products returns a validation error. Move those
products first. Deleting an empty block also removes its empty subblocks.

**Manage product categories** is separate from storage. A category describes
what a product is (for example Sensors or Tools), while block/subblock describes
where it is stored. Categories are optional; deleting one makes its products
uncategorised instead of deleting them. The product list can filter by category
and the product form uses searchable dropdowns for category, block, and subblock.

Product creation can record initial quantity with its stock movement. Later
quantity changes use stock movements rather than editing product quantity.
Store sales/returns also change stock through the backend's transaction logic.
Location selectors load the complete paginated directory.

## Development

Configure Python dependencies and database using the root [README](../README.md).
From the repository root:

```sh
python manage.py migrate
python manage.py test stock
python manage.py runserver_lan
```

`models.py` defines inventory records; `serializers.py` handles input validation;
`api.py` handles access and location deletion errors. Build `FrontEnd/stock` to
refresh the Django template and static assets.
