from collections import defaultdict
from dataclasses import dataclass, field
from typing import Callable

from django.urls import path

from tools.forms import FormSchema
from tools.views_base import make_tool_view


@dataclass
class ToolSpec:
    slug: str
    category: str
    title: str
    description: str
    fn: Callable
    view: Callable
    form_schema: FormSchema | None
    modal_template: str | None
    destructive: bool
    permissions: list[str]


TOOL_REGISTRY: dict[str, ToolSpec] = {}


def register_tool(
    slug: str,
    category: str,
    title: str,
    description: str,
    form_schema: FormSchema | None = None,
    modal_template: str | None = None,
    destructive: bool = False,
    permissions: list[str] | None = None,
):
    def decorator(fn):
        view = make_tool_view(slug, fn, form_schema)
        TOOL_REGISTRY[slug] = ToolSpec(
            slug=slug,
            category=category,
            title=title,
            description=description,
            fn=fn,
            view=view,
            form_schema=form_schema,
            modal_template=modal_template,
            destructive=destructive,
            permissions=permissions or [],
        )
        return fn

    return decorator


def to_urlpatterns():
    return [
        path(f"{spec.slug}/", spec.view, name=spec.slug)
        for spec in TOOL_REGISTRY.values()
    ]


def grouped():
    cats = defaultdict(list)
    for spec in TOOL_REGISTRY.values():
        cats[spec.category].append(spec)
    return sorted(cats.items())


def all_tools():
    return list(TOOL_REGISTRY.values())
