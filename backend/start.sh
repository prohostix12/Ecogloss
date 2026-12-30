#!/usr/bin/env bash
# Start command for the hosted API (Render). Prepares the database, then serves the site.
set -e
python manage.py migrate --noinput
python manage.py load_catalogue
# Makes the admin login from DJANGO_SUPERUSER_USERNAME / _EMAIL / _PASSWORD; skipped if it exists or they're unset.
python manage.py createsuperuser --noinput 2>/dev/null || true
exec gunicorn config.wsgi --bind "0.0.0.0:${PORT:-8000}" --workers 2 --timeout 60
