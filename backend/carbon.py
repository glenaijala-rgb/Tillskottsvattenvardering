"""Frozen ASEK 8.1 table 14.1; no network access during a calculation."""
import json
from pathlib import Path

ASEK = json.loads(Path(__file__).with_name("asek_8_1.json").read_text(encoding="utf-8"))


def carbon_value(settings, year):
    if not settings.get("carbon_asek", False):
        return settings.get("carbon") * settings.get("carbon_multiplier", 1)
    # Explicit extension outside the published period, recorded in every export.
    year = min(max(int(year), ASEK["first_year"]), ASEK["last_year"])
    return ASEK["values"][str(year)] * settings.get("carbon_multiplier", 1)


def carbon_schedule(settings):
    return [{"year": y, "value": carbon_value(settings, y)}
            for y in range(settings["start"], settings["end"] + 1)]
