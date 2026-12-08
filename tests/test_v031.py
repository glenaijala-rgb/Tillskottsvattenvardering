import copy
import sqlite3

import pytest
from fastapi.testclient import TestClient

from backend.app import create_app
from backend.arv import default_arv
from backend.benefits import distribution
from backend.catalog import example_project
from backend.engine import calculate, InputError
from backend.helpers import calculate_helper
from backend.project_files import digest
from backend.sensitivity import defaults, prepare, scenario


def completed(p):
    return dict(status="complete", input=p, result=calculate(p))


def test_sensitivity_default_and_physical_direction():
    p = example_project()
    p["alternatives"][0]["params"]["investment"]["mode"] = 10000
    original = copy.deepcopy(p)
    run = completed(p)
    cfg = defaults(p, p["alternatives"][0]["id"])
    assert scenario(run, cfg)["result"]["alternatives"] == run["result"]["alternatives"]
    cheap = scenario(run, dict(cfg, investment=50))["result"]["alternatives"][0]
    base = run["result"]["alternatives"][0]
    assert cheap["costs"]["p50"] < base["costs"]["p50"]
    assert cheap["npv"]["p50"] > base["npv"]["p50"]
    less = scenario(run, dict(cfg, water=50))["result"]["alternatives"][0]
    assert less["benefits"]["p50"] < base["benefits"]["p50"]
    assert p == original
    # Construction and excluded effects are still validated by the main engine.
    with pytest.raises(InputError): prepare(p, dict(cfg, water=1001))
    with pytest.raises(InputError): prepare(p, dict(cfg, years=1))
    with pytest.raises(InputError): prepare(p, dict(cfg, rate=-1))


def test_sensitivity_carbon_curve_and_linked_arv():
    p = example_project()
    p["analysis"].update(start=2027, end=2127, rate=3.5, carbon_asek=True)
    for a in p["alternatives"]: a.update(start=2027, end=2028)
    settings = p["analysis"]
    derived = calculate_helper("arv", default_arv(settings), settings)["apply"]
    for k, v in derived.items(): p["baseline"][k] = dict(v, source="ARV", note="")
    cfg = defaults(p, p["alternatives"][0]["id"])
    base = completed(p)
    changed = scenario(base, dict(cfg, carbon=cfg["carbon"] * 2))
    old, new = base["result"]["alternatives"][0], changed["result"]["alternatives"][0]
    for k in ("treatment_co2", "pumping_co2"):
        assert new["pv_benefit_categories"][k]["p50"] == pytest.approx(old["pv_benefit_categories"][k]["p50"] * 2)
    assert new["pv_cost_categories"]["construction_co2"]["p50"] == pytest.approx(old["pv_cost_categories"]["construction_co2"]["p50"] * 2)
    changed = scenario(base, dict(cfg, rate=5, years=60))
    assert changed["input"]["baseline"]["arv_ground"]["mode"] != p["baseline"]["arv_ground"]["mode"]
    assert changed["result"]["alternatives"][0]["npv"]["p50"] != old["npv"]["p50"]


def test_actor_conservation_and_probability_definition():
    p = example_project()
    for a in calculate(p)["alternatives"]:
        d = a["benefit_distribution"]
        assert sum(d["actors"].values()) == pytest.approx(d["total"])
        flood = next(r for r in d["categories"] if r["key"] == "flood_damage")
        assert flood["utility"] == flood["society"]
        altered = distribution({r["key"]: r["total"] for r in d["categories"]}, {"flood_damage": 20})
        assert altered["total"] == d["total"]
        assert sum(altered["actors"].values()) == pytest.approx(d["total"])
        assert a["probability_positive"] == a["positive_count"] / p["analysis"]["iterations"]
    # An exactly zero NPV is not positive; deterministic positive/negative outcomes are 100/0%.
    for item in p["baseline"].values(): item.update(low=None, mode=0, high=None)
    for a in p["alternatives"]:
        for item in a["params"].values(): item.update(low=None, mode=0, high=None)
    assert calculate(p)["alternatives"][0]["probability_positive"] == 0
    p["alternatives"][0]["params"]["other_benefit"].update(mode=100, excluded=False)
    assert calculate(p)["alternatives"][0]["probability_positive"] == 1
    p["alternatives"][0]["params"]["investment"]["mode"] = 1e9
    assert calculate(p)["alternatives"][0]["probability_positive"] == 0


