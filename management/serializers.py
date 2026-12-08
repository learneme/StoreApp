from django.contrib.auth import get_user_model

from rest_framework import serializers

from .models import Task, Reminder
from django.contrib.auth.models import Group


User = get_user_model()


# -------------------------
# TASK SERIALIZER
# -------------------------

class TaskSerializer(serializers.ModelSerializer):

    assigned_to_name = serializers.SerializerMethodField()

    assigned_group_name = serializers.CharField(
        source="assigned_group.name",
        read_only=True
    )

    created_by_name = serializers.CharField(
        source="created_by.username",
        read_only=True
    )

    completed_by_name = serializers.SerializerMethodField()

    class Meta:
        model = Task

        fields = [
            "id",
            "name",
            "description",
            "start_date",
            "end_date",
            "assigned_to",
            "assigned_to_name",
            "assigned_group",
            "assigned_group_name",
            "is_completed",
            "completed_at",
            "completed_by_name",
            "created_by_name",
            "created_at",
        ]

        read_only_fields = [
            "id",
            "is_completed",
            "completed_at",
            "created_at",
        ]

    def get_assigned_to_name(self, obj):

        if obj.assigned_to:
            return obj.assigned_to.get_full_name() or obj.assigned_to.username

        return None

    def get_completed_by_name(self, obj):

        if obj.completed_by:
            return (
                obj.completed_by.get_full_name()
                or obj.completed_by.username
            )

        return None

    def validate(self, attrs):

        assigned_to = attrs.get(
            "assigned_to",
            self.instance.assigned_to if self.instance else None
        )

        assigned_group = attrs.get(
            "assigned_group",
            self.instance.assigned_group if self.instance else None
        )

        # Exactly one assignment target is required.
        if bool(assigned_to) == bool(assigned_group):
            raise serializers.ValidationError(
                "Assign the task to either one user or one group, not both."
            )

        start_date = attrs.get(
            "start_date",
            self.instance.start_date if self.instance else None
        )

        end_date = attrs.get(
            "end_date",
            self.instance.end_date if self.instance else None
        )

        if start_date and end_date and end_date < start_date:
            raise serializers.ValidationError({
                "end_date": "The end date cannot be earlier than the start date."
            })

        return attrs


# -------------------------
# REMINDER SERIALIZER
# -------------------------

class ReminderSerializer(serializers.ModelSerializer):

    user_name = serializers.CharField(
        source="user.username",
        read_only=True
    )

    user = serializers.PrimaryKeyRelatedField(
        queryset=User.objects.filter(is_staff=True),
        required=False
    )

    class Meta:
        model = Reminder

        fields = [
            "id",
            "name",
            "description",
            "user",
            "user_name",
            "created_at",
            "due_date",
            "is_completed",
            "completed_at",
        ]

        read_only_fields = [
            "id",
            "created_at",
            "completed_at",
            "user_name",
        ]

    def get_fields(self):

        fields = super().get_fields()

        request = self.context.get("request")

        # Staff cannot assign reminders to other users.
        if request and not request.user.is_superuser:
            fields["user"].read_only = True

        return fields


# -------------------------
# GROUP SERIALIZER
# -------------------------

class GroupSerializer(serializers.ModelSerializer):
    member_ids = serializers.PrimaryKeyRelatedField(
        source="user_set", many=True, required=False,
        queryset=User.objects.filter(is_staff=True),
    )

    class Meta:
        model = Group
        fields = [
            "id",
            "name",
            "member_ids",
        ]


# -------------------------
# WORKER SERIALIZER
# -------------------------

class WorkerSerializer(serializers.ModelSerializer):

    display_name = serializers.SerializerMethodField()

    class Meta:
        model = User

        fields = [
            "id",
            "username",
            "display_name",
        ]

    def get_display_name(self, obj):

        return obj.get_full_name() or obj.username
