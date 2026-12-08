"""Portable, versioned analysis documents independent of a particular database path."""
import copy
import hashlib
import json
import uuid
from pathlib import Path
from .catalog import BASE, ALT, CATEGORIES
from .engine import InputError, finite
from .storage import dumps, now
from .benefits import allocation

FORMAT = "tillskottsvatten-analysis"
FORMAT_VERSION = 1
MAX_BYTES = 30_000_000
APP_VERSION = (Path(__file__).resolve().parents[1] / "VERSION").read_text(encoding="utf-8").strip()


def fail(message="Analysfilens innehåll eller struktur är ogiltig."):
    raise InputError([message])


def digest(value):
    return hashlib.sha256(dumps(value).encode("utf-8")).hexdigest()


def validate_draft(p):
    """Allow incomplete drafts, but reject structures that cannot be opened safely."""
    if not isinstance(p, dict): fail()
    if any(not isinstance(p.get(k), str) for k in ("name", "area", "notes")): fail("Projektet saknar namn, område eller beskrivning.")
    if not p["name"].strip(): fail("Ange projektnamn före sparande.")
    if not isinstance(p.get("responsible", ""), str) or len(p.get("responsible", "")) > 200:
        fail("Ansvarig person ska vara ett namn med högst 200 tecken.")
    if not isinstance(p.get("analysis"), dict) or not isinstance(p.get("helpers"), list): fail()
    if not isinstance(p.get("alternatives"), list) or not 1 <= len(p["alternatives"]) <= 3: fail()
    if not isinstance(p.get("excluded_groups", []), list) or any(not isinstance(g, str) for g in p.get("excluded_groups", [])): fail()
    if p.get("small_share") is not None and not finite(p.get("small_share")): fail()
    for key in ("start", "end", "rate", "carbon", "seed", "iterations"):
        value = p["analysis"].get(key)
        if key not in p["analysis"] or (value is not None and not finite(value)): fail()
    def fields(values, catalog):
        if not isinstance(values, dict): fail()
        for key, *_ in catalog:
            item = values.get(key)
            if not isinstance(item, dict): fail("Analysfilen saknar parametern " + key + ".")
            for name in ("low", "mode", "high"):
                if name not in item or (item[name] is not None and not finite(item[name])): fail()
            if any(not isinstance(item.get(name, ""), str) for name in ("source", "note")): fail()
            if item.get("derived") is not None and not isinstance(item["derived"], dict): fail()
    fields(p.get("baseline"), BASE)
    ids = set()
    for alt in p["alternatives"]:
        if not isinstance(alt, dict) or not isinstance(alt.get("id"), str) or not alt["id"] or alt["id"] in ids: fail()
        ids.add(alt["id"])
        if not isinstance(alt.get("name"), str) or not isinstance(alt.get("active"), bool): fail()
        if any(alt.get(k) is not None and not finite(alt.get(k)) for k in ("start", "end")): fail()
        if not isinstance(alt.get("shares"), list) or len(alt["shares"]) != 3 or any(v is not None and not finite(v) for v in alt["shares"]): fail()
        fields(alt.get("params"), ALT)
    if any(not isinstance(h, dict) for h in p["helpers"]): fail()
    try: allocation(p.get("benefit_allocation"))
    except ValueError as error: fail(str(error))
    return p


