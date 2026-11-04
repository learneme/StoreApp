from django.urls import path, include
from rest_framework.routers import DefaultRouter

from .api import (
    TaskViewSet,
    ReminderViewSet,
    GroupViewSet,
    WorkerViewSet,
    CurrentUserView,
)

from .views import index

router = DefaultRouter()

router.register("tasks", TaskViewSet, basename="task")
router.register("reminders", ReminderViewSet, basename="reminder")
router.register("groups", GroupViewSet, basename="group")
router.register("workers", WorkerViewSet, basename="worker")


urlpatterns = [
    path("api/", include(router.urls)),
    path('', index, name='index'),
    path("api/me/", CurrentUserView.as_view(), name="current-user"),
]