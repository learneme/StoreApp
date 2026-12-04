import math
import re

from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import models
from django.utils import timezone
from django.utils.text import slugify
from django.utils.html import strip_tags
from django.urls import reverse

from .sanitize import sanitize_html


def unique_slug(model, value: str, instance=None) -> str:
    """Build a unique slug for *model*, ignoring the instance being edited."""
    max_length = model._meta.get_field("slug").max_length
    base = (slugify(value or "", allow_unicode=True) or "item")[:max_length - 12]
    slug = base
    if model.__name__ == "Article" and slug in {"api", "new", "manage", "edit"}:
        slug = f"{slug}-article"
    queryset = model.objects.all()
    if instance is not None and instance.pk:
        queryset = queryset.exclude(pk=instance.pk)
    counter = 2
    while queryset.filter(slug=slug).exists():
        slug = f"{base}-{counter}"
        counter += 1
    return slug


class ArticleCategory(models.Model):
    name = models.CharField(max_length=120, unique=True)
    name_ar = models.CharField(max_length=120, blank=True, verbose_name="Arabic name")
    slug = models.SlugField(max_length=140, unique=True, blank=True, allow_unicode=True)
    description = models.TextField(blank=True)
    description_ar = models.TextField(blank=True, verbose_name="Arabic description")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["name"]
        verbose_name = "article category"
        verbose_name_plural = "article categories"

    def __str__(self):
        return self.name or self.name_ar

    def save(self, *args, **kwargs):
        if not self.slug:
            self.slug = unique_slug(self.__class__, self.name or self.name_ar, self)
        super().save(*args, **kwargs)


class ArticleTag(models.Model):
    name = models.CharField(max_length=80, unique=True)
    name_ar = models.CharField(max_length=80, blank=True, verbose_name="Arabic name")
    slug = models.SlugField(max_length=100, unique=True, blank=True, allow_unicode=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return self.name or self.name_ar

    def save(self, *args, **kwargs):
        if not self.slug:
            self.slug = unique_slug(self.__class__, self.name or self.name_ar, self)
        super().save(*args, **kwargs)


class ArticleQuerySet(models.QuerySet):
    def live(self):
        return self.filter(is_published=True).filter(
            models.Q(published_at__isnull=True) | models.Q(published_at__lte=timezone.now())
        )


class Article(models.Model):
    objects = ArticleQuerySet.as_manager()
    class Language(models.TextChoices):
        ENGLISH = "en", "English"
        ARABIC = "ar", "Arabic"
        BOTH = "both", "English & Arabic"

    title = models.CharField(max_length=220, blank=True)
    title_ar = models.CharField(max_length=220, blank=True, verbose_name="Arabic title")
    slug = models.SlugField(max_length=240, unique=True, blank=True, allow_unicode=True)
    summary = models.TextField(max_length=600, blank=True)
    summary_ar = models.TextField(max_length=600, blank=True, verbose_name="Arabic summary")
    content = models.TextField(blank=True, help_text="Rich text (HTML)")
    content_ar = models.TextField(blank=True, verbose_name="Arabic content", help_text="Rich text (HTML)")
    image = models.ImageField(upload_to="articles/%Y/%m/", blank=True, null=True)
    image_alt = models.CharField(max_length=240, blank=True)
    image_alt_ar = models.CharField(max_length=240, blank=True)
    categories = models.ManyToManyField(ArticleCategory, blank=True, related_name="articles")
    tags = models.ManyToManyField(ArticleTag, blank=True, related_name="articles")
    related_articles = models.ManyToManyField(
        "self",
        blank=True,
        symmetrical=False,
        related_name="related_to",
        help_text="Optional hand-picked related articles. Leave empty to let the API find them automatically.",
    )
    language = models.CharField(
        max_length=8,
        choices=Language.choices,
        default=Language.ENGLISH,
        help_text="Which language versions this article provides.",
    )
    author = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="articles",
    )
    is_published = models.BooleanField(default=False)
    is_featured = models.BooleanField(default=False)
    published_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-is_featured", "-published_at", "-created_at"]
        indexes = [
            models.Index(fields=["is_published", "-published_at"]),
            models.Index(fields=["language", "is_published"]),
        ]

    def __str__(self):
        return self.title or self.title_ar or self.slug

    def get_absolute_url(self):
        return reverse("articles:detail", kwargs={"slug": self.slug})

    def clean(self):
        if not (self.title or "").strip() and not (self.title_ar or "").strip():
            raise ValidationError({"title": "Add a title in at least one language."})
        if self.slug in {"api", "new", "manage", "edit"}:
            raise ValidationError({"slug": "This address is reserved. Choose another slug."})
        if self.is_published:
            errors = {}
            for language in (["en", "ar"] if self.language == "both" else [self.language]):
                suffix = "_ar" if language == "ar" else ""
                for field in ("title", "content"):
                    value = getattr(self, field + suffix)
                    if not strip_tags(sanitize_html(value)).replace("\xa0", " ").strip():
                        errors[field + suffix] = f"Add {language.upper()} {field} before publishing."
            if errors:
                raise ValidationError(errors)

    def save(self, *args, **kwargs):
        if not self.slug:
            self.slug = unique_slug(
                self.__class__,
                self.title or self.title_ar or "article",
                self,
            )
        self.content = sanitize_html(self.content)
        self.content_ar = sanitize_html(self.content_ar)
        if self.is_published and self.published_at is None:
            self.published_at = timezone.now()
        super().save(*args, **kwargs)

    @property
    def reading_time(self) -> int:
        source = self.content or self.content_ar or ""
        text = re.sub(r"<[^>]+>", " ", source)
        words = len(text.split())
        return max(1, math.ceil(words / 200))

    @property
    def language_label(self) -> str:
        return self.get_language_display()

    def related_candidates(self, limit: int = 4):
        """Published articles sharing a category or tag, newest first."""
        queryset = (
            Article.objects.live()
            .exclude(pk=self.pk)
            .select_related("author")
            .prefetch_related("categories", "tags")
        )
        category_ids = list(self.categories.values_list("id", flat=True))
        tag_ids = list(self.tags.values_list("id", flat=True))
        if category_ids or tag_ids:
            queryset = queryset.filter(
                models.Q(categories__id__in=category_ids) | models.Q(tags__id__in=tag_ids)
            )
        return queryset.distinct().order_by("-is_featured", "-published_at", "-created_at")[:limit]