def validate_result(result, project):
    if not isinstance(result, dict) or not isinstance(result.get("alternatives"), list): fail()
    expected_hash = hashlib.sha256(json.dumps(project, sort_keys=True, ensure_ascii=False, allow_nan=False).encode()).hexdigest()
    if result.get("input_hash") != expected_hash: fail("Resultatet stämmer inte med sina sparade indata.")
    for key in ("version", "generator", "percentile_method", "method_note", "validation_note"):
        if not isinstance(result.get(key), str): fail()
    if result.get("iterations") not in (1000, 10000) or type(result.get("seed")) is not int: fail()
    def stats(x):
        if not isinstance(x, dict) or any(not finite(x.get(k)) for k in ("p05", "p25", "p50", "p75", "p95")): fail()
    if not isinstance(result.get("baseline"), dict): fail()
    for value in result["baseline"].values(): stats(value)
    actual_ids = []
    for alt in result["alternatives"]:
        if not isinstance(alt, dict) or not isinstance(alt.get("name"), str): fail()
        actual_ids.append(alt.get("id"))
        for key in ("npv", "benefits", "costs", "annuity"): stats(alt.get(key))
        if not finite(alt.get("probability_positive")) or not 0 <= alt["probability_positive"] <= 1: fail()
        for key in ("after", "annual_benefits", "annual_costs", "construction", "pv_benefit_categories", "pv_cost_categories"):
            if not isinstance(alt.get(key), dict): fail()
            for value in alt[key].values(): stats(value)
        if not isinstance(alt.get("annual"), list): fail()
        for row in alt["annual"]:
            if not isinstance(row, dict) or type(row.get("year")) is not int: fail()
            for key in ("benefit", "cost", "net", "discounted_net"): stats(row.get(key))
        if "benefit_distribution" in alt:
            data = alt["benefit_distribution"]
            if not isinstance(data, dict) or data.get("statistic") != "mean" or not isinstance(data.get("categories"), list): fail()
            for row in data["categories"]:
                if not isinstance(row, dict) or row.get("key") not in CATEGORIES: fail()
                if any(not finite(row.get(k)) for k in ("total", "utility", "society", "utility_share")): fail()
    if sorted(actual_ids) != sorted(a["id"] for a in project["alternatives"] if a["active"]): fail()


def export_project(store, project_id):
    with store.connect() as c:
        p = c.execute("SELECT * FROM projects WHERE id=?", (project_id,)).fetchone()
        if not p: raise KeyError(project_id)
        revisions = [{**dict(r), "payload": json.loads(r["payload"])} for r in c.execute("SELECT * FROM project_revisions WHERE project_id=? ORDER BY revision", (project_id,))]
        runs = [{**dict(r), "result": json.loads(r["result"]) if r["result"] else None} for r in c.execute("SELECT * FROM calculation_runs WHERE project_id=? ORDER BY created", (project_id,))]
        sensitivities = [{**dict(r), "payload": json.loads(r["payload"])} for r in c.execute("SELECT s.* FROM sensitivity_runs s JOIN calculation_runs r ON r.id=s.base_run_id WHERE r.project_id=? ORDER BY s.created", (project_id,))]
        states = [{**dict(r), "payload": json.loads(r["payload"])} for r in c.execute("SELECT s.* FROM sensitivity_states s JOIN calculation_runs r ON r.id=s.base_run_id WHERE r.project_id=?", (project_id,))]
        origin = c.execute("SELECT payload FROM file_metadata WHERE project_id=?", (project_id,)).fetchone()
    payload = {"project": dict(p), "revisions": revisions, "runs": runs, "sensitivities": sensitivities, "sensitivity_states": states,
               "origin": json.loads(origin[0]) if origin else {"project_id": project_id}}
    return {"format": FORMAT, "format_version": FORMAT_VERSION, "application_version": APP_VERSION, "exported_at": now(),
            "payload": payload, "sha256": digest(payload)}


