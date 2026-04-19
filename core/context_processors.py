from tools import registry


def tool_registry(request):
    return {
        'nav_tool_groups': registry.grouped(),
    }
