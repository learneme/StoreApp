from django.core.exceptions import ValidationError
from rest_framework.validators import UniqueValidator
from rest_framework import serializers

from .models import Article, ArticleCategory, ArticleTag
from .sanitize import sanitize_html


class ArticleCategorySerializer(serializers.ModelSerializer):
    article_count = serializers.SerializerMethodField()
    slug = serializers.SlugField(required=False, allow_blank=True, allow_unicode=True,
                                 max_length=140, validators=[UniqueValidator(ArticleCategory.objects.all())])

    class Meta:
        model = ArticleCategory
        fields = [
            "id",
            "name",
            "name_ar",
            "slug",
            "description",
            "description_ar",
            "article_count",
        ]

    def get_article_count(self, obj) -> int:
        annotated = getattr(obj, "published_article_count", None)
        if annotated is not None:
            return annotated
        return obj.articles.live().count()


class ArticleTagSerializer(serializers.ModelSerializer):
    article_count = serializers.SerializerMethodField()
    slug = serializers.SlugField(required=False, allow_blank=True, allow_unicode=True,
                                 max_length=100, validators=[UniqueValidator(ArticleTag.objects.all())])

    class Meta:
        model = ArticleTag
        fields = ["id", "name", "name_ar", "slug", "article_count"]

    def get_article_count(self, obj) -> int:
        annotated = getattr(obj, "published_article_count", None)
        if annotated is not None:
            return annotated
        return obj.articles.live().count()


class ArticleCategoryMiniSerializer(serializers.ModelSerializer):
    class Meta:
        model = ArticleCategory
        fields = ["id", "name", "name_ar", "slug"]


class ArticleTagMiniSerializer(serializers.ModelSerializer):
    class Meta:
        model = ArticleTag
        fields = ["id", "name", "name_ar", "slug"]


class ArticleListSerializer(serializers.ModelSerializer):
    categories = ArticleCategoryMiniSerializer(many=True, read_only=True)
    tags = ArticleTagMiniSerializer(many=True, read_only=True)
    author_name = serializers.SerializerMethodField()
    reading_time = serializers.IntegerField(read_only=True)
    language_label = serializers.CharField(read_only=True)

    class Meta:
        model = Article
        fields = [
            "id",
            "title",
            "title_ar",
            "slug",
            "summary",
            "summary_ar",
            "image",
            "image_alt",
            "image_alt_ar",
            "categories",
            "tags",
            "language",
            "language_label",
            "author_name",
            "reading_time",
            "is_published",
            "is_featured",
            "published_at",
            "created_at",
            "updated_at",
        ]

    def get_author_name(self, obj) -> str:
        if not obj.author:
            return ""
        return obj.author.get_full_name() or obj.author.username


class ArticleDetailSerializer(serializers.ModelSerializer):
    categories = ArticleCategoryMiniSerializer(many=True, read_only=True)
    tags = ArticleTagMiniSerializer(many=True, read_only=True)
    category_ids = serializers.PrimaryKeyRelatedField(
        source="categories",
        many=True,
        queryset=ArticleCategory.objects.all(),
        write_only=True,
        required=False,
    )
    tag_ids = serializers.PrimaryKeyRelatedField(
        source="tags",
        many=True,
        queryset=ArticleTag.objects.all(),
        write_only=True,
        required=False,
    )
    related_ids = serializers.PrimaryKeyRelatedField(
        many=True,
        queryset=Article.objects.all(),
        write_only=True,
        required=False,
    )
    related_articles = serializers.SerializerMethodField()
    author_name = serializers.SerializerMethodField()
    reading_time = serializers.IntegerField(read_only=True)
    language_label = serializers.CharField(read_only=True)
    slug = serializers.SlugField(required=False, allow_blank=True, allow_unicode=True,
                                 max_length=240, validators=[UniqueValidator(Article.objects.all())])

    class Meta:
        model = Article
        fields = [
            "id",
            "title",
            "title_ar",
            "slug",
            "summary",
            "summary_ar",
            "content",
            "content_ar",
            "image",
            "image_alt",
            "image_alt_ar",
            "categories",
            "category_ids",
            "tags",
            "tag_ids",
            "related_articles",
            "related_ids",
            "language",
            "language_label",
            "author_name",
            "reading_time",
            "is_published",
            "is_featured",
            "published_at",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "author_name",
            "reading_time",
            "language_label",
            "created_at",
            "updated_at",
            "related_articles",
        ]

    def get_author_name(self, obj) -> str:
        if not obj.author:
            return ""
        return obj.author.get_full_name() or obj.author.username

    def get_related_articles(self, obj):
        picked = list(
            obj.related_articles.live().exclude(pk=obj.pk)
            .select_related("author")
            .prefetch_related("categories", "tags")[:4]
        )
        seen = {article.pk for article in picked}
        if len(picked) < 4:
            for article in obj.related_candidates(limit=8):
                if article.pk in seen:
                    continue
                picked.append(article)
                seen.add(article.pk)
                if len(picked) >= 4:
                    break
        return ArticleListSerializer(picked, many=True, context=self.context).data

    def validate_content(self, value):
        return sanitize_html(value)

    def validate_content_ar(self, value):
        return sanitize_html(value)

    def validate_image(self, value):
        if value and value.size > 8 * 1024 * 1024:
            raise serializers.ValidationError("Choose a cover image smaller than 8 MB.")
        return value

    def validate(self, attrs):
        fields = ("title", "title_ar", "content", "content_ar", "language", "is_published", "slug")
        candidate = Article(**{
            field: attrs.get(field, getattr(self.instance, field, Article._meta.get_field(field).get_default()))
            for field in fields
        })
        try:
            candidate.clean()
        except ValidationError as exc:
            raise serializers.ValidationError(exc.message_dict)
        if self.instance and self.instance in attrs.get("related_ids", []):
            raise serializers.ValidationError({"related_ids": "An article cannot be related to itself."})
        return attrs

    def create(self, validated_data):
        related = validated_data.pop("related_ids", None)
        article = super().create(validated_data)
        if related is not None:
            article.related_articles.set(related)
        return article

    def update(self, instance, validated_data):
        related = validated_data.pop("related_ids", None)
        article = super().update(instance, validated_data)
        if related is not None:
            article.related_articles.set(related)
        return article
