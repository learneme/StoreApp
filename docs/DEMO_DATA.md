# Demo data

`seed_demo_data` fills every part of Learn Me with realistic sample records so
you can preview the public pages and the staff workspaces without entering data
by hand. It covers articles, warehouse blocks and products, store customers and
orders, the formations catalogue, classes, attendance and the office task list.

The command is **idempotent**: running it again skips records that already exist.
It never overwrites real records and never wipes the database.

## Quick start

### With Docker

Add this to `.env`:

```dotenv
LOAD_DEMO_DATA=true
```

Then start or restart the site:

```bash
docker compose up --build -d
docker compose logs -f web
```

The entrypoint runs `migrate`, then `seed_demo_data`, then Gunicorn. On later
starts the command only fills in anything that is missing.

To seed an already-running container without restarting it:

```bash
docker compose exec web python manage.py seed_demo_data
```

### With plain Python

```bash
export DJANGO_SECRET_KEY=local-dev-secret
export DATABASE_URL=sqlite:///db.sqlite3   # or your PostgreSQL URL
python manage.py migrate
python manage.py seed_demo_data
python manage.py runserver_lan
```

`runserver_lan` binds to `0.0.0.0:8000` so other devices on the same Wi-Fi can
open the site. See [LAN_ACCESS.md](LAN_ACCESS.md).

## Demo sign-in accounts

All demo accounts use the same password. The default is `demo12345`.

| Username | Role | What it unlocks |
| --- | --- | --- |
| `demo_admin` | Superuser | Django admin, groups, everything |
| `demo_staff` | Staff | All staff workspaces (stock, store, formations, management) |
| `demo_student_1` | Student | Student applications and formation wishlist |
| `demo_student_2` | Student | Student applications, confirmed enrollment |
| `demo_student_3` | Student | Pending application |
| `demo_customer_1` | Customer | Cart, wishlist, delivered order |
| `demo_customer_2` | Company customer | In-store sale and proforma quotation |

Set a different password when seeding:

```bash
python manage.py seed_demo_data --password "a-better-demo-password"
# or
DEMO_PASSWORD="a-better-demo-password" python manage.py seed_demo_data
```

If an account already exists, the command leaves its password and roles
unchanged. Use `--reset` (described below) to delete and recreate the demo
accounts, or change the password normally:

```bash
docker compose exec web python manage.py changepassword demo_staff
```

> These are **demo** accounts with a known default password. Use `--clear` before
> putting a database with demo data on a public network, or at least change the
> passwords.

## What gets created

| Section | Sample records |
| --- | --- |
| Articles | 2 categories, 4 tags, 3 published articles and 1 staff draft, with English content and some Arabic fields |
| Stock | 2 blocks ("Electronics", "Tools & Consumables"), 5 sub-blocks, 8 products with references `DEMO-*`, and 11 audited stock movements |
| Store | 2 customer profiles (individual and company), contacts, addresses, a public demo wishlist with 2 boards, 1 active cart with items, 2 completed sales, 2 cash payments, 1 delivery, 1 proforma |
| Formations | 2 categories, 3 tags, 2 teachers, 2 programmes, 3 published formations, programme links, 8 required-component rows |
| Classes | 3 seasons (2 open, 1 started), 4 enrollments in different statuses, 2 formation payments, 3 class sessions, 4 attendance records, status history |
| Management | 2 groups, 3 tasks (including one completed and one assigned to a group), 2 private reminders |

The dates are relative to the day you run the command, so open seasons and class
sessions stay meaningful. The in-progress season has two completed past sessions
and one future session.

## Browse the sample data

After starting the site:

| Page | Address |
| --- | --- |
| Home | `http://localhost:8000/` |
| Articles | `http://localhost:8000/articles/` |
| Formations catalogue | `http://localhost:8000/formations/` |
| Formations staff workspace | `http://localhost:8000/formations/?workspace=1` |
| Store | `http://localhost:8000/store/` |
| Store staff workspace | `http://localhost:8000/store/?workspace=1` |
| Stock workspace | `http://localhost:8000/stock/` |
| Management | `http://localhost:8000/management/` |
| Staff hub | `http://localhost:8000/admin/` |
| Django admin | `http://localhost:8000/admin/django/` |

Sign in with `demo_staff` for staff screens. Use `demo_admin` for Django admin
and group management. Student and customer accounts show the non-staff views.

## Repeat safely

```bash
# Create anything that is missing; leave existing records alone.
python manage.py seed_demo_data

# Delete only the demo records this command owns, then recreate them.
python manage.py seed_demo_data --reset

# Delete only the demo records and stop (do not recreate).
python manage.py seed_demo_data --clear
```

What `--reset` and `--clear` will and will not delete:

- They target specific demo keys: `demo_*` accounts, `DEMO-*` product references,
  known article slugs, known formation/programme slugs, known season/task/
  reminder names, and sales/proformas carrying the `Demo seed` marker.
- They never drop tables, flush the database, or delete real records.
- Shared taxonomy (categories, tags, blocks) is only removed when no remaining
  record uses it.
- If a real sale, cart or formation still references a demo product or block,
  that demo object is kept and a warning is printed. Delete or reassign the real
  reference first if you want a full cleanup.

`--reset` is useful while designing the UI: it restores a predictable sample set
without touching your own data.

## Check the result

From a shell:

```bash
docker compose exec web python manage.py shell -c "
from articles.models import Article
from stock.models import Product
from store.models import Sale
from formations.models import Formation, Season, Enrollment
print('articles', Article.objects.count())
print('products', Product.objects.count())
print('sales', Sale.objects.count())
print('formations', Formation.objects.count(), 'seasons', Season.objects.count(), 'enrollments', Enrollment.objects.count())
"
```

You should see at least 4 articles, 8 products, 2 sales, 3 formations, 3 seasons
and 4 enrollments.

## Notes

- Demo records do not include image files. The interfaces use their normal
  empty-image placeholders; upload an image through the staff screens if you want
  to test media handling.
- User-authored content is in English with optional Arabic fields, matching the
  rest of the catalogue. The interface itself still follows the EN/FR/AR
  language selector.
- Demo sales deduct stock through the audited stock ledger, so the stock screens
  and sale receipts agree.
- The demo password warning is printed whenever the default password is used.
  That is expected on a throwaway demo database.

## Uninstall the demo data

```bash
python manage.py seed_demo_data --clear
```

This leaves schema, real accounts, real catalogue records and uploads untouched.
