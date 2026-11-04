
from rest_framework import serializers
from django.utils import timezone

from .models import Task, Reminder


class TaskSerializer(serializers.ModelSerializer):

    assigned_user_name = serializers.CharField(
        source="assigned_user.username",
        read_only=True
    )

    assigned_group_name = serializers.CharField(
        source="assigned_group.name",
        read_only=True
    )

    completed_by_name = serializers.CharField(
        source="completed_by.username",
        read_only=True
    )

    class Meta:
        model = Task
        fields = [
            "id",
            "name",
            "description",
            "start_date",
            "end_date",
            "assigned_user",
            "assigned_user_name",
            "assigned_group",
            "assigned_group_name",
            "is_done",
            "completed_by",
            "completed_by_name",
            "completed_at",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "is_done",
            "completed_by",
            "completed_at",
            "created_at",
            "updated_at",
        ]

    def validate(self, attrs):
        instance = self.instance

        assigned_user = attrs.get(
            "assigned_user",
            instance.assigned_user if instance else None
        )

        assigned_group = attrs.get(
            "assigned_group",
            instance.assigned_group if instance else None
        )

        if bool(assigned_user) == bool(assigned_group):
            raise serializers.ValidationError(
                "Assign the task to exactly one user or one group."
            )

        start_date = attrs