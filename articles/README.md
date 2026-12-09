# Articles — Django

Public journal and staff editorial API. Supports drafts, scheduled publication,
featured articles, bilingual content, categories, tags and related reading.
See the [frontend guide](../FrontEnd/articles/README.md) for the rich-text studio.

## Routes and workflow

- `/articles/`, `/articles/<slug>/`: journal and article pages.
- `/articles/?view=manage`: staff editorial dashboard.
- `/articles/?view=new`, `/articles/<slug>/?edit=1`: create/edit.
- `/articles/api/articles/`, `categories/`, `tags/`, `me/`: API resources.
  Articles also expose `featured/` and `meta/`.

Visitors only see currently published content. Staff/superusers can manage drafts,
schedule publication and edit taxonomy. Create categories/tags directly in the
editor sidebar. Lists support search, category, tag, content language and pagination.
Drafts and future articles are excluded from public counts and related results.

Publishing validates title/body for each declared content language. English and
Arabic are editorial content languages; the interface also supports French.
HTML is sanitised server-side. Cover uploads support image validation and size
limits; article writes accept JSON or multipart with a JSON `data` field.

## Development

Configure the project using the root [README](../README.md), then:

```sh
python manage.py migrate
python manage.py test articles
python manage.py runserver_lan
```

Run these from the repository root. Build `FrontEnd/articles` for the Django
template/static assets, then run `collectstatic` when deploying.