def validate_file(document):
    if not isinstance(document, dict) or document.get("format") != FORMAT: fail("Filen är inte en analysfil för Tillskottsvattenvärdering.")
    if document.get("format_version") != FORMAT_VERSION: fail("Denna filversion stöds inte. Öppna den i en kompatibel programversion.")
    try:
        if len(dumps(document).encode("utf-8")) > MAX_BYTES: fail("Analysfilen är för stor (högst 30 MB).")
        payload = document["payload"]
        if digest(payload) != document.get("sha256"): fail("Analysfilens kontrollsumma stämmer inte. Välj en oskadad fil.")
        p = payload["project"]
        for key in ("revisions", "runs", "sensitivities", "sensitivity_states"):
            if not isinstance(payload.get(key), list): fail()
        if not isinstance(p["id"], str) or type(p["revision"]) is not int: fail()
        revisions = {}
        for rev in payload["revisions"]:
            if not isinstance(rev.get("created"), str): fail()
            if rev["project_id"] != p["id"] or type(rev["revision"]) is not int or rev["revision"] < 1 or rev["revision"] in revisions or rev["schema_version"] != 1: fail()
            revisions[rev["revision"]] = validate_draft(rev["payload"])
        if p["revision"] not in revisions: fail()
        runs = {}
        for run in payload["runs"]:
            if any(not isinstance(run.get(key), str) for key in ("created", "engine_version")): fail()
            if run.get("error") is not None and not isinstance(run["error"], str): fail()
            if run["project_id"] != p["id"] or run["revision"] not in revisions or not isinstance(run["id"], str) or run["id"] in runs or run["status"] not in ("complete", "running", "failed"): fail()
            if run["status"] == "complete": validate_result(run["result"], revisions[run["revision"]])
            runs[run["id"]] = run
        ids = set()
        for s in payload["sensitivities"]:
            if not isinstance(s.get("id"), str) or not isinstance(s.get("created"), str): fail()
            if s["base_run_id"] not in runs or s["id"] in ids or runs[s["base_run_id"]]["status"] != "complete": fail()
            ids.add(s["id"])
            validate_draft(s["payload"]["input"])
            validate_result(s["payload"]["result"], s["payload"]["input"])
            from .sensitivity import defaults, prepare, control_rows
            config = s["payload"]["config"]
            if set(config) != set(defaults(revisions[runs[s["base_run_id"]]["revision"]], config["alternative_id"])): fail()
            original = revisions[runs[s["base_run_id"]]["revision"]]
            if prepare(original, config) != s["payload"]["input"]: fail("Känslighetsanalysens indata stämmer inte med reglagen.")
            if control_rows(original, config) != s["payload"].get("parameters"): fail()
        state_ids = set()
        for state in payload["sensitivity_states"]:
            if state["base_run_id"] not in runs or state["base_run_id"] in state_ids or not isinstance(state["payload"], dict): fail()
            state_ids.add(state["base_run_id"])
            settings = state["payload"]
            if "allocation" in settings: allocation(settings["allocation"])
            if settings.get("selected_id") is not None and not any(s["id"] == settings["selected_id"] and s["base_run_id"] == state["base_run_id"] for s in payload["sensitivities"]): fail()
            if "config" in settings:
                from .sensitivity import defaults
                config = settings["config"]
                original = revisions[runs[state["base_run_id"]]["revision"]]
                if not isinstance(config, dict) or set(config) != set(defaults(original, config.get("alternative_id"))): fail()
                if any(not finite(v) for k, v in config.items() if k != "alternative_id"): fail()
        return payload
    except (KeyError, AttributeError, TypeError, ValueError, RecursionError, OverflowError) as error:
        if isinstance(error, InputError): raise
        fail()


def import_project(store, document):
    p = validate_file(document)
    new_id = str(uuid.uuid4())
    run_ids = {r["id"]: str(uuid.uuid4()) for r in p["runs"]}
    sensitivity_ids = {s["id"]: str(uuid.uuid4()) for s in p["sensitivities"]}
    latest = next(r["payload"] for r in p["revisions"] if r["revision"] == p["project"]["revision"])
    with store.connect() as c:
        c.execute("INSERT INTO projects VALUES(?,?,?,?,?,?)", (new_id, latest["name"], latest.get("area", ""), now(), 0, p["project"]["revision"]))
        for r in p["revisions"]:
            c.execute("INSERT INTO project_revisions VALUES(?,?,?,?,?)", (new_id, r["revision"], r["created"], r["schema_version"], dumps(r["payload"])))
        for r in p["runs"]:
            interrupted = r["status"] == "running"
            c.execute("INSERT INTO calculation_runs VALUES(?,?,?,?,?,?,?,?)", (run_ids[r["id"]], new_id, r["revision"], r["created"], "failed" if interrupted else r["status"], r["engine_version"], dumps(r["result"]) if r["result"] else None, "Avbruten körning i importerad fil." if interrupted else r["error"]))
        for s in p["sensitivities"]:
            c.execute("INSERT INTO sensitivity_runs VALUES(?,?,?,?)", (sensitivity_ids[s["id"]], run_ids[s["base_run_id"]], s["created"], dumps(s["payload"])))
        for s in p["sensitivity_states"]:
            state = copy.deepcopy(s["payload"])
            if state.get("selected_id") in sensitivity_ids: state["selected_id"] = sensitivity_ids[state["selected_id"]]
            c.execute("INSERT INTO sensitivity_states VALUES(?,?)", (run_ids[s["base_run_id"]], dumps(state)))
        c.execute("INSERT INTO file_metadata VALUES(?,?)", (new_id, dumps({"source": p.get("origin"), "project": p["project"], "project_id": p["project"]["id"], "run_ids": run_ids, "sensitivity_ids": sensitivity_ids})))
    return store.get(new_id)
