from core.utils import get_client_ip, log_action

SKIP_PREFIXES = ("/static/", "/admin/", "/favicon.ico")
TOOL_PATHS = ("/tools/",)


class ActivityLogMiddleware:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        response = self.get_response(request)

        if not request.user.is_authenticated:
            return response

        path = request.path
        if any(path.startswith(p) for p in SKIP_PREFIXES):
            return response

        # Tool use is logged by the tool views themselves; skip double-logging
        if request.method == "POST" and any(path.startswith(p) for p in TOOL_PATHS):
            return response

        if request.method == "GET":
            from core.models import ActivityLog

            user = request.user
            ActivityLog.objects.create(
                user=user,
                action_type="page_view",
                detail=path,
                ip_address=get_client_ip(request),
            )

        return response
