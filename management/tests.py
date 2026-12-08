from datetime import timedelta
from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.utils import timezone
from rest_framework.test import APITestCase
from .models import Task


class GroupManagementTests(APITestCase):
    def setUp(self):
        User = get_user_model()
        self.admin = User.objects.create_user("admin", is_staff=True, is_superuser=True)
        self.worker = User.objects.create_user("worker", is_staff=True)
        self.outsider = User.objects.create_user("other", is_staff=True)
        self.customer = User.objects.create_user("customer")

    def test_only_superuser_can_manage_membership_and_tasks_become_visible(self):
        for user in (None, self.worker, self.customer):
            self.client.force_authenticate(user)
            self.assertEqual(self.client.post("/management/api/groups/", {"name": "Team"}, format="json").status_code, 403)
        self.client.force_authenticate(self.admin)
        result = self.client.post("/management/api/groups/", {
            "name": "Team", "member_ids": [self.worker.pk],
        }, format="json")
        self.assertEqual(result.status_code, 201, result.data)
        group = Group.objects.get(pk=result.data["id"])
        now = timezone.now()
        Task.objects.create(name="Prepare room", assigned_group=group, created_by=self.admin,
                            start_date=now, end_date=now + timedelta(days=1))
        self.client.force_authenticate(self.worker)
        self.assertEqual(self.client.get("/management/api/tasks/").data["count"], 1)
        self.assertEqual(self.client.patch(f"/management/api/groups/{group.pk}/", {"member_ids": []}, format="json").status_code, 403)
        self.client.force_authenticate(self.outsider)
        self.assertEqual(self.client.get("/management/api/groups/").data["count"], 0)
        self.assertEqual(self.client.get("/management/api/tasks/").data["count"], 0)
        self.client.force_authenticate(self.admin)
        self.assertEqual(self.client.patch(f"/management/api/groups/{group.pk}/", {
            "member_ids": [self.customer.pk],
        }, format="json").status_code, 400)
        self.assertEqual(self.client.delete(f"/management/api/groups/{group.pk}/").status_code, 400)
        self.assertEqual(self.client.patch(f"/management/api/groups/{group.pk}/", {
            "name": "Workshop", "member_ids": [self.outsider.pk],
        }, format="json").status_code, 200)
        self.client.force_authenticate(self.worker)
        self.assertEqual(self.client.get("/management/api/tasks/").data["count"], 0)
