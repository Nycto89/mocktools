---
applyTo: "*/models.py,*/apps.py,*/migrations/**,mongo_migrations/**"
---

# MongoDB — Django Integration Rules

## AppConfig — REQUIRED for every new app

```python
from django.apps import AppConfig

class MyAppConfig(AppConfig):
    default_auto_field = "django_mongodb_backend.fields.ObjectIdAutoField"
    name = "my_app"
```

Without this, Django uses integer PKs, which breaks with MongoDB.

## Migrations

| App type | Migration location | Command |
|----------|--------------------|---------|
| Your custom apps | `<app>/migrations/` (normal) | `python manage.py makemigrations <app>` |
| Built-in Django apps (admin, auth, contenttypes, core) | `mongo_migrations/` | **Do not regenerate** — pre-built |

`MIGRATION_MODULES` in `settings.py` routes built-in apps to `mongo_migrations/`. Do not add new entries there.

## ObjectId PKs

- PKs are `ObjectId` objects, not integers
- Serialize as `str` in JSON responses: `str(obj.pk)` or `obj.pk` (auto-serialized by Django)
- Do NOT assume integer PKs in URL patterns, filters, or comparisons

## Unsupported / risky operations

| Operation | Status | Alternative |
|-----------|--------|-------------|
| `select_for_update()` | Not supported | Use application-level locking |
| Savepoint transactions | Not supported | Avoid nested atomic() blocks |
| `DISTINCT` on non-indexed fields | Slow / limited | Add index or use aggregation |
| SQL-style `JOIN` across collections | Not supported | Denormalize or use separate queries |
| `__icontains` on large unindexed fields | Very slow | Add MongoDB text index |

## Eloquent → Django model translation crib

| Eloquent | Django |
|----------|--------|
| `hasMany('Comment')` | `ForeignKey(MyModel, on_delete=CASCADE, related_name='comments')` on child |
| `belongsTo('Post')` | Already the FK field on the child — add `related_name` |
| `belongsToMany('Tag')` | `ManyToManyField(Tag, related_name='items')` |
| `$fillable = [...]` | Not needed — use `ModelForm` or explicit field assignment |
| Global scope (`addGlobalScope`) | Custom Manager with overridden `get_queryset()` |
| Soft deletes (`SoftDeletes`) | Add `deleted_at = DateTimeField(null=True)` + custom Manager |
| `$casts` | `JSONField`, `DateTimeField`, `BooleanField` as appropriate |
| `$timestamps` | `created_at = DateTimeField(auto_now_add=True)`, `updated_at = DateTimeField(auto_now=True)` |

## Settings reminder

- `DEFAULT_AUTO_FIELD = "django_mongodb_backend.fields.ObjectIdAutoField"` — already set globally
- `DATABASE_ROUTERS = ["django_mongodb_backend.routers.MongoRouter"]` — already set
- Connection string is hardcoded in `settings.py` — `.env` file is empty, do not invent settings keys
