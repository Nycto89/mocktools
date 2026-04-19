import html as html_module
import re

from tools.registry import register_tool


@register_tool(
    slug="regex",
    category="regex",
    title="Regex Tester",
    description="Test regular expressions against sample text and see highlighted matches instantly.",
    modal_template="dashboard/tools/regex_modal.html",
)
def regex_tester(request, payload):
    pattern = payload.get("pattern", "")
    text = payload.get("text", "")
    flags_str = payload.get("flags", "")

    if not pattern:
        from django.http import JsonResponse
        return JsonResponse({"error": "Pattern is required."}, status=400)

    flags = 0
    if "i" in flags_str:
        flags |= re.IGNORECASE
    if "m" in flags_str:
        flags |= re.MULTILINE

    try:
        compiled = re.compile(pattern, flags)
    except re.error as e:
        from django.http import JsonResponse
        return JsonResponse({"error": f"Regex error: {e}"}, status=400)

    matches = list(compiled.finditer(text))
    match_count = len(matches)

    highlighted_parts = []
    last = 0
    for m in matches:
        highlighted_parts.append(html_module.escape(text[last:m.start()]))
        highlighted_parts.append(
            f'<mark style="background:var(--soc-accent);color:#000;border-radius:2px;">'
            f"{html_module.escape(m.group())}</mark>"
        )
        last = m.end()
    highlighted_parts.append(html_module.escape(text[last:]))
    highlighted = "".join(highlighted_parts).replace("\n", "<br>")

    return {"match_count": match_count, "highlighted": highlighted}
