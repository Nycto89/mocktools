from django.contrib.auth.decorators import login_required
from django.shortcuts import render

from tools import registry


@login_required
def index(request):
    return render(request, "dashboard/index.html", {
        "tool_groups": registry.grouped(),
        "all_tools": registry.all_tools(),
    })
