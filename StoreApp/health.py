"""Small operational endpoints used by Docker and hosting health checks."""

import logging

from django.conf import settings
from django.db import connection
from django.http import JsonResponse
from django.views.decorators.cache import never_cache

logger = logging.getLogger(__name__)


@never_cache
def healthz(request):
    """Return 200 only when the application can reach its database."""
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT 1")
            cursor.fetchone()
    except Exception:  # pragma: no cover - operational guard
        logger.exception("Health check failed: database is unavailable")
        payload = {"status": "unhealthy", "database": "unavailable"}
        if settings.DEBUG:
            import traceback

            payload["detail"] = traceback.format_exc()
        return JsonResponse(payload, status=503)
    return JsonResponse({"status": "ok", "database": "ok"})
