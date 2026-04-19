---
mode: agent
model: claude-sonnet-4-6
description: "Translate an Eloquent model + migration in temp.php into a Django model with MongoDB"
---

You are translating a PHP/Laravel Eloquent model and its migrations into a Django model compatible with `django-mongodb-backend`. The source is in `#file:temp.php`.

## Step 1 — Analyze the Eloquent model

Read `#file:temp.php`. Extract:
1. Table/collection name (`$table` property or convention)
2. All fields with their types and constraints (`$fillable`, `$casts`, migration `up()`)
3. Relationships (`hasMany`, `belongsTo`, `belongsToMany`, polymorphic, etc.)
4. Any global scopes, mutators, or accessors
5. Soft-delete usage (`SoftDeletes` trait)
6. Timestamps (`$timestamps`)

## Step 2 — Design the Django model

Before writing code, explicitly state:
- The Django model name and which app it belongs to
- Each field and its Django equivalent (reference the Eloquent→Django crib in `mongodb.instructions.md`)
- How each relationship maps (FK on child, ManyToMany, etc.)
- Any custom manager needed

Flag any field or relationship where the MongoDB backend has limitations.

## Step 3 — Placement plan

```
📋 Plan:
- <app>/models.py        | append | new Django model
- <app>/apps.py          | verify/update | ObjectIdAutoField default_auto_field
- <app>/migrations/      | new-file | generated migration
- tests/<app>/test_<model>.py | new-file | model creation + query tests
```

## Step 4 — Write the model

```python
# Append to <app>/models.py
from django.db import models
from django.conf import settings  # if FK to AUTH_USER_MODEL


class <ModelName>(models.Model):
    # Fields
    <field> = models.<FieldType>(...)

    # Timestamps
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"<ModelName> {self.pk}"
```

**ObjectId PKs are automatic** — do NOT define an `id` field.

After writing the model, instruct the user to run:
```bash
python manage.py makemigrations <app>
python manage.py migrate
```

## Step 5 — Write model tests

```python
# tests/<app>/test_<model>.py
import pytest
from <app>.models import <ModelName>


@pytest.mark.django_db
def test_<model>_create(django_user_model):
    obj = <ModelName>.objects.create(<required fields>)
    assert obj.pk is not None
    assert <expected field value>


@pytest.mark.django_db
def test_<model>_str():
    obj = <ModelName>(<fields>)
    assert str(obj)  # __str__ doesn't crash
```

## Validation checklist

- [ ] Placement plan before any code
- [ ] `default_auto_field = "django_mongodb_backend.fields.ObjectIdAutoField"` in AppConfig
- [ ] No explicit `id = ...` field
- [ ] All Eloquent relationships mapped with correct Django FK direction
- [ ] Soft-delete implemented as `deleted_at` + custom manager (if `SoftDeletes` was used)
- [ ] `makemigrations` command given to user
- [ ] MongoDB-incompatible patterns flagged explicitly
