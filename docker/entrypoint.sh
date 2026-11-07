#!/bin/sh
set -eu

mkdir -p /app/data /app/media

python manage.py migrate --noinput
python manage.py create_initial_admin

exec gunicorn --workers 1 --threads 4 --bind "0.0.0.0:${PORT:-8080}" StoreApp.wsgi:application
