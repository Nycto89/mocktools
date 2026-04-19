from django.contrib import admin
from .models import ActivityLog


@admin.register(ActivityLog)
class ActivityLogAdmin(admin.ModelAdmin):
    list_display = ("timestamp", "user", "action_type", "tool_name", "ip_address")
    list_filter = ("action_type",)
    search_fields = ("user__username", "tool_name", "detail")
