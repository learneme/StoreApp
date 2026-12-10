from django.urls import include, path
from rest_framework.routers import DefaultRouter
from . import views

app_name = 'formations'
from .api import (
    AttendanceViewSet,
    CategoryViewSet,
    ClassSessionViewSet,
    EnrollmentViewSet,
    FormationViewSet,
    PaymentViewSet,
    ProgramViewSet,
    SeasonViewSet,
    StudentMeView,
    StudentRegistrationView,
    StudentViewSet,
    TagViewSet,
    TeacherViewSet,
    WishlistViewSet,
)

router = DefaultRouter()
router.register("teachers", TeacherViewSet, basename="teacher")
router.register("categories", CategoryViewSet, basename="formation-category")
router.register("tags", TagViewSet, basename="formation-tag")
router.register("catalog", FormationViewSet, basename="formation")
router.register("programs", ProgramViewSet, basename="program")
router.register("seasons", SeasonViewSet, basename="season")
router.register("students", StudentViewSet, basename="student")
router.register("wishlist", WishlistViewSet, basename="wishlist")
router.register("enrollments", EnrollmentViewSet, basename="enrollment")
router.register("payments", PaymentViewSet, basename="payment")
router.register("sessions", ClassSessionViewSet, basename="class-session")
router.register("attendance", AttendanceViewSet, basename="attendance")

urlpatterns = [
    path("api/students/register/", StudentRegistrationView.as_view(), name="student-register"),
    path("api/students/me/", StudentMeView.as_view(), name="student-me"),
    path("api/", include(router.urls)),
    # Friendly deep links for sharing a formation or program; rendered by the SPA.
    path("formation/<slug:slug>/", views.index, name="formation-detail"),
    path("program/<slug:slug>/", views.index, name="program-detail"),
    path('', views.index, name='index'),
]
