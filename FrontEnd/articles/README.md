# Learn Me Journal

React + TypeScript + Vite frontend for the Django `articles` app.

## Run

Apply migrations with `python manage.py migrate` using the project's configured
environment, then start Django on port 8000.

```sh
npm ci
npm run dev
```

Open `http://127.0.0.1:5176/static/articles/`. API, media, and staff-login requests
are proxied to Django. `npm run build` type-checks the frontend, writes assets to
`articles/static/articles/`, and installs the template in
`articles/templates/articles/index.html`. Run `collectstatic` when deploying.

## Routes and authoring

- `/articles/`: public journal with search, category/tag/language filters and pagination.
- `/articles/<slug>/`: article, language switch, contents, sharing and related reading.
- `/articles/?view=manage`: editorial dashboard.
- `/articles/?view=new`: rich-text writing studio.
- `/articles/<slug>/?edit=1`: edit an existing article.

Staff (`is_staff`) and superusers can create, edit, delete and organise articles.
Use **Staff sign in**, the main admin hub, or an existing shared JWT login.
The same access is enforced by the API and Django admin.

The interface supports English, French and Arabic using `../shared` dictionaries,
header/footer and persistent language selection. Editorial content remains English/
Arabic; a French interface displays the available authored article rather than
machine-translating it. See [`articles/README.md`](../../articles/README.md).

The studio provides headings, emphasis, lists, quotes, code blocks, links, inline
image URLs, cover uploads (up to 8 MB), word count and language-specific preview.
Categories and tags can be created inline. A draft requires a title; publishing
requires title and content in every declared language. Future publication dates
schedule an article automatically without a background worker. Drafts and future
articles are excluded from all public discovery, counts and related results.

Cover descriptions, summaries, and body content have separate English/Arabic
fields. Arabic content is rendered RTL. The language filter includes bilingual
articles when searching for English or Arabic.

Related stories are selected from shared categories or tags; Django admin also
supports manually selected related articles. Admin has bulk publishing/featuring
actions and links to the rich-text studio.

## API

`/articles/api/` exposes `articles/`, `categories/`, `tags/`, and `me/`.
Articles also expose `featured/` and `meta/`. Lists use DRF page pagination.
Filters: `q`, `category`, `tag`, `language`, `featured`, `ordering`, and staff-only
`status` (`all`, `draft`, `live`, `published`, `scheduled`).

Create/update accepts JSON or multipart with a JSON `data` field and an `image`
file. An empty `category_ids` or `tag_ids` array clears selections; `image: null`
removes the cover. Content is sanitised server-side and before browser rendering.

## Checks

```sh
# From the repository root:
python manage.py test articles
# From FrontEnd/articles:
npm run lint
npm run build
```
