"""Sensitivity scenarios use the complete engine, with the original random substreams."""
import copy
from .engine import InputError, calculate, validate, finite, bounds, effective_project
from .carbon import carbon_value
from .arv import arv_parameter

FACTORS = {"water": "volume_reduction", "flood": "flood_reduction", "overflow": "overflow_reduction", "investment": "investment"}
LABELS = {"rate": "Diskonteringsränta", "years": "Tidshorisont", "carbon": "Koldioxidvärdering",
          "water": "Minskning tillskottsvatten", "flood": "Minskning källaröversvämningar",
          "overflow": "Minskning bräddning", "investment": "Åtgärdskostnad – investering"}


def defaults(project, alternative_id):
    if alternative_id not in [a["id"] for a in project["alternatives"] if a["active"]]:
        raise InputError(["Välj en aktiv åtgärd från grundberäkningen."])
    a = project["analysis"]
    return {"alternative_id": alternative_id, "rate": a["rate"], "years": a["end"] - a["start"],
            "carbon": carbon_value(a, a["start"]), **{key: 100 for key in FACTORS}}


def prepare(project, config):
    if not isinstance(config, dict):
        raise InputError(["Ogiltiga inställningar för känslighetsanalys."])
    base = defaults(project, config.get("alternative_id"))
    if set(config) != set(base):
        raise InputError(["Känslighetsanalysen saknar eller innehåller okända inställningar."])
    if any(not finite(config[key]) or config[key] < 0 for key in base if key != "alternative_id"):
        raise InputError(["Ange giltiga icke-negativa värden i känslighetsanalysen."])
    if type(config["years"]) is not int or not 1 <= config["years"] <= 100 or config["rate"] > 100 or config["carbon"] > 1e9:
        raise InputError(["Välj 1–100 hela år och 0–100 % ränta."])
    if any(config[key] > 1000 for key in FACTORS):
        raise InputError(["Åtgärdseffekter och investering får vara högst 1 000 % av ursprungsvärdet."])
    p = copy.deepcopy(project)
    settings = p["analysis"]
    settings.update(rate=config["rate"], end=settings["start"] + config["years"])
    # Keep ASEK's year profile. The slider scales it relative to its start-year value.
    if settings.get("carbon_asek") and base["carbon"] > 0:
        settings["carbon_multiplier"] = settings.get("carbon_multiplier", 1) * config["carbon"] / base["carbon"]
    else:
        settings.update(carbon_asek=False, carbon=config["carbon"], carbon_multiplier=1)
    for key, item in p["baseline"].items():
        recipe = item.get("derived", {})
        if recipe.get("kind") == "arv" and any(settings[k] != project["analysis"][k] for k in ("rate", "end")):
            values = copy.deepcopy(recipe["values"])
            # Keep the original investment year; the existing ARV validator checks the horizon.
            new_settings = {k: settings[k] for k in ("start", "end", "rate")}
            p["baseline"][key] = {**item, **arv_parameter(values, new_settings, key)}
    alt = next(a for a in p["alternatives"] if a["id"] == config["alternative_id"])
    for control, key in FACTORS.items():
        factor = config[control] / 100
        for field in ("low", "mode", "high"):
            if alt["params"][key].get(field) is not None:
                alt["params"][key][field] *= factor
    validate(p)
    return p


def control_rows(project, config):
    base = defaults(project, config["alternative_id"])
    alt = next(a for a in effective_project(project)["alternatives"] if a["id"] == config["alternative_id"])
    rows = []
    for key in LABELS:
        unit = {"rate": "%", "years": "år", "carbon": "kr/kg CO₂e", "water": "m³/år", "flood": "st/år", "overflow": "m³/år", "investment": "kr"}[key]
        old = alt["params"][FACTORS[key]]["mode"] if key in FACTORS else base[key]
        new = old * config[key] / 100 if key in FACTORS else config[key]
        rows.append({"key": key, "label": LABELS[key], "unit": unit, "original": old, "value": new,
                     "factor": config[key] if key in FACTORS else None})
    return rows


def scenario(base_run, config):
    if base_run.get("status") != "complete" or not base_run.get("result"):
        raise InputError(["Välj en färdig grundberäkning först."])
    project = prepare(base_run["input"], config)
    return {"config": copy.deepcopy(config), "input": project, "result": calculate(project),
            "parameters": control_rows(base_run["input"], config)}
