from datetime import timedelta

from django.contrib.auth import get_user_model
from django.contrib.auth.decorators import login_required, user_passes_test
from django.db.models import Count
from django.shortcuts import render, get_object_or_404, redirect
from django.utils import timezone
from django.contrib import messages

from core.models import ActivityLog

User = get_user_model()
staff_required = user_passes_test(lambda u: u.is_staff, login_url="/accounts/login/")


def staff_login_required(view_func):
    return login_required(staff_required(view_func))


@staff_login_required
def index(request):
    now = timezone.now()
    thirty_days_ago = now - timedelta(days=30)
    seven_days_ago = now - timedelta(days=7)

    # Most-used tools
    tool_usage = (
        ActivityLog.objects.filter(action_type="tool_use")
        .values("tool_name")
        .annotate(count=Count("id"))
        .order_by("-count")[:10]
    )

    # Active users last 30 days
    active_users = (
        ActivityLog.objects.filter(timestamp__gte=thirty_days_ago, user__isnull=False)
        .values("user__username")
        .annotate(count=Count("id"))
        .order_by("-count")[:10]
    )

    # Failed logins last 7 days (daily buckets — simple count)
    failed_logins_total = ActivityLog.objects.filter(
        action_type="login_failed", timestamp__gte=seven_days_ago
    ).count()

    # Recent logs (last 50)
    recent_logs = ActivityLog.objects.select_related("user")[:50]

    context = {
        "tool_usage": list(tool_usage),
        "active_users": list(active_users),
        "failed_logins_total": failed_logins_total,
        "recent_logs": recent_logs,
        "total_logs": ActivityLog.objects.count(),
        "total_users": User.objects.count(),
    }
    return render(request, "soc_admin/index.html", context)


@staff_login_required
def users_view(request):
    users = User.objects.all().order_by("-date_joined")
    return render(request, "soc_admin/users.html", {"users": users})


@staff_login_required
def toggle_user_view(request, user_id):
    if request.method != "POST":
        return redirect("soc_admin:users")
    target = get_object_or_404(User, pk=user_id)
    if target == request.user:
        messages.error(request, "You cannot deactivate your own account.")
        return redirect("soc_admin:users")
    target.is_active = not target.is_active
    target.save()
    action = "activated" if target.is_active else "deactivated"
    messages.success(request, f"User {target.username} has been {action}.")
    return redirect("soc_admin:users")


@staff_login_required
def logs_view(request):
    qs = ActivityLog.objects.select_related("user").order_by("-timestamp")

    action_type = request.GET.get("action_type", "")
    username = request.GET.get("username", "").strip()

    if action_type:
        qs = qs.filter(action_type=action_type)
    if username:
        qs = qs.filter(user__username__icontains=username)

    qs = qs[:500]

    context = {
        "logs": qs,
        "action_types": ActivityLog.ACTION_TYPES,
        "filter_action_type": action_type,
        "filter_username": username,
    }
    return render(request, "soc_admin/logs.html", context)
