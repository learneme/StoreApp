# Data persistence

This guide explains where Learn Me stores its data, which commands are safe,
which ones delete data, and how to back up and restore both the database and
uploaded files. It covers the Docker setup (the default) and a local SQLite
setup.

The short version: **`migrate` changes the schema without deleting rows, the
PostgreSQL data lives in the named Docker volume `storeapp_pgdata`, and uploads
live in the named Docker volume `storeapp_media`. Rebuilding the image or
running `docker compose down` keeps both. Only commands such as
`docker compose down -v` or deleting a volume destroy data.**

## Where the data lives

| Data | Location | Survives image rebuild? | Survives `docker compose down`? | Deleted by `down -v`? |
| --- | --- | --- | --- | --- |
| Database rows | Docker volume `storeapp_pgdata` | Yes | Yes | Yes |
| Uploaded images/documents | Docker volume `storeapp_media` (mounted at `/app/media`) | Yes | Yes | Yes (`down -v`) |
| Static site assets | Rebuilt into the image / `staticfiles/` | Rebuilt | Yes | No |
| `.env` secrets | Host file `.env` | Yes | Yes | No |

Uploads use a named volume so the container (uid 1000) can always write them,
even when the host folder permissions are wrong. To use a host bind mount
instead, change the `web` volume to `- ./media:/app/media` and make sure the
folder is writable by uid 1000. Existing data from an old `./media` folder is
not visible to the named volume; copy it once before switching:

```bash
docker volume inspect storeapp_media   # shows the volume's Mountpoint on the host
cp -a media/. "$(docker volume inspect storeapp_media --format '{{ .Mountpoint }}')"/
```

`docker-compose.yml` pins both volume names explicitly so they do not change if
the project folder is renamed:

```yaml
volumes:
  pgdata:
    name: storeapp_pgdata
```

Inspect it with:

```bash
docker volume ls | grep storeapp_pgdata
docker volume inspect storeapp_pgdata
```

> **Upgrading from an older checkout:** Compose used to name the volume after the
> project folder (for example `<folder>_pgdata`). The pinned name is
> `storeapp_pgdata`. If `docker volume ls` shows a different old volume, do not
> start the new configuration blindly. Either dump the old database and restore
> it into the new volume (see the backup/restore sections), or change the pinned
> `name:` to the old volume name until you have migrated. Starting with a new
> empty volume looks like data loss even though the old volume still exists.

## Do migrations delete my data?

No. `python manage.py migrate` applies schema changes from the migration files.
It adds/renames columns and tables; it does not truncate tables or remove rows.
Django only deletes data when a migration explicitly says so, and the migrations
in this project are additive.

The Docker entrypoint runs migrations on every start:

```sh
python manage.py migrate --noinput
python manage.py create_initial_admin
```

That is intentional and safe. It means a redeploy with new migration files
upgrades the existing database instead of recreating it.

> Rebuilding an image (`docker compose up --build`) does **not** replace the
> database. The database is a separate container writing to the named volume.

## Safe update workflow

On the machine that runs the site:

```bash
git pull
docker compose up --build -d
docker compose logs -f web
```

What happens:

1. The new image is built.
2. The existing `db` container keeps running with the same `storeapp_pgdata`
   volume.
3. The `web` entrypoint waits for PostgreSQL, applies pending migrations, makes
   sure the administrator exists, and starts Gunicorn.
4. Existing rows and uploads remain.

Check the health endpoint after the restart:

```bash
curl -s http://localhost:8000/healthz/
# {"status": "ok", "database": "ok"}
```

## Commands that are safe vs destructive

| Command | Effect on data |
| --- | --- |
| `docker compose up --build` | Safe. Rebuilds the app image; keeps volume and media. |
| `docker compose down` | Safe. Stops and removes containers/networks; keeps the named volumes. |
| `docker compose restart web` | Safe. Restarts the app only. |
| `docker compose exec web python manage.py migrate` | Safe. Applies schema changes. |
| `docker compose down -v` | **Destructive.** Removes `storeapp_pgdata` (all rows) and `storeapp_media` (uploads). |
| `docker compose down --volumes` | **Destructive.** Same as `-v`. |
| `docker volume rm storeapp_pgdata` | **Destructive.** Deletes the database volume. |
| `docker volume rm storeapp_media` | **Destructive.** Deletes uploaded images and documents. |
| `python manage.py flush` | **Destructive.** Deletes all rows from the database (schema stays). |
| `docker compose down` followed by `docker compose up` | Safe. Reuses the volumes. |

If you want to start over deliberately, back up first, then use `down -v`.

## Back up the PostgreSQL database

Run from the repository root while the `db` service is running. The container
already has `POSTGRES_USER` and `POSTGRES_DB` in its environment.

```bash
mkdir -p backups
docker compose exec -T db sh -c \
  'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' \
  > "backups/storeapp-$(date +%F-%H%M).dump"
```

That produces a compressed custom-format dump. A plain SQL dump also works:

```bash
docker compose exec -T db sh -c \
  'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB"' \
  > "backups/storeapp-$(date +%F-%H%M).sql"
```

