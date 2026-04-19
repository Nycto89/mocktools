def get_client_ip(request):
    x_forwarded_for = request.META.get("HTTP_X_FORWARDED_FOR")
    if x_forwarded_for:
        return x_forwarded_for.split(",")[0].strip()
    return request.META.get("REMOTE_ADDR")


def log_action(request, action_type, tool_name="", detail=""):
    from core.models import ActivityLog

    user = request.user if request.user.is_authenticated else None
    ActivityLog.objects.create(
        user=user,
        action_type=action_type,
        tool_name=tool_name,
        detail=detail,
        ip_address=get_client_ip(request),
    )
