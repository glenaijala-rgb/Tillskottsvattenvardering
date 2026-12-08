from io import BytesIO

import pytest
from fastapi.testclient import TestClient
from pypdf import PdfReader

from backend.app import create_app
from backend.catalog import example_project


def test_responsible_survives_save_export_import_and_snapshot_report(tmp_path):
    with TestClient(create_app(tmp_path / "source.sqlite3")) as client:
        p = example_project()
        p["responsible"] = "Åsa Öberg <testperson>"
        saved = client.post("/api/projects", json=p).json()
        url = f"/api/projects/{saved['id']}"
        run = client.post(url + "/calculate", json={"revision": 1}).json()
        p["responsible"] = "Nästa ansvarig"
        assert client.put(url, json={"data": p, "revision": 1}).status_code == 200
        pdf = PdfReader(BytesIO(client.get(f"/api/runs/{run['id']}/export/pdf").content))
        assert "Ansvarig person: Åsa Öberg <testperson>" in pdf.pages[0].extract_text()
        assert pdf.metadata.author == "Åsa Öberg <testperson>"
        assert "Nästa ansvarig" not in pdf.pages[0].extract_text()
        exported = client.get(url + "/file").json()
        assert exported["application_version"] == "0.3.2"
    with TestClient(create_app(tmp_path / "destination.sqlite3")) as client:
        imported = client.post("/api/import", json=exported)
        assert imported.status_code == 200, imported.text
        new = imported.json()
        assert new["data"]["responsible"] == "Nästa ansvarig"
        runs = client.get(f"/api/projects/{new['id']}/runs").json()
        assert client.get(f"/api/runs/{runs[0]['id']}").json()["input"]["responsible"] == "Åsa Öberg <testperson>"


def test_legacy_project_without_responsible_can_be_opened_and_reported(tmp_path):
    with TestClient(create_app(tmp_path / "old.sqlite3")) as client:
        p = example_project()
        p.pop("responsible")
        saved = client.post("/api/projects", json=p).json()
        run = client.post(f"/api/projects/{saved['id']}/calculate", json={"revision": 1}).json()
        pdf = PdfReader(BytesIO(client.get(f"/api/runs/{run['id']}/export/pdf").content))
        assert "Ansvarig person" not in pdf.pages[0].extract_text()
        document = client.get(f"/api/projects/{saved['id']}/file").json()
        assert client.post("/api/import", json=document).status_code == 200


@pytest.mark.parametrize("value", [None, 42, ["Namn"], "A" * 201])
def test_responsible_must_be_optional_text(tmp_path, value):
    with TestClient(create_app(tmp_path / "invalid.sqlite3")) as client:
        p = example_project()
        p["responsible"] = value
        assert client.post("/api/projects", json=p).status_code == 422
        assert client.get("/api/projects").json() == []
