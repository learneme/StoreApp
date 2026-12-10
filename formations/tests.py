from datetime import timedelta
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.utils import timezone
from rest_framework.test import APITestCase

from .models import Attendance, Category, ClassSession, Enrollment, Formation, Season, StudentProfile, Teacher


class TeachingHoursTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        User = get_user_model()
        cls.staff = User.objects.create_user("manager", is_staff=True)
        cls.student_user = User.objects.create_user("student")
        cls.teacher = Teacher.objects.create(name="Responsible teacher", email="private@example.com")
        cls.substitute = Teacher.objects.create(name="Substitute")
        cls.formation = Formation.objects.create(
            title="Robotics", slug="robotics", duration_hours=20, price="100",
            teacher=cls.teacher, is_published=True,
        )
        cls.today = timezone.localdate()
        cls.season = Season.objects.create(
            formation=cls.formation, name="Robotics session", starts_on=cls.today - timedelta(days=30),
            ends_on=cls.today + timedelta(days=30), capacity=20, created_by=cls.staff, status="STARTED",
        )
        cls.session = ClassSession.objects.create(season=cls.season, session_number=1, date=cls.today)

    def setUp(self):
        self.client.force_authenticate(self.staff)

    def update_session(self, **data):
        return self.client.patch(f"/formations/api/sessions/{self.session.pk}/", data, format="json")

    def test_teacher_directory_and_hours_are_staff_only(self):
        for user in (None, self.student_user):
            self.client.force_authenticate(user)
            for path in ("teachers/", "teachers/hours/", "sessions/"):
                with self.subTest(user=user, path=path):
                    self.assertEqual(self.client.get("/formations/api/" + path).status_code, 403)
                    self.assertEqual(self.client.post("/formations/api/" + path, {}, format="json").status_code, 403)
            self.assertEqual(self.update_session(hours="1").status_code, 403)
            self.assertEqual(self.client.patch(
                f"/formations/api/teachers/{self.teacher.pk}/", {"name": "Changed"}, format="json",
            ).status_code, 403)
            public = self.client.get("/formations/api/catalog/robotics/").data
            self.assertEqual(public["teacher_name"], self.teacher.name)
            self.assertNotIn("private@example.com", str(public))

    def test_actual_teacher_is_independent_and_hours_not_multiplied_by_attendance(self):
        result = self.update_session(teacher=self.substitute.pk, hours="2.50", is_completed=True, updated_by=self.student_user.pk)
        self.assertEqual(result.status_code, 200, result.data)
        self.session.refresh_from_db()
        self.assertEqual(self.session.updated_by, self.staff)
        self.formation.refresh_from_db()
        self.assertEqual(self.formation.teacher, self.teacher)
        for n in range(3):
            student = StudentProfile.objects.create(
                user=get_user_model().objects.create_user(f"learner{n}"), phone_number=f"055000{n}",
            )
            enrollment = Enrollment.objects.create(student=student, season=self.season, price_at_enrollment=100)
            Attendance.objects.create(session=self.session, enrollment=enrollment, status="PRESENT", marked_by=self.staff)
        report = self.client.get("/formations/api/teachers/hours/", {"teacher": self.substitute.pk}).data
        self.assertEqual(Decimal(report["total_hours"]), Decimal("2.50"))
        self.assertEqual(report["completed_classes"], 1)
        self.assertEqual(report["totals"][0]["class_count"], 1)
        original = self.client.get("/formations/api/teachers/hours/", {"teacher": self.teacher.pk}).data
        self.assertEqual(Decimal(original["total_hours"]), 0)
        self.assertEqual(self.update_session(is_completed=False).status_code, 200)
        self.assertEqual(self.client.get("/formations/api/teachers/hours/").data["completed_classes"], 0)

    def test_completion_requires_teacher_hours_and_past_or_current_date(self):
        invalid = [
            {"is_completed": True}, {"teacher": self.teacher.pk, "is_completed": True},
            {"hours": "2", "is_completed": True},
            *({"hours": value} for value in ("0", "-1", "24.01", "1.001")),
            {"teacher": 999999, "hours": "2", "is_completed": True},
            {"teacher": self.teacher.pk, "hours": "2", "is_completed": True,
             "date": str(self.today + timedelta(days=1))},
        ]
        for data in invalid:
            with self.subTest(data=data):
                self.assertEqual(self.update_session(**data).status_code, 400)
        self.assertEqual(self.update_session(teacher=self.teacher.pk, hours="24", is_completed=True).status_code, 200)
        self.assertEqual(self.update_session(teacher=None).status_code, 400)
        self.assertEqual(self.update_session(hours=None).status_code, 400)
        self.assertEqual(self.update_session(is_completed=False, teacher=None, hours=None).status_code, 200)

    def test_report_totals_cover_all_pages_and_date_bounds_are_inclusive(self):
        ClassSession.objects.bulk_create([
            ClassSession(season=self.season, session_number=n + 2, date=self.today - timedelta(days=n),
                         teacher=self.teacher, hours="1.25", is_completed=True)
            for n in range(12)
        ])
        ClassSession.objects.create(season=self.season, session_number=20, date=self.today, teacher=self.teacher, hours="9")
        params = {"teacher": self.teacher.pk, "from": str(self.today - timedelta(days=11)), "to": str(self.today)}
        first = self.client.get("/formations/api/teachers/hours/", params).data
        second = self.client.get("/formations/api/teachers/hours/", {**params, "page": 2}).data
        self.assertEqual(first["count"], 13)
        self.assertEqual(len(first["results"]), 10)
        self.assertEqual(len(second["results"]), 3)
        for page in (first, second):
            self.assertEqual(Decimal(page["total_hours"]), Decimal("15"))
            self.assertEqual(page["completed_classes"], 12)
        day = self.client.get("/formations/api/teachers/hours/", {**params, "from": str(self.today)}).data
        self.assertEqual(Decimal(day["total_hours"]), Decimal("1.25"))
        for query in ({"from": "2026-02-30"}, {"to": "bad"}, {"teacher": "invalid"}, {"teacher": "9" * 40},
                      {"from": "2026-02-02", "to": "2026-01-01"}):
            with self.subTest(query=query):
                self.assertEqual(self.client.get("/formations/api/teachers/hours/", query).status_code, 400)

    def test_teacher_crud_archive_preserves_records_and_protects_references(self):
        created = self.client.post("/formations/api/teachers/", {"name": "New teacher"}, format="json")
        self.assertEqual(created.status_code, 201)
        self.assertEqual(self.client.delete(f"/formations/api/teachers/{created.data['id']}/").status_code, 204)
        url = f"/formations/api/teachers/{self.teacher.pk}/"
        self.assertEqual(self.client.delete(url).status_code, 400)
        self.assertEqual(self.client.patch(url, {"is_active": False}, format="json").status_code, 200)
        self.formation.refresh_from_db()
        self.assertEqual(self.formation.teacher_id, self.teacher.pk)

    def test_taxonomy_management_and_public_filter(self):
        response = self.client.post("/formations/api/categories/", {"name": "Robotique"}, format="json")
        self.assertEqual(response.status_code, 201, response.data)
        slug = response.data["slug"]
        category = Category.objects.get(pk=response.data["id"])
        self.formation.categories.add(category)
        for name in ("Web ++", "Web --", "روبوتات"):
            self.assertEqual(self.client.post("/formations/api/tags/", {"name": name}, format="json").status_code, 201)
        self.assertEqual(self.client.patch(f"/formations/api/categories/{slug}/", {"name": "Robotics"}, format="json").status_code, 200)
        self.client.force_authenticate(None)
        response = self.client.get("/formations/api/catalog/", {"category": slug})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["count"], 1)
        self.assertEqual(self.client.get("/formations/api/catalog/", {"category": "unknown"}).data["count"], 0)
        self.assertEqual(self.client.delete(f"/formations/api/categories/{slug}/").status_code, 403)
        self.client.force_authenticate(self.staff)
        self.assertEqual(self.client.delete(f"/formations/api/categories/{slug}/").status_code, 204)
        self.assertTrue(Formation.objects.filter(pk=self.formation.pk).exists())


class FormationDeepLinkTests(APITestCase):
    def test_formation_and_program_pages_render_the_spa(self):
        formation = self.client.get("/formations/formation/robotics/")
        self.assertEqual(formation.status_code, 200)
        self.assertContains(formation, "formations")

        program = self.client.get("/formations/program/robotics-path/")
        self.assertEqual(program.status_code, 200)
        self.assertContains(program, "formations")
