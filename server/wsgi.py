"""Production entry point, e.g. `gunicorn wsgi:app` (configure via OPSDESK_* variables)."""

from opsdesk_api import create_app

app = create_app()
