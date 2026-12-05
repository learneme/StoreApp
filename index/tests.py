from django.contrib.auth import get_user_model
from rest_framework.test import APITestCase, APIClient
from rest_framework_simplejwt.tokens import RefreshToken


class SharedAccountTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        User = get_user_model()
        cls.reader = User.objects.create_user("reader", password="test-account-123")
        cls.staff = User.objects.create_user("staff", password="test-account-123", is_staff=True)
        cls.admin = User.objects.create_superuser("admin", password="test-account-123")

    def token(self, user):
        return str(RefreshToken.for_user(user).access_token)

    def test_guest_identity_does_not_expose_staff_controls(self):
        response = self.client.get("/api/account/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {
            "authenticated": False, "is_staff": False, "is_superuser": False, "name": "",
        })
        self.assertIn("csrftoken", response.cookies)

    def test_session_and_jwt_report_the_same_roles(self):
        for user in (self.reader, self.staff, self.admin):
            with self.subTest(user=user.username):
                self.client.force_login(user)
                session_identity = self.client.get("/api/account/").json()
                self.client.logout()
                jwt_identity = self.client.get(
                    "/api/account/", HTTP_AUTHORIZATION=f"Bearer {self.token(user)}",
                ).json()
                self.assertEqual(session_identity, jwt_identity)
                self.assertTrue(jwt_identity["authenticated"])
                self.assertEqual(jwt_identity["is_staff"], user.is_staff)
                self.assertEqual(jwt_identity["is_superuser"], user.is_superuser)

    def test_jwt_signin_opens_all_staff_pages_without_bearer_header(self):
        response = self.client.post(
            "/api/account/session/", HTTP_AUTHORIZATION=f"Bearer {self.token(self.staff)}",
        )
        self.assertEqual(response.status_code, 200)
        for path in ("/stock/", "/management/", "/admin/"):
            self.assertEqual(self.client.get(path).status_code, 200, path)
        self.assertTrue(self.client.get("/api/account/").json()["is_staff"])

    def test_reader_session_cannot_open_staff_pages_or_write_content(self):
        self.client.post("/api/account/session/", HTTP_AUTHORIZATION=f"Bearer {self.token(self.reader)}")
        for path in ("/stock/", "/management/", "/admin/"):
            self.assertEqual(self.client.get(path).status_code, 302, path)
        for path in ("/stock/api/products/", "/articles/api/articles/", "/formations/api/catalog/"):
            self.assertEqual(self.client.post(path, {}, format="json").status_code, 403, path)

    def test_session_connection_requires_valid_jwt(self):
        self.assertEqual(self.client.post("/api/account/session/").status_code, 401)
        self.assertEqual(self.client.post(
            "/api/account/session/", HTTP_AUTHORIZATION="Bearer invalid",
        ).status_code, 401)

    def test_signin_switches_existing_session_to_jwt_identity(self):
        self.client.force_login(self.staff)
        response = self.client.post(
            "/api/account/session/", HTTP_AUTHORIZATION=f"Bearer {self.token(self.reader)}",
        )
        self.assertEqual(response.status_code, 200)
        identity = self.client.get("/api/account/").json()
        self.assertEqual(identity["name"], "reader")
        self.assertFalse(identity["is_staff"])

    def test_logout_requires_csrf_and_clears_session(self):
        client = APIClient(enforce_csrf_checks=True)
        client.force_login(self.staff)
        client.get("/api/account/")
        self.assertEqual(client.post("/api/account/logout/").status_code, 403)
        csrf = client.cookies["csrftoken"].value
        self.assertEqual(client.post("/api/account/logout/", HTTP_X_CSRFTOKEN=csrf).status_code, 200)
        self.assertFalse(client.get("/api/account/").json()["authenticated"])
        self.assertEqual(client.get("/stock/").status_code, 302)

    def test_inactive_user_cannot_connect_session(self):
        token = self.token(self.reader)
        self.reader.is_active = False
        self.reader.save(update_fields=["is_active"])
        self.assertEqual(self.client.post(
            "/api/account/session/", HTTP_AUTHORIZATION=f"Bearer {token}",
        ).status_code, 401)
