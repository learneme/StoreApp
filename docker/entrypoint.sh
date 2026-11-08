#!/bin/sh
set -eu

# Configuration comes from the environment, provided at run time with
# `docker run --env-file .env` (or by the hosting platform). It is never baked
# into the image; see .dockerignore.

# Fail early with a clear message instead of starting without a secret key.
if [ -z "${DJANGO_SECRET_KEY:-}" ]; then
    echo "ERROR: DJANGO_SECRET_KEY is not set." >&2
    echo "Pass it with --env-file .env or -e DJANGO_SECRET_KEY=..." >&2
    exit 1
fi

# The administrator is created from these variables on first start.
# Keep the password out of the image; pass it at run time.
if [ -z "${DJANGO_SUPERUSER_PASSWORD:-}" ]; then
    echo "ERROR: DJANGO_SUPERUSER_PASSWORD is not set; cannot create the administrator." >&2
    echo "Add it to .env and run with --env-file .env." >&2
    exit 1
fi

# Create required directories
mkdir -p /app/data /app/media

# Database migrations
python manage.py migrate --noinput

# Create initial administrator (no-op if the account already exists)
echo "Ensuring administrator '${DJANGO_SUPERUSER_USERNAME:-admin}' exists..."
python manage.py create_initial_admin

# Start application
exec gunicorn --workers 1 --threads 4 \
    --bind "0.0.0.0:${PORT:-8000}" \
    StoreApp.wsgi:application
