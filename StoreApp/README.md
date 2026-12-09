# StoreApp — Django project configuration

This package joins the seven Django apps. `settings.py` configures the database,
authentication, sessions, REST pagination, static/media storage and localization.
`urls.py` registers app routes, the account API, `/healthz/`, the staff hub at
`/admin/`, and Django admin at `/admin/django/`.

See the root [README](../README.md) for environment variables, Docker deployment
and database setup. Common commands from the repository root:

```sh
python manage.py migrate
python manage.py check
python manage.py test
python manage.py seed_demo_data       # optional sample content
python manage.py collectstatic --noinput
python manage.py runserver_lan        # 0.0.0.0:8000 for LAN access
```

`DJANGO_SECRET_KEY` is required. PostgreSQL is the production default; tests can
use `DATABASE_URL=sqlite:///:memory:`. `LocaleMiddleware` uses the language cookie
shared by the frontends for Django's translated admin and validation messages.
Build all seven Vite apps before collecting production static files.

Operational guides live in [`docs/`](../docs): data persistence and backups,
demo data, and LAN/hotspot access.
