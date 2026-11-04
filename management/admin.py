
from django.contrib import admin
from .models import Task, Reminder


@admin.register(Task)
class TaskAdmin(admin.ModelAdmin):

    list_display = (
        "name",
        "assigned_to",
        "assigned_group",
        "start_date",
        "end_date",
        "is_completed",
        "created_at",
    )

    list_filter = (
        "is_completed",
        "assigned_group",
        "start_date",
        "end_date",
    )

    search_fields = (
        "name",
        "description",
        "assigned_to__username",
        "assigned_group__name",
    )

    readonly_fields = (
        "created_at",
        "updated_at",
    )

    list_editable = (
        "is_completed",
    )

    date_hierarchy = "start_date"

    ordering = ("is_completed", "end_date")


@admin.register(Reminder)
class ReminderAdmin(admin.ModelAdmin):

    list_display = (
        "name",
        "user",
        "created_at",
        "end_date",
        "is_completed",
    )

    list_filter = (
        "is_completed",
        "created_at",
        "end_date",
    )

    search_fields = (
        "name",
        "description",
        "user__username",
    )

    readonly_fields = (
        "created_at",
        "updated_at",
    )

    list_editable = (
        "is_completed",
    )

    date_hierarchy = "created_at"

    ordering = ("is_completed", "end_date")
