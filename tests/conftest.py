import json

import pytest


@pytest.fixture
def auth_client(client, django_user_model):
    user = django_user_model.objects.create_user(username="tester", password="testpass")
    client.force_login(user)
    return client


@pytest.fixture
def post_tool(auth_client):
    def _post(slug, payload):
        return auth_client.post(
            f"/tools/{slug}/",
            data=json.dumps(payload),
            content_type="application/json",
        )
    return _post
