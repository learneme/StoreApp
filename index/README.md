# Index — Django

Serves the public home page and provides the shared account/session API used by
all frontends. Client: [`FrontEnd/index`](../FrontEnd/index/README.md).

## Routes

- `/`: home page linking formations, store, articles and contact information.
- `/api/account/`: current account and available roles.
- `/api/account/session/`: connect authenticated JWT login to a Django session.
- `/api/account/logout/`: end the shared session.
- `/api/token/`, `/api/token/refresh/`: JWT endpoints registered by the project.

The shared session lets a user move between session-protected workspaces after
logging in through a public app. Staff links appear only for staff accounts.
The admin hub at `/admin/` is registered in `StoreApp/urls.py`.

## Development

Follow the root [README](../README.md), then run from the repository root:

```sh
python manage.py migrate
python manage.py test index
python manage.py runserver_lan
```

Build `FrontEnd/index` to refresh the home page and `static/index/language.js`.
The latter localises the Django hub and connects its language selector to the
shared English/French/Arabic preference. Django admin uses LocaleMiddleware and
the `django_language` cookie.
