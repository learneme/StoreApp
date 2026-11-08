"""
URL configuration for StoreApp project.
"""
from django.contrib import admin
from django.urls import path, include
from django.conf import settings
from django.conf.urls.static import static
from django.contrib.auth.decorators import login_required
from django.shortcuts import render, redirect
from rest_framework_simplejwt.views import (
    TokenObtainPairView,
    TokenRefreshView,
)


def hub_view(request):
    """Main admin dashboard – links to all management workspaces."""
    if not request.user.is_authenticated:
        return redirect(f"/admin/django/login/?next=/admin/")
    if not (request.user.is_staff or request.user.is_superuser):
        return redirect("/formations/")

    context = {
        "user": request.user,
        "is_superuser": request.user.is_superuser,
        "pending_applications": 0,
        "active_seasons": 0,
        "open_tasks": 0,
        "low_stock": 0,
    }
    try:
        from formations.models import Enrollment, Season
        context["pending_applications"] = Enrollment.objects.filter(
            status__in=["APPLIED", "CONTACTED", "SELECTED", "PAYMENT_PENDING"]
        ).count()
        context["active_seasons"] = Season.objects.filter(status__in=["OPEN", "STARTED"]).count()
    except Exception:
        pass
    try:
        from management.models import Task
        context["open_tasks"] = Task.objects.filter(is_completed=False).count()
    except Exception:
        pass
    try:
        from stock.models import Product
        context["low_stock"] = Product.objects.filter(quantity__lte=5).count()
    except Exception:
        pass
    return render(request, "admin_hub/hub.html", context)


urlpatterns = [
    # Custom admin hub (staff & superusers)
    path("admin/", hub_view, name="admin-hub"),
    # Django admin relocated to /admin/django/
    path("admin/django/", admin.site.urls),
    path("store/", include("store.urls")),
    path("stock/", include("stock.urls")),
    path("formations/", include("formations.urls")),
    path("courses/", include("courses.urls")),
    path("articles/", include("articles.urls")),
    path("management/", include("management.urls")),
    path("api/token/", TokenObtainPairView.as_view(), name="token-obtain"),
    path("api/token/refresh/", TokenRefreshView.as_view(), name="token-refresh"),
    path("", include("index.urls")),
]

urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