Keep backups outside the repository and copy them to another machine or cloud
storage. A backup on the same disk does not protect against disk failure.

## Restore the PostgreSQL database

### Restore into the existing database

Stop the web container so no one writes during the restore:

```bash
docker compose stop web
cat backups/storeapp-2026-12-08-1200.dump | \
  docker compose exec -T db sh -c \
  'pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists'
docker compose start web
```

`--clean --if-exists` drops the restored objects before recreating them. If the
dump was made with a different database name, see the next section.

### Restore into a clean database (recommended for a full rollback)

```bash
docker compose stop web
docker compose exec -T db sh -c \
  'dropdb -U "$POSTGRES_USER" --if-exists "$POSTGRES_DB" && createdb -U "$POSTGRES_USER" "$POSTGRES_DB"'
cat backups/storeapp-2026-12-08-1200.dump | \
  docker compose exec -T db sh -c \
  'pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --no-owner'
docker compose start web
```

The `web` entrypoint runs migrations again, which is harmless for a dump that is
the same version or older.

For a plain `.sql` dump, replace the `pg_restore` line with:

```bash
cat backups/storeapp-2026-12-08-1200.sql | \
  docker compose exec -T db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
```

## Back up and restore uploaded files

Uploads are stored in the named volume `storeapp_media`. You do not need to know
the volume's host path: stream a tar archive out of the running app container.

```bash
mkdir -p backups
docker compose exec -T web tar -czf - -C /app/media . \
  > "backups/media-$(date +%F-%H%M).tgz"
```

Restore over the existing uploads:

```bash
docker compose exec -T web tar -xzf - -C /app/media \
  < backups/media-2026-12-08-1200.tgz
```

For an exact rollback, remove the current files first and then extract:

```bash
docker compose exec -T web sh -c 'find /app/media -mindepth 1 -delete'
docker compose exec -T web tar -xzf - -C /app/media \
  < backups/media-2026-12-08-1200.tgz
```

The container runs as uid `1000`, so it owns the named volume and no host
`chown` is needed. For an older host bind mount (`./media`), the equivalent
commands are `tar -czf backups/media.tgz media` and `tar -xzf
backups/media.tgz`, and the folder must be writable by uid 1000
(`sudo chown -R 1000:1000 media`).

## Portable JSON backup (optional)

A Django `dumpdata` export is portable across PostgreSQL and SQLite. It is handy
for moving between environments, but binary uploads are not included.

```bash
docker compose exec -T web python manage.py dumpdata \
  --exclude auth.permission --exclude contenttypes --indent 2 \
  > backups/storeapp-$(date +%F).json
```

Restore into an empty database:

```bash
docker compose exec -T web python manage.py migrate
docker compose cp backups/storeapp-2026-12-08.json web:/tmp/storeapp.json
docker compose exec web python manage.py loaddata /tmp/storeapp.json
```

`loaddata` can fail if the target already contains the same primary keys. Use it
for a fresh database or a migration between installations, not as a routine
in-place restore.

## Local Python / SQLite setup

The default configuration is PostgreSQL. For a quick local run you can use
SQLite instead:

```bash
export DJANGO_SECRET_KEY=local-dev-secret
export DATABASE_URL=sqlite:///db.sqlite3
python manage.py migrate
python manage.py seed_demo_data
python manage.py runserver_lan
```

The path in `DATABASE_URL` is relative to the working directory. `db.sqlite3` and
other `*.sqlite3` files are ignored by git. Back it up by copying the file:

```bash
cp db.sqlite3 "backups/db-$(date +%F).sqlite3"
```

Do not point two running processes at the same SQLite file on a network share.

## Demo data and persistence

The sample-data command is designed not to damage real data:

```bash
docker compose exec web python manage.py seed_demo_data
```

- Re-running it skips records that already exist.
- `--reset` removes only the records the command owns, then recreates them.
- `--clear` removes only those demo records and stops.
- Real catalogue rows, real students, real sales and real uploads are left
  alone. If a real record still references a demo record, the command keeps the
  referenced demo object and prints a warning instead of forcing a delete.

See [DEMO_DATA.md](DEMO_DATA.md) for the full list of sample records and flags.

## Changing the database password

Changing `POSTGRES_PASSWORD` after the volume has been initialised does **not**
change the password stored inside PostgreSQL; it only changes what the app tries
to use. This causes authentication errors, not data loss. Either keep the old
password or update the role:

```bash
docker compose exec db sh -c \
  'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "ALTER USER \"$POSTGRES_USER\" WITH PASSWORD '\''new-password'\'';"'
```

Then update `.env` and restart `web`.

## Quick checklist before an update

- [ ] `docker compose exec -T db ... pg_dump ... > backups/...dump`
- [ ] `docker compose exec -T web tar -czf - -C /app/media . > backups/media-...tgz`
- [ ] Confirm the files are readable and stored off the machine.
- [ ] Run `docker compose up --build -d`.
- [ ] Check `curl http://localhost:8000/healthz/`.
- [ ] Open a few records to confirm the data is still there.

Never run `down -v` when you mean `down`.
