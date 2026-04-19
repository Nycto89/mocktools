from django.db import models
from django.conf import settings


class ActivityLog(models.Model):
    ACTION_TYPES = [
        ("page_view", "Page View"),
        ("tool_use", "Tool Use"),
        ("login", "Login"),
        ("logout", "Logout"),
        ("login_failed", "Login Failed"),
        ("password_reset", "Password Reset"),
        ("api_call", "API Call"),
    ]

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="activity_logs",
    )
    action_type = models.CharField(max_length=32, choices=ACTION_TYPES)
    tool_name = models.CharField(max_length=64, blank=True)
    detail = models.CharField(max_length=512, blank=True)
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    timestamp = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-timestamp"]

    def __str__(self):
        user_str = self.user.username if self.user else "anonymous"
        return f"{self.timestamp:%Y-%m-%d %H:%M} | {user_str} | {self.action_type}"
