from dataclasses import replace
import pytest
from fastapi import HTTPException
from shared.authorization import Principal, authorize
from shared.diagnostics import report


class Authority:
    def __init__(self, actor):
        self.actor = actor

    def resolve_session(self, token):
        return self.actor if token == "valid" else None


ACTOR = Principal("account", "company", "workspace", "installation",
                  frozenset({"branch"}), frozenset({"production_view"}),
                  True, True, "BEVERAGE_WATER_MANUFACTURING")


def check(authority, token="valid"):
    return authorize(authority, token, workspace_id="workspace",
                     company_id="company", installation_id="installation",
                     permission="production_view", branch_id="branch")


def test_authorization():
    assert check(Authority(ACTOR)) == ACTOR
    for actor in (replace(ACTOR, active=False), replace(ACTOR, device_activated=False),
                  replace(ACTOR, workspace_id="other"), replace(ACTOR, company_id="other"),
                  replace(ACTOR, installation_id="other"), replace(ACTOR, branch_ids=frozenset()),
                  replace(ACTOR, permissions=frozenset()), replace(ACTOR, industry="SCHOOL_MANAGEMENT")):
        with pytest.raises(HTTPException) as error:
            check(Authority(actor))
        assert error.value.status_code == 403
    with pytest.raises(HTTPException) as error:
        check(None)
    assert error.value.status_code == 503
    with pytest.raises(HTTPException) as error:
        check(Authority(ACTOR), "invalid")
    assert error.value.status_code == 401


def test_diagnostics():
    class Sink:
        def __init__(self):
            self.events = []
        def enqueue(self, event):
            self.events.append(event)
    sink = Sink()
    assert report(sink, "production", "START_FAILED")
    assert sink.events[0].code == "START_FAILED"
    assert not report(None, "production", "START_FAILED")
    with pytest.raises(ValueError):
        report(sink, "production", "password=secret")
