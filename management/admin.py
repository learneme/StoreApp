from django.contrib import admin
from django.db.models import Q

from .models import Task, Reminder


@admin.register(Task)
class TaskAdmin(admin.ModelAdmin):

    list_display = (
        "name",
        "start_date",
        "end_date",
        "assigned_to",
        "assigned_group",
        "is_completed",
        "completed_by",
    )

    search_fields = (
        "name",
        "description",
        "assigned_to__username",
        "assigned_group__name",
    )

    list_filter = (
        "is_completed",
        "assigned_group",
        "start_date",
        "end_date",
    )

    autocomplete_fields = (
        "assigned_to",
        "assigned_group",
    )

    readonly_fields = (
        "created_by",
        "created_at",
        "completed_at",
        "completed_by",
        "is_completed",
    )

    date_hierarchy = "start_date"

    list_per_page = 30

    ordering = ("is_completed", "start_date")

    def get_queryset(self, request):

        queryset = super().get_queryset(request)

        # Superusers can see every task.
        if request.user.is_superuser:
            return queryset

        # Staff can only see their own tasks and group tasks.
        return queryset.filter(
            Q(assigned_to=request.user) |
            Q(assigned_group__in=request.user.groups.all())
        ).distinct()

    def has_module_permission(self, request):
        return request.user.is_staff or request.user.is_superuser

    def has_view_permission(self, request, obj=None):
        return request.user.is_staff or request.user.is_superuser

    def has_add_permission(self, request):
        return request.user.is_superuser

    def has_change_permission(self, request, obj=None):
        return request.user.is_superuser

    def has_delete_permission(self, request, obj=None):
        return request.user.is_superuser

    def save_model(self, request, obj, form, change):

        if not change:
            obj.created_by = request.user

        super().save_model(request, obj, form, change)


@admin.register(Reminder)
class ReminderAdmin(admin.ModelAdmin):

    list_display = (
        "name",
        "user",
        "created_at",
        "due_date",
        "is_completed",
    )

    search_fields = (
        "name",
        "description",
        "user__username",
    )

    list_filter = (
        "is_completed",
        "created_at",
        "due_date",
    )

    autocomplete_fields = ("user",)

    readonly_fields = (
        "created_at",
        "completed_at",
    )

    date_hierarchy = "created_at"

    list_per_page = 30

    ordering = ("is_completed", "-created_at")

    def get_queryset(self, request):

        queryset = super().get_queryset(request)

        # Superusers can manage all reminders.
        if request.user.is_superuser:
            return queryset

        # Staff can only access their own reminders.
        return queryset.filter(user=request.user)

    def get_readonly_fields(self, request, obj=None):

        fields = list(super().get_readonly_fields(request, obj))

        if not request.user.is_superuser:
            fields.append("user")

        return fields

    def has_module_permission(self, request):
        return request.user.is_staff or request.user.is_superuser

    def has_add_permission(self, request):
        return request.user.is_staff or request.user.is_superuser

    def has_view_permission(self, request, obj=None):

        if not request.user.is_staff:
            return False

        if obj is None or request.user.is_superuser:
            return True

        return obj.user_id == request.user.pk

    def has_change_permission(self, request, obj=None):

        if not request.user.is_staff:
            return False

        if obj is None or request.user.is_superuser:
            return True

        return obj.user_id == request.user.pk

    def has_delete_permission(self, request, obj=None):

        if not request.user.is_staff:
            return False

        if obj is None or request.user.is_superuser:
            return True

        return obj.user_id == request.user.pk

    def save_model(self, request, obj, form, change):

        if not request.user.is_superuser:
            obj.user = request.user

        super().save_model(request, obj, form, change)