"""Keep all pytest cases offline, including the original V1 fallback case."""
import http.client

import pytest


@pytest.fixture(autouse=True)
def offline_ollama(monkeypatch):
    def offline(*args, **kwargs):
        raise OSError("Model server disconnected")

    monkeypatch.setattr(http.client.HTTPConnection, "connect", offline)
