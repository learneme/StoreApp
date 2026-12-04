from django.urls import include, path, re_path
from rest_framework.routers import DefaultRouter

from . import views
from .api import (
    ArticleCategoryViewSet,
    ArticleMeView,
    ArticleTagViewSet,
    ArticleViewSet,
)

app_name = "articles"

router = DefaultRouter()
router.register("articles", ArticleViewSet, basename="article")
router.register("categories", ArticleCategoryViewSet, basename="article-category")
router.register("tags", ArticleTagViewSet, basename="article-tag")

urlpatterns = [
    path("api/me/", ArticleMeView.as_view(), name="article-me"),
    path("api/", include(router.urls)),
    path("", views.index, name="index"),
    # Friendly deep links: /articles/my-article-slug/ is rendered by the SPA.
    re_path(r"^(?P<slug>[-\w]+)/$", views.index, name="detail"),
]
