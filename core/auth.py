import functools
import hmac

from django.conf import settings
from django.http import JsonResponse

from core.utils import log_action


def _extract_bearer(request):
    header = request.META.get("HTTP_AUTHORIZATION", "")
    if header.startswith("Bearer "):
        return header[7:]
    return None


def _is_valid_token(token):
    expected = getattr(settings, "MOCKTOOLS_API_TOKEN", "")
    if not expected or not token:
        return False
    return hmac.compare_digest(token, expected)


def token_required(view_func):
    @functools.wraps(view_func)
    def _inner(request, *args, **kwargs):
        token = _extract_bearer(request)
        if not _is_valid_token(token):
            return JsonResponse({"error": "Unauthorized"}, status=401)
        log_action(request, "api_call", tool_name=f"api:{view_func.__name__}")
        return view_func(request, *args, **kwargs)
    return _inner


def token_or_login(view_func):
    @functools.wraps(view_func)
    def _inner(request, *args, **kwargs):
        token = _extract_bearer(request)
        if token:
            if not _is_valid_token(token):
                return JsonResponse({"error": "Unauthorized"}, status=401)
        elif not request.user.is_authenticated:
            return JsonResponse({"error": "Unauthorized"}, status=401)
        log_action(request, "api_call", tool_name=f"api:{view_func.__name__}")
        return view_func(request, *args, **kwargs)
    return _inner
