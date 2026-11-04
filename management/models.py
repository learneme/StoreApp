
from django.db import models
from django.conf import settings
from django.contrib.auth.models import Group


class Task(models.Model):

    name = models.CharField(max_length=255)

    description = models.TextField(blank=True)

    start_date = models.DateTimeField()

    end_date = models.DateTimeField()

    # A task can be assigned to one user OR one group.
    assigned_to = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="assigned_tasks"
    )

    assigned_group = models.ForeignKey(
        Group,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="management_tasks"
    )

    is_completed = models.BooleanField(default=False)

    created_at = models.DateTimeField(auto_now_add=True)

    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["is_completed", "end_date"]
        constraints = [
            models.CheckConstraint(
                condition=(
                    models.Q(assigned_to__isnull=False,
                             assigned_group__isnull=True)
                    |
                    models.Q(assigned_to__isnull=True,
                             assigned_group__isnull=False)
                ),
                name="task_has_one_assignee"
            ),
            models.CheckConstraint(
                condition=models.Q(end_date__gte=models.F("start_date")),
                name="task_end_after_start"
            )
        ]

    def __str__(self):
        return self.name


class Reminder(models.Model):

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="management_reminders"
    )

    name = models.CharField(max_length=255)

    description = models.TextField(blank=True)

    created_at = models.DateTimeField(auto_now_add=True)

    end_date = models.DateTimeField(
        null=True,
        blank=True
    )

    is_completed = models.BooleanField(default=False)

    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["is_completed", "end_date", "-created_at"]

    def __str__(self):
        return f"{self.name} - {self.user}"
