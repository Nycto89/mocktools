---
applyTo: "templates/**"
---

# Templates — Django Layout and Theme Rules

## Base layout

All templates extend `base.html`:

```django
{% extends "base.html" %}
{% load static %}

{% block title %}Page Title — SecOps Center{% endblock %}

{% block content %}
  {# page content here #}
{% endblock %}

{% block extra_js %}
<script>
  // page-specific JS here
</script>
{% endblock %}
```

Available blocks: `title`, `extra_head`, `content`, `extra_js`

## Theme CSS variables

Always use these variables — do not hardcode colors or hex values:

| Variable | Purpose |
|----------|---------|
| `var(--soc-accent)` | Primary accent / brand color |
| `var(--soc-border)` | Border color |
| `var(--soc-text)` | Main text color |
| `var(--soc-text-muted)` | Secondary / muted text |
| `var(--soc-input-bg)` | Input / code block background |

Button class: `.btn-soc-primary` (do not use `btn-primary` directly)

## Tool modals

- Standard tools: use the generic `_tool_modal.html` partial via `FormSchema` — no custom template needed
- Complex UI (multiple action buttons, custom result rendering): create `templates/dashboard/tools/<slug>_modal.html`
- Modal ID must match: `id="modal-{{ tool.slug }}"` (the card uses `data-bs-target="#modal-{{ tool.slug }}"`)

## Blade → Django template reference

| Laravel Blade | Django template |
|---------------|----------------|
| `@extends('layouts.app')` | `{% extends "base.html" %}` |
| `@section('content') … @endsection` | `{% block content %} … {% endblock %}` |
| `@yield('content')` | `{% block content %}{% endblock %}` |
| `@include('partials.foo')` | `{% include "partials/foo.html" %}` |
| `@component('alert') … @endcomponent` | `{% include "components/alert.html" with … %}` |
| `{{ $var }}` | `{{ var }}` |
| `{!! $html !!}` | `{{ html\|safe }}` ⚠️ XSS risk — flag for security review |
| `@if($cond) … @endif` | `{% if cond %} … {% endif %}` |
| `@foreach($items as $item) … @endforeach` | `{% for item in items %} … {% endfor %}` |
| `@auth … @endauth` | `{% if user.is_authenticated %} … {% endif %}` |
| `@csrf` | `{% csrf_token %}` |
| `route('name')` | `{% url 'app_name:view_name' %}` |
| `asset('path')` | `{% static 'path' %}` (requires `{% load static %}`) |

## MUST NOT

- MUST NOT hardcode colors — use CSS vars
- MUST NOT create a standalone template for a tool that uses a modal (tools default to modal on the dashboard)
- MUST NOT use `{{ html|safe }}` without flagging it for `/review-security`
- MUST NOT skip `{% load static %}` when using `{% static %}` tags
