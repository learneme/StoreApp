from django.contrib.auth import get_user_model
from django.urls import reverse
from django.utils import timezone
from datetime import timedelta
from io import BytesIO
import json
import tempfile

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from PIL import Image

from rest_framework import status
from rest_framework.test import APITestCase

from .models import Article, ArticleCategory, ArticleTag
from .sanitize import sanitize_html

User = get_user_model()


class ArticleAPITests(APITestCase):
    def setUp(self):
        self.staff = User.objects.create_user(
            username="editor",
            password="test-pass-12345",
            is_staff=True,
        )
        self.reader = User.objects.create_user(
            username="reader",
            password="test-pass-12345",
        )
        self.category = ArticleCategory.objects.create(name="Electronics", name_ar="إلكترونيات")
        self.other_category = ArticleCategory.objects.create(name="Workshop")
        self.tag = ArticleTag.objects.create(name="Arduino", name_ar="أردوينو")
        self.published = Article.objects.create(
            title="Build your first circuit",
            summary="A friendly introduction.",
            content="<p>Start with a battery and an LED.</p>",
            language=Article.Language.ENGLISH,
            is_published=True,
            published_at=timezone.now(),
            author=self.staff,
        )
        self.published.categories.add(self.category)
        self.published.tags.add(self.tag)

        self.arabic = Article.objects.create(
            title_ar="ابدأ مع الإلكترونيات",
            summary_ar="دليل بسيط للمبتدئين.",
            content_ar="<p>ابدأ بالبطارية والمصباح.</p>",
            language=Article.Language.ARABIC,
            is_published=True,
            published_at=timezone.now(),
        )
        self.arabic.categories.add(self.category)

        self.both = Article.objects.create(
            title="Sensors explained",
            title_ar="شرح الحساسات",
            summary="How sensors turn the world into numbers.",
            summary_ar="كيف تحول الحساسات العالم إلى أرقام.",
            content="<p>Sensors are everywhere.</p>",
            content_ar="<p>الحساسات في كل مكان.</p>",
            language=Article.Language.BOTH,
            is_published=True,
            published_at=timezone.now(),
        )
        self.both.categories.add(self.other_category)

        self.draft = Article.objects.create(
            title="Unfinished notes",
            content="<p>Coming soon.</p>",
            is_published=False,
        )

    def article_list(self, **params):
        return self.client.get(reverse("articles:article-list"), params)

    def test_public_list_only_returns_published_articles(self):
        response = self.article_list()
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        slugs = {item["slug"] for item in response.data["results"]}
        self.assertIn(self.published.slug, slugs)
        self.assertIn(self.arabic.slug, slugs)
        self.assertNotIn(self.draft.slug, slugs)

    def test_public_cannot_retrieve_draft(self):
        response = self.client.get(
            reverse("articles:article-detail", kwargs={"slug": self.draft.slug})
        )
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    def test_staff_can_see_drafts(self):
        self.client.force_authenticate(self.staff)
        response = self.article_list(status="all")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        slugs = {item["slug"] for item in response.data["results"]}
        self.assertIn(self.draft.slug, slugs)

    def test_language_filter_includes_bilingual_articles(self):
        response = self.article_list(language="ar")
        slugs = {item["slug"] for item in response.data["results"]}
        self.assertIn(self.arabic.slug, slugs)
        self.assertIn(self.both.slug, slugs)
        self.assertNotIn(self.published.slug, slugs)

    def test_category_and_search_filters(self):
        response = self.article_list(category=self.category.slug)
        slugs = {item["slug"] for item in response.data["results"]}
        self.assertIn(self.published.slug, slugs)
        self.assertIn(self.arabic.slug, slugs)
        self.assertNotIn(self.both.slug, slugs)

        response = self.article_list(q="circuit")
        slugs = {item["slug"] for item in response.data["results"]}
        self.assertEqual(slugs, {self.published.slug})

    def test_multi_value_category_and_tag_filters(self):
        # Comma-separated categories match articles in any of the selected categories.
        response = self.article_list(
            category=f"{self.category.pk},{self.other_category.pk}"
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        slugs = {item["slug"] for item in response.data["results"]}
        self.assertEqual(slugs, {self.published.slug, self.arabic.slug, self.both.slug})

        # Repeated query parameters behave the same as a comma-separated list.
        response = self.client.get(
            reverse("articles:article-list"),
            {"category": [str(self.category.pk), str(self.other_category.pk)]},
        )
        slugs = {item["slug"] for item in response.data["results"]}
        self.assertEqual(slugs, {self.published.slug, self.arabic.slug, self.both.slug})

        # Tags can be combined with categories: both filters must match.
        response = self.article_list(category=self.category.pk, tag=self.tag.pk)
        slugs = {item["slug"] for item in response.data["results"]}
        self.assertEqual(slugs, {self.published.slug})

        # Multiple tags use an ANY match within the tag filter.
        second_tag = ArticleTag.objects.create(name="Soldering")
        self.both.tags.add(second_tag)
        response = self.article_list(tag=f"{self.tag.pk},{second_tag.pk}")
        slugs = {item["slug"] for item in response.data["results"]}
        self.assertEqual(slugs, {self.published.slug, self.both.slug})

    def test_featured_endpoint(self):
        self.published.is_featured = True
        self.published.save()
        response = self.client.get(reverse("articles:article-featured"))
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["slug"], self.published.slug)

    def test_related_articles_are_computed(self):
        response = self.client.get(
            reverse("articles:article-detail", kwargs={"slug": self.published.slug})
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        related_slugs = {item["slug"] for item in response.data["related_articles"]}
        self.assertIn(self.arabic.slug, related_slugs)

    def test_anonymous_cannot_create(self):
        response = self.client.post(
            reverse("articles:article-list"),
            {"title": "Hello", "content": "<p>Hi</p>", "language": "en"},
        )
        self.assertIn(
            response.status_code,
            {status.HTTP_401_UNAUTHORIZED, status.HTTP_403_FORBIDDEN},
        )

    def test_staff_create_sanitises_content_and_sets_author(self):
        self.client.force_authenticate(self.staff)
        payload = {
            "title": "A new article",
            "summary": "Short summary",
            "content": '<p onclick="alert(1)">Safe</p><script>alert("bad")</script>',
            "language": "en",
            "is_published": True,
            "category_ids": [self.category.id],
            "tag_ids": [self.tag.id],
        }
        response = self.client.post(reverse("articles:article-list"), payload, format="json")
        self.assertEqual(response.status_code, status.HTTP_201_CREATED, response.data)
        article = Article.objects.get(slug=response.data["slug"])
        self.assertEqual(article.author, self.staff)
        self.assertNotIn("<script", article.content)
        self.assertNotIn("onclick", article.content)
        self.assertIn("Safe", article.content)
        self.assertTrue(article.is_published)
        self.assertIsNotNone(article.published_at)
        self.assertEqual(list(article.categories.all()), [self.category])
        self.assertEqual(list(article.tags.all()), [self.tag])

    def test_staff_can_update_and_delete(self):
        self.client.force_authenticate(self.staff)
        url = reverse("articles:article-detail", kwargs={"slug": self.draft.slug})
        response = self.client.patch(url, {"is_published": True}, format="json")
        self.assertEqual(response.status_code, status.HTTP_200_OK, response.data)
        self.draft.refresh_from_db()
        self.assertTrue(self.draft.is_published)
        self.assertIsNotNone(self.draft.published_at)

        response = self.client.delete(url)
        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)

    def test_regular_user_cannot_create(self):
        self.client.force_authenticate(self.reader)
        response = self.client.post(
            reverse("articles:article-list"),
            {"title": "Hello", "content": "<p>Hi</p>", "language": "en"},
        )
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_me_endpoint_reports_staff(self):
        self.client.force_authenticate(self.staff)
        response = self.client.get(reverse("articles:article-me"))
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertTrue(response.data["is_staff"])

    def test_scheduled_content_is_hidden_everywhere_public(self):
        future = Article.objects.create(
            title="Not yet", content="<p>Scheduled content.</p>", is_published=True,
            is_featured=True, published_at=timezone.now() + timedelta(days=1),
        )
        future.categories.add(self.category)
        future.tags.add(self.tag)
        self.published.related_articles.add(future, self.draft, self.published)
        response = self.article_list()
        self.assertNotIn(future.slug, {row["slug"] for row in response.data["results"]})
        response = self.client.get(reverse("articles:article-detail", kwargs={"slug": future.slug}))
        self.assertEqual(response.status_code, 404)
        response = self.client.get(reverse("articles:article-featured"))
        self.assertNotEqual(response.data["slug"], future.slug)
        response = self.client.get(reverse("articles:article-detail", kwargs={"slug": self.published.slug}))
        related = {row["slug"] for row in response.data["related_articles"]}
        self.assertTrue(related.isdisjoint({future.slug, self.draft.slug, self.published.slug}))
        response = self.client.get(reverse("articles:article-meta"))
        self.assertEqual(response.data["total"], 3)
        self.assertEqual(response.data["scheduled"], 0)
        response = self.client.get(reverse("articles:article-category-detail", kwargs={"slug": self.category.slug}))
        self.assertEqual(response.data["article_count"], 2)
        response = self.client.get(reverse("articles:article-tag-detail", kwargs={"slug": self.tag.slug}))
        self.assertEqual(response.data["article_count"], 1)

    def test_staff_can_filter_scheduled_but_featured_is_always_live(self):
        self.client.force_authenticate(self.staff)
        self.draft.is_published = True
        self.draft.is_featured = True
        self.draft.published_at = timezone.now() + timedelta(days=3)
        self.draft.save()
        response = self.article_list(status="scheduled")
        self.assertEqual([item["id"] for item in response.data["results"]], [self.draft.pk])
        response = self.client.get(reverse("articles:article-featured"))
        self.assertNotEqual(response.data["id"], self.draft.pk)
        response = self.article_list(status="live")
        self.assertNotIn(self.draft.pk, {item["id"] for item in response.data["results"]})

    def test_bilingual_publish_requires_both_versions_but_draft_does_not(self):
        self.client.force_authenticate(self.staff)
        response = self.client.post(reverse("articles:article-list"), {
            "title": "Work in progress", "language": "both",
        }, format="json")
        self.assertEqual(response.status_code, 201, response.data)
        url = reverse("articles:article-detail", kwargs={"slug": response.data["slug"]})
        response = self.client.patch(url, {
            "content": "<p>English version</p>", "is_published": True,
        }, format="json")
        self.assertEqual(response.status_code, 400)
        self.assertIn("title_ar", response.data)
        self.assertIn("content_ar", response.data)
        response = self.client.patch(url, {
            "content": "<p>English version</p>", "title_ar": "العنوان",
            "content_ar": "<p>النص بالعربية</p>", "is_published": True,
        }, format="json")
        self.assertEqual(response.status_code, 200, response.data)

    def test_empty_markup_cannot_be_published(self):
        self.client.force_authenticate(self.staff)
        for content in ("<p><br></p>", "<p>&nbsp;</p>", "<script>bad()</script>"):
            response = self.client.post(reverse("articles:article-list"), {
                "title": "Empty story", "content": content, "is_published": True,
            }, format="json")
            self.assertEqual(response.status_code, 400, response.data)

    def test_arabic_only_article_has_unicode_deep_link(self):
        self.client.force_authenticate(self.staff)
        response = self.client.post(reverse("articles:article-list"), {
            "title_ar": "دليل الدوائر", "content_ar": "<p>دليل عملي.</p>",
            "language": "ar", "is_published": True,
        }, format="json")
        self.assertEqual(response.status_code, 201, response.data)
        article = Article.objects.get(pk=response.data["id"])
        self.assertIn("دليل", article.slug)
        article.full_clean()
        response = self.client.get(article.get_absolute_url())
        self.assertEqual(response.status_code, 200)

    def test_updates_preserve_publication_date(self):
        self.client.force_authenticate(self.staff)
        original = self.published.published_at
        url = reverse("articles:article-detail", kwargs={"slug": self.published.slug})
        response = self.client.patch(url, {"is_published": True, "summary": "Updated"}, format="json")
        self.assertEqual(response.status_code, 200)
        self.published.refresh_from_db()
        self.assertEqual(self.published.published_at, original)

    def test_duplicate_and_reserved_slugs_return_validation_errors(self):
        self.client.force_authenticate(self.staff)
        for slug in (self.published.slug, "api"):
            response = self.client.post(reverse("articles:article-list"), {
                "title": "Another article", "slug": slug,
            }, format="json")
            self.assertEqual(response.status_code, 400, response.data)
            self.assertIn("slug", response.data)

    def test_duplicate_taxonomy_returns_validation_error(self):
        self.client.force_authenticate(self.staff)
        response = self.client.post(reverse("articles:article-category-list"),
                                    {"name": self.category.name}, format="json")
        self.assertEqual(response.status_code, 400, response.data)

    def test_cover_and_json_metadata_upload_then_clear(self):
        self.client.force_authenticate(self.staff)
        buffer = BytesIO()
        Image.new("RGB", (8, 8), "blue").save(buffer, format="PNG")
        image = SimpleUploadedFile("cover.png", buffer.getvalue(), content_type="image/png")
        with tempfile.TemporaryDirectory() as media_root, override_settings(MEDIA_ROOT=media_root):
            response = self.client.post(reverse("articles:article-list"), {
                "data": json.dumps({
                    "title": "With a cover", "content": "<h2>A guide</h2><p>Text</p>",
                    "category_ids": [self.category.pk], "tag_ids": [self.tag.pk],
                    "image_alt": "A blue square", "is_published": True,
                }), "image": image,
            }, format="multipart")
            self.assertEqual(response.status_code, 201, response.data)
            self.assertTrue(response.data["image"].endswith(".png"))
            self.assertEqual(len(response.data["tags"]), 1)
            url = reverse("articles:article-detail", kwargs={"slug": response.data["slug"]})
            response = self.client.patch(url, {"data": json.dumps({
                "category_ids": [], "tag_ids": [], "image": None,
            })}, format="multipart")
            self.assertEqual(response.status_code, 200, response.data)
            self.assertEqual(response.data["categories"], [])
            self.assertEqual(response.data["tags"], [])
            self.assertIsNone(response.data["image"])

    def test_bad_multipart_metadata_returns_400(self):
        self.client.force_authenticate(self.staff)
        for data in ("{broken", "[]"):
            response = self.client.post(reverse("articles:article-list"), {"data": data}, format="multipart")
            self.assertEqual(response.status_code, 400)

    def test_readers_cannot_change_articles_or_taxonomies(self):
        self.client.force_authenticate(self.reader)
        for name, slug in (("article", self.published.slug), ("article-category", self.category.slug), ("article-tag", self.tag.slug)):
            url = reverse(f"articles:{name}-detail", kwargs={"slug": slug})
            self.assertEqual(self.client.patch(url, {}, format="json").status_code, 403)
            self.assertEqual(self.client.delete(url).status_code, 403)
        for name in ("article-category", "article-tag"):
            self.assertEqual(self.client.post(reverse(f"articles:{name}-list"),
                                             {"name": "Forbidden"}, format="json").status_code, 403)

    def test_staff_session_requires_csrf_for_writes(self):
        from rest_framework.test import APIClient
        client = APIClient(enforce_csrf_checks=True)
        client.force_login(self.staff)
        url = reverse("articles:article-list")
        self.assertEqual(client.post(url, {"title": "Draft"}, format="json").status_code, 403)
        response = client.get(reverse("articles:index"))
        self.assertEqual(response.status_code, 200)
        token = client.cookies["csrftoken"].value
        response = client.post(url, {"title": "Draft"}, format="json", HTTP_X_CSRFTOKEN=token)
        self.assertEqual(response.status_code, 201, response.data)

    def test_staff_has_django_admin_article_access(self):
        self.client.force_login(self.staff)
        response = self.client.get(reverse("admin:articles_article_changelist"))
        self.assertEqual(response.status_code, 200)


class SanitizerTests(APITestCase):
    def test_sanitize_keeps_safe_markup_and_drops_dangerous_markup(self):
        dirty = (
            '<h2>Title</h2><p style="color:red">Hello <strong>world</strong></p>'
            '<a href="javascript:alert(1)">bad</a>'
            '<a href="https://example.com" target="_blank">good</a>'
            '<img src="x" onerror="alert(1)">'
        )
        clean = sanitize_html(dirty)
        self.assertIn("<h2>Title</h2>", clean)
        self.assertIn("<strong>world</strong>", clean)
        self.assertNotIn("javascript:", clean)
        self.assertNotIn("onerror", clean)
        self.assertNotIn("style=", clean)
        self.assertIn('rel="noopener noreferrer"', clean)

    def test_invalid_urls_and_void_elements_do_not_swallow_the_article(self):
        clean = sanitize_html('<input><p>Keep this</p><a href="https://[broken">Link</a>')
        self.assertIn("<p>Keep this</p>", clean)
        self.assertNotIn("href=", clean)
