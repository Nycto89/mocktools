import importlib
import pkgutil


def _autoload():
    for _finder, name, _ispkg in pkgutil.walk_packages(__path__, __name__ + "."):
        importlib.import_module(name)


_autoload()
