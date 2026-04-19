from django.http import JsonResponse
from django.views.decorators.http import require_GET

from core.auth import token_required


@require_GET
def health_view(request):
    return JsonResponse({"status": "ok"})


@require_GET
@token_required
def whoami_view(request):
    token_prefix = request.META.get("HTTP_AUTHORIZATION", "")[:14]
    return JsonResponse({"authenticated": True, "method": "bearer", "token_prefix": token_prefix})
