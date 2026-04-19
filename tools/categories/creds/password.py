import secrets
import string

from tools.forms import FormField, FormSchema
from tools.registry import register_tool


@register_tool(
    slug="password",
    category="creds",
    title="Password Generator",
    description="Generate cryptographically secure passwords with configurable length and character sets.",
    form_schema=FormSchema(
        fields=[
            FormField(widget="number", name="length", label="Length", placeholder="24", default=24),
            FormField(widget="checkbox", name="upper", label="Uppercase (A–Z)", default=True),
            FormField(widget="checkbox", name="digits", label="Digits (0–9)", default=True),
            FormField(widget="checkbox", name="symbols", label="Symbols (!@#…)", default=True),
        ],
        submit_label="Generate",
        result_widget="text",
        result_key="password",
        copyable=True,
    ),
)
def password(request, payload):
    try:
        length = int(payload.get("length", 24))
        length = max(8, min(128, length))
    except (TypeError, ValueError):
        length = 24

    use_symbols = bool(payload.get("symbols", True))
    use_upper = bool(payload.get("upper", True))
    use_digits = bool(payload.get("digits", True))

    charset = string.ascii_lowercase
    if use_upper:
        charset += string.ascii_uppercase
    if use_digits:
        charset += string.digits
    if use_symbols:
        charset += string.punctuation

    if not charset:
        from django.http import JsonResponse
        return JsonResponse({"error": "Select at least one character set."}, status=400)

    required = [secrets.choice(string.ascii_lowercase)]
    if use_upper:
        required.append(secrets.choice(string.ascii_uppercase))
    if use_digits:
        required.append(secrets.choice(string.digits))
    if use_symbols:
        required.append(secrets.choice(string.punctuation))

    remaining = length - len(required)
    password_chars = required + [secrets.choice(charset) for _ in range(remaining)]
    for i in range(len(password_chars) - 1, 0, -1):
        j = secrets.randbelow(i + 1)
        password_chars[i], password_chars[j] = password_chars[j], password_chars[i]

    return {"password": "".join(password_chars)}
