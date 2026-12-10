from django.db.models import Count, Q
from django.utils import timezone

from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.permissions import (
    BasePermission,
    IsAuthenticated,
    SAFE_METHODS,
)
from rest_framework.response import Response
from rest_framework.parsers import JSONParser, FormParser
from rest_framework.views import APIView

from .models import Article, ArticleCategory, ArticleTag
from .parsers import ArticleMultipartParser
from .serializers import (
    ArticleCategorySerializer,
    ArticleDetailSerializer,
    ArticleListSerializer,
    ArticleTagSerializer,
)

def live_article_filter():
    return Q(articles__is_published=True) & (
        Q(articles__published_at__isnull=True) | Q(articles__published_at__lte=timezone.now())
    )


def _multi_values(params, key):
    """Read repeated and comma-separated query values (e.g. ?category=a&category=b)."""
    values = []
    for raw in params.getlist(key):
        values.extend(part.strip() for part in raw.split(",") if part.strip())
    return values


class IsStaffOrReadOnly(BasePermission):
    """Anyone can read; only staff members can create or change content."""

    def has_permission(self, request, view):
        if request.method in SAFE_METHODS:
            return True
        user = request.user
        return bool(
            user
            and user.is_authenticated
            and (user.is_staff or user.is_superuser)
        )


def is_staff_user(user) -> bool:
    return bool(
        user
        and user.is_authenticated
        and (user.is_staff or user.is_superuser)
    )


class ArticleCategoryViewSet(viewsets.ModelViewSet):
    serializer_class = ArticleCategorySerializer
    permission_classes = [IsStaffOrReadOnly]
    lookup_field = "slug"
    search_fields = ["name", "name_ar", "description", "description_ar"]
    ordering = ["name"]

    def get_queryset(self):
        return (
            ArticleCategory.objects.annotate(
                published_article_count=Count(
                    "articles", filter=live_article_filter(), distinct=True
                )
            ).order_by("name")
        )


class ArticleTagViewSet(viewsets.ModelViewSet):
    serializer_class = ArticleTagSerializer
    permission_classes = [IsStaffOrReadOnly]
    lookup_field = "slug"
    search_fields = ["name", "name_ar"]
    ordering = ["name"]

    def get_queryset(self):
        return (
            ArticleTag.objects.annotate(
                published_article_count=Count(
                    "articles", filter=live_article_filter(), distinct=True
                )
            ).order_by("name")
        )


class ArticleViewSet(viewsets.ModelViewSet):
    parser_classes = [JSONParser, ArticleMultipartParser, FormParser]
    lookup_field = "slug"
    permission_classes = [IsStaffOrReadOnly]
    ordering_fields = ["published_at", "created_at", "updated_at", "title"]
    ordering = ["-is_featured", "-published_at", "-created_at"]

    def get_serializer_class(self):
        if self.action == "list":
            return ArticleListSerializer
        return ArticleDetailSerializer

    def get_queryset(self):
        queryset = (
            Article.objects.select_related("author")
            .prefetch_related("categories", "tags", "related_articles")
        )
        params = self.request.query_params
        staff = is_staff_user(self.request.user)

        if staff:
            status_filter = (params.get("status") or "all").lower()
            if status_filter in {"draft", "drafts", "unpublished"}:
                queryset = queryset.filter(is_published=False)
            elif status_filter == "published":
                queryset = queryset.filter(is_published=True)
            elif status_filter == "live":
                queryset = queryset.live()
            elif status_filter == "scheduled":
                queryset = queryset.filter(is_published=True, published_at__gt=timezone.now())
        else:
            queryset = queryset.live()

        search = (params.get("q") or params.get("search") or "").strip()
        if search:
            queryset = queryset.filter(
                Q(title__icontains=search)
                | Q(title_ar__icontains=search)
                | Q(summary__icontains=search)
                | Q(summary_ar__icontains=search)
                | Q(content__icontains=search)
                | Q(content_ar__icontains=search)
                | Q(categories__name__icontains=search)
                | Q(categories__name_ar__icontains=search)
                | Q(tags__name__icontains=search)
                | Q(tags__name_ar__icontains=search)
            )

        category_values = _multi_values(params, "category")
        if category_values:
            category_q = Q()
            for category in category_values:
                if category.isdigit():
                    category_q |= Q(categories__id=int(category)) | Q(categories__slug=category)
                else:
                    category_q |= Q(categories__slug=category)
            queryset = queryset.filter(category_q)

        tag_values = _multi_values(params, "tag")
        if tag_values:
            tag_q = Q()
            for tag in tag_values:
                if tag.isdigit():
                    tag_q |= Q(tags__id=int(tag)) | Q(tags__slug=tag)
                else:
                    tag_q |= Q(tags__slug=tag)
            queryset = queryset.filter(tag_q)

        language = (params.get("language") or "").strip().lower()
        if language in {"en", "ar"}:
            queryset = queryset.filter(language__in=[language, Article.Language.BOTH])
        elif language == "both":
            queryset = queryset.filter(language=Article.Language.BOTH)

        featured = params.get("featured")
        if featured is not None and featured != "":
            queryset = queryset.filter(
                is_featured=featured.strip().lower() in {"1", "true", "yes", "on"}
            )

        ordering = (params.get("ordering") or "").strip()
        if ordering in self.ordering_fields or ordering.lstrip("-") in self.ordering_fields:
            queryset = queryset.order_by(ordering)
        else:
            queryset = queryset.order_by("-is_featured", "-published_at", "-created_at")

        return queryset.distinct()

    def perform_create(self, serializer):
        serializer.save(author=self.request.user)

    @action(detail=False, methods=["get"], url_path="featured")
    def featured(self, request):
        queryset = self.get_queryset().live()
        article = queryset.filter(is_featured=True).first() or queryset.first()
        if article is None:
            return Response(None)
        return Response(
            ArticleListSerializer(article, context=self.get_serializer_context()).data
        )

    @action(detail=False, methods=["get"], url_path="meta")
    def meta(self, request):
        """Small summary used by the staff dashboard."""
        staff = is_staff_user(request.user)
        base = Article.objects.all() if staff else Article.objects.live()
        return Response(
            {
                "total": base.count(),
                "published": base.live().count(),
                "drafts": base.filter(is_published=False).count(),
                "scheduled": base.filter(is_published=True, published_at__gt=timezone.now()).count() if staff else 0,
                "featured": base.live().filter(is_featured=True).count(),
            }
        )


class ArticleMeView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        return Response(
            {
                "id": user.id,
                "username": user.username,
                "display_name": user.get_full_name() or user.username,
                "is_staff": bool(user.is_staff),
                "is_superuser": bool(user.is_superuser),
            }
        )
