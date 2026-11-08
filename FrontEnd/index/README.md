# Learn Me Public Landing Page — React + Vite

The public Learn Me home page connects visitors to the electronics store, formations, courses, articles, and the internal staff workspaces. Each section links to the Django app's existing URL.

## Requirements

- Node.js 22 or newer
- The existing Django project running at `http://127.0.0.1:8000`

## Development

```bash
npm install
npm run dev
```

Open `http://127.0.0.1:5173`. Vite proxies app and API routes to the existing Django server on port `8000`.

## Production build

```bash
npm run build
```

The build writes static assets to `index/static/index/` and moves the HTML entry point to `index/templates/index/index.html`, which is rendered by the existing `index.views.index` view. Run the command from this app directory so the relative output paths resolve correctly.
