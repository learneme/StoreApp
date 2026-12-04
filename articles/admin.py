from django.contrib import admin, messages
from django.utils import timezone
from django.core.exceptions import ValidationError
from django.utils.html import format_html

from .models import Article, ArticleCategory, ArticleTag


class ArticleStaffAdmin(admin.ModelAdmin):
    """Use the same manager access as the articles API and writing studio."""

    def has_module_permission(self, request):
        return request.user.is_active and (request.user.is_staff or request.user.is_superuser)

    def has_view_permission(self, request, obj=None):
        return self.has_module_permission(request)

    def has_add_permission(self, request):
        return self.has_module_permission(request)

    def has_change_permission(self, request, obj=None):
        return self.has_module_permission(request)

    def has_delete_permission(self, request, obj=None):
        return self.has_module_permission(request)


@admin.register(ArticleCategory)
class ArticleCategoryAdmin(ArticleStaffAdmin):
    list_display = ("name", "name_ar", "slug", "article_count")
    search_fields = ("name", "name_ar", "description", "description_ar")
    prepopulated_fields = {"slug": ("name",)}
    ordering = ("name",)

    @admin.display(description="Published articles")
    def article_count(self, obj):
        return obj.articles.live().count()


@admin.register(ArticleTag)
class ArticleTagAdmin(ArticleStaffAdmin):
    list_display = ("name", "name_ar", "slug", "article_count")
    search_fields = ("name", "name_ar")
    prepopulated_fields = {"slug": ("name",)}
    ordering = ("name",)

    @admin.display(description="Published articles")
    def article_count(self, obj):
        return obj.articles.live().count()


@admin.register(Article)
class ArticleAdmin(ArticleStaffAdmin):
    list_display = (
        "title",
        "title_ar",
        "language",
        "is_published",
        "is_featured",
        "author",
        "published_at",
        "reading_time_display",
        "updated_at",
    )
    list_filter = ("is_published", "is_featured", "language", "categories", "tags")
    list_editable = ("is_published", "is_featured")
    search_fields = (
        "title",
        "title_ar",
        "summary",
        "summary_ar",
        "content",
        "content_ar",
        "slug",
    )
    prepopulated_fields = {"slug": ("title",)}
    filter_horizontal = ("categories", "tags", "related_articles")
    date_hierarchy = "published_at"
    readonly_fields = ("created_at", "updated_at", "reading_time_display", "writing_studio")
    fieldsets = (
        (
            "Article",
            {
                "fields": (
                    "title",
                    "title_ar",
                    "slug",
                    "summary",
                    "summary_ar",
                    "image",
                    "image_alt",
                    "image_alt_ar",
                    "language",
                    "writing_studio",
                )
            },
        ),
        ("Content", {"fields": ("content", "content_ar")}),
        (
            "Organisation",
            {"fields": ("categories", "tags", "related_articles")},
        ),
        (
            "Publishing",
            {
                "fields": (
                    "author",
                    "is_published",
                    "is_featured",
                    "published_at",
                    "reading_time_display",
                    "created_at",
                    "updated_at",
                )
            },
        ),
    )
    actions = ("publish_articles", "unpublish_articles", "feature_articles", "unfeature_articles")

    @admin.display(description="Reading time")
    def reading_time_display(self, obj):
        return f"{obj.reading_time} min"

    @admin.display(description="Rich text editor")
    def writing_studio(self, obj):
        url = f"{obj.get_absolute_url()}?edit=1" if obj and obj.pk else "/articles/?view=new"
        return format_html('<a href="{}">Open the writing studio (rich text & bilingual preview)</a>', url)

    def save_model(self, request, obj, form, change):
        if not obj.author_id:
            obj.author = request.user
        if obj.is_published and obj.published_at is None:
            obj.published_at = timezone.now()
        super().save_model(request, obj, form, change)

    @admin.action(description="Publish selected articles")
    def publish_articles(self, request, queryset):
        updated = 0
        for article in queryset:
            article.is_published = True
            try:
                article.full_clean()
            except ValidationError as exc:
                self.message_user(request, f"{article}: {'; '.join(exc.messages)}", messages.ERROR)
                continue
            article.save()
            updated += 1
        self.message_user(request, f"{updated} article(s) published.", messages.SUCCESS)

    @admin.action(description="Move selected articles to draft")
    def unpublish_articles(self, request, queryset):
        updated = queryset.update(is_published=False)
        self.message_user(request, f"{updated} article(s) moved to draft.", messages.SUCCESS)

    @admin.action(description="Feature selected articles")
    def feature_articles(self, request, queryset):
        updated = queryset.update(is_featured=True)
        self.message_user(request, f"{updated} article(s) featured.", messages.SUCCESS)

    @admin.action(description="Remove featured flag")
    def unfeature_articles(self, request, queryset):
        updated = queryset.update(is_featured=False)
        self.message_user(request, f"{updated} article(s) no longer featured.", messages.SUCCESS)
