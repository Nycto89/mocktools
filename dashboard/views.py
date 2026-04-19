from datetime import timedelta

from django.contrib.auth.decorators import login_required
from django.db.models import Count
from django.shortcuts import render
from django.utils import timezone

from core.models import ActivityLog
from tools import registry


@login_required
def index(request):
    now = timezone.now()
    seven_days_ago = now - timedelta(days=7)

    tools_7d = ActivityLog.objects.filter(
        user=request.user,
        action_type="tool_use",
        timestamp__gte=seven_days_ago,
    ).count()

    my_tool_mix = (
        ActivityLog.objects.filter(user=request.user, action_type="tool_use")
        .exclude(tool_name="")
        .values("tool_name")
        .annotate(count=Count("id"))
        .order_by("-count")[:5]
    )

    recent_activity = (
        ActivityLog.objects.filter(user=request.user, action_type="tool_use")
        .exclude(tool_name="")
        .select_related("user")[:6]
    )

    all_tools = registry.all_tools()
    max_mix = my_tool_mix[0]["count"] if my_tool_mix else 1

    return render(request, "dashboard/index.html", {
        "tool_groups": registry.grouped(),
        "all_tools": all_tools,
        "tools_7d": tools_7d,
        "my_tool_mix": my_tool_mix,
        "recent_activity": recent_activity,
        "max_mix": max_mix,
    })
