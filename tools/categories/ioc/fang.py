import re

from tools.registry import register_tool

FANG_REPLACEMENTS = [
    ("hxxp://", "http://"),
    ("hxxps://", "https://"),
    ("hxxp[://]", "http://"),
    ("hxxps[://]", "https://"),
    ("[.]", "."),
    ("[@]", "@"),
]


def _defang(text):
    text = text.replace("http://", "hxxp://")
    text = text.replace("https://", "hxxps://")
    tokens = text.split()
    result = []
    for token in tokens:
        token = re.sub(r"(?<![/])\.(?!\s)", "[.]", token)
        token = token.replace("@", "[@]")
        result.append(token)
    return " ".join(result)


def _fang(text):
    for defanged, original in FANG_REPLACEMENTS:
        text = text.replace(defanged, original)
    return text


@register_tool(
    slug="fang",
    category="ioc",
    title="Defang / Refang",
    description="Safely defang or re-fang URLs and IPs for sharing in reports and tickets.",
    modal_template="dashboard/tools/fang_modal.html",
)
def fang(request, payload):
    text = payload.get("text", "")
    mode = payload.get("mode", "defang")

    if not text:
        return {"result": ""}

    if mode == "defang":
        result = _defang(text)
    else:
        result = _fang(text)

    return {"result": result}
