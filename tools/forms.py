from dataclasses import dataclass, field
from typing import Any


@dataclass
class FormField:
    widget: str  # "text", "textarea", "number", "checkbox", "select"
    name: str
    label: str
    placeholder: str = ""
    required: bool = False
    default: Any = None
    options: list[tuple[str, str]] = field(default_factory=list)


@dataclass
class FormSchema:
    fields: list[FormField] = field(default_factory=list)
    submit_label: str = "Run"
    result_widget: str = "text"  # "text", "textarea", "html"
    result_key: str = "result"
    copyable: bool = True