def test_full_file_round_trip_restart_and_backup(tmp_path):
    db = tmp_path / "source.sqlite3"
    with TestClient(create_app(db)) as c:
        p = example_project()
        p["notes"] = "Källor och kommentarer åäö"
        saved = c.post("/api/projects", json=p).json()
        url = "/api/projects/" + saved["id"]
        run = c.post(url + "/calculate", json={"revision": 1}).json()
        cfg = defaults(p, p["alternatives"][0]["id"])
        sensitivity = c.post(f"/api/runs/{run['id']}/sensitivity", json=dict(cfg, investment=120)).json()
        assert "id" in sensitivity, sensitivity
        state = dict(config=sensitivity["config"], selected_id=sensitivity["id"], allocation={"flood_damage": 30})
        assert c.put(f"/api/runs/{run['id']}/sensitivity-state", json=state).status_code == 200
        # Preserve a newer incomplete draft alongside the immutable result of revision 1.
        p["baseline"]["volume"]["mode"] = None
        assert c.put(url, json=dict(data=p, revision=1)).status_code == 200
        document = c.get(url + "/file").json()
        assert document["sha256"] == digest(document["payload"])
        assert len(document["payload"]["revisions"]) == 2
        backup = c.post("/api/backup", json={}).json()["file"]
        assert c.post("/api/restore", json={"file": backup}).status_code == 200
    destination = tmp_path / "other.sqlite3"
    with TestClient(create_app(destination)) as c:
        imported = c.post("/api/import", json=document)
        assert imported.status_code == 200, imported.text
        new = imported.json()
        assert new["id"] != saved["id"] and new["data"] == p
        copied_runs = c.get(f"/api/projects/{new['id']}/runs").json()
        new_run = c.get(f"/api/runs/{copied_runs[0]['id']}").json()
        assert new_run["result"] == run["result"] and new_run["input"] == run["input"]
        assert new_run["presentation_allocation"]["flood_damage"] == 30
        history = c.get(f"/api/runs/{new_run['id']}/sensitivity").json()
        assert history["entries"][0]["result"] == sensitivity["result"]
        assert history["state"]["selected_id"] == history["entries"][0]["id"] != sensitivity["id"]
        assert c.get(f"/api/sensitivities/{history['entries'][0]['id']}/export/pdf").content.startswith(b"%PDF-")
        assert c.post("/api/import", json=document).json()["id"] != new["id"]
    with TestClient(create_app(destination)) as c:
        assert c.get(f"/api/projects/{new['id']}").json()["data"] == p
        assert c.get(f"/api/runs/{new_run['id']}/sensitivity").json() == history


@pytest.mark.parametrize("corruption", ["checksum", "version", "shape", "foreign_run", "allocation", "state"])
def test_bad_files_are_atomic(tmp_path, corruption):
    with TestClient(create_app(tmp_path / "db.sqlite3")) as c:
        saved = c.post("/api/projects", json=example_project()).json()
        run = c.post(f"/api/projects/{saved['id']}/calculate", json={"revision": 1}).json()
        d = c.get(f"/api/projects/{saved['id']}/file").json()
        if corruption == "checksum": d["payload"]["revisions"][0]["payload"]["name"] = "Tampered"
        elif corruption == "version": d["format_version"] = 999
        elif corruption == "shape": d["payload"]["revisions"][0]["payload"]["baseline"] = []
        elif corruption == "foreign_run": d["payload"]["runs"][0]["revision"] = 999
        elif corruption == "allocation": d["payload"]["sensitivity_states"] = [dict(base_run_id=run["id"], payload={"allocation": {"flood_damage": 101}})]
        else: d["payload"]["sensitivity_states"] = [dict(base_run_id=run["id"], payload={"selected_id": "missing"})]
        if corruption != "checksum": d["sha256"] = digest(d["payload"])
        response = c.post("/api/import", json=d)
        assert response.status_code == 422, response.text
        assert len(c.get("/api/projects").json()) == 1


def test_old_database_migration_is_backed_up_and_preserves_input(tmp_path):
    db = tmp_path / "old.sqlite3"
    app = create_app(db)
    original = app.state.store.create(example_project())
    with sqlite3.connect(db) as c:
        for table in ("sensitivity_runs", "sensitivity_states", "file_metadata"): c.execute("DROP TABLE " + table)
        c.execute("PRAGMA user_version=1")
    upgraded = create_app(db)
    assert upgraded.state.store.get(original["id"]) == original
    backups = list(tmp_path.glob("old.sqlite3.before-v031-*.bak"))
    assert len(backups) == 1
    with sqlite3.connect(backups[0]) as c:
        assert c.execute("PRAGMA user_version").fetchone()[0] == 1
        assert c.execute("SELECT id FROM projects").fetchone()[0] == original["id"]
