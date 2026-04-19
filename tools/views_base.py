import functools
import json

from django.contrib.auth.decorators import login_required
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_protect
from django.views.decorators.http import require_POST

from core.utils import log_action


def _parse_json(request):
    try:
        return json.loads(request.body), None
    except (json.JSONDecodeError, ValueError) as e:
        return None, JsonResponse({"error": f"Invalid JSON: {e}"}, status=400)


def _validate_schema(payload, form_schema):
    if form_schema is None:
        return payload, None
    missing = [
        f.name for f in form_schema.fields
        if f.required and not payload.get(f.name)
    ]
    if missing:
        return None, JsonResponse(
            {"error": f"Missing required field(s): {', '.join(missing)}"}, status=400
        )
    return payload, None


def _summarize(payload):
    if not payload:
        return ""
    return str(list(payload.keys()))[:80]


def make_tool_view(slug, fn, form_schema):
    @functools.wraps(fn)
    def _inner(request):
        payload, err = _parse_json(request)
        if err:
            return err
        payload, err = _validate_schema(payload, form_schema)
        if err:
            return err
        result = fn(request, payload)
        log_action(request, "tool_use", tool_name=slug, detail=_summarize(payload))
        if isinstance(result, JsonResponse):
            return result
        return JsonResponse(result)

    view = csrf_protect(_inner)
    view = require_POST(view)
    view = login_required(view)
    return view
