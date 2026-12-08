"""ARV distribution: retain the source gamma uncertainty in downstream calculations."""
import json
from pathlib import Path
import numpy as np
from scipy.stats import gamma
from .engine import InputError, finite, annuity_factor

REFERENCE = json.loads(Path(__file__).with_name("arv_reference.json").read_text(encoding="utf-8"))
ARV_KEYS = ["sewage", "arv_ground", "arv_slow", "arv_fast"]

def default_arv(settings):
    return dict(share=50, next_year=min(settings["start"] + 2, settings["end"]),
                building_share=70, building_life=50, installation_life=25,
                building_reinvestment=30, installation_reinvestment=50)

def arv_values(v, settings, probabilities=(0.05, 0.5, 0.95)):
    if not isinstance(v, dict) or not isinstance(settings, dict):
        raise InputError(["Ogiltigt ARV-underlag eller analysinställningar."])
    def number(key, minimum=0, maximum=1e15):
        value = v.get(key)
        if not finite(value) or not minimum <= value <= maximum:
            raise InputError([f"{key}: ange ett värde mellan {minimum} och {maximum}."])
        return value
    share = number("share", 0, 100) / 100
    next_year = number("next_year", 1900, 2300)
    building = number("building_share", 0, 100) / 100
    life_b = number("building_life", 1, 200)
    life_i = number("installation_life", 1, 200)
    rein_b = number("building_reinvestment", 0, 100) / 100
    rein_i = number("installation_reinvestment", 0, 100) / 100
    start, end, rate = (
        settings.get("start"),
        settings.get("end"),
        settings.get("rate"),
    )
    if (
        any(type(x) is not int for x in (start, end))
        or not 1 <= end - start <= 100
        or not finite(rate)
        or not 0 <= rate <= 100
    ):
        raise InputError(["Ange giltig tidshorisont och ränta i nuläget."])
    if not start <= next_year <= end or any(
        int(x) != x for x in (next_year, life_b, life_i)
    ):
        raise InputError(
            [
                "Investeringsåret måste ligga inom analysen. År och livslängder ska vara heltal."
            ]
        )
    pv = 0
    for year in range(start, end + 1):
        age = year - next_year
        amount = (
            1
            if age == 0
            else (
                (building * rein_b if age > 0 and age % life_b == 0 else 0)
                + ((1 - building) * rein_i if age > 0 and age % life_i == 0 else 0)
            )
        )
        pv += amount / (1 + rate / 100) ** (year - start)
    annual_factor = pv * annuity_factor(rate / 100, end - start)
    # Source Inv ARV B/C/D represents 50/30/70 percent. Gamma parameters from MC.
    scenarios = {}
    for col, shape, scale, offset in [
        ("C", 5.06, 1 / 0.012, 275),
        ("B", 5.11, 1 / 0.0112, 300),
        ("D", 4.93, 1 / 0.00997, 320),
    ]:
        ref = REFERENCE[col]
        density = np.array(ref["investmentShares"]) / ref["horizontalVolumes"] * 1e6
        coeff = np.array([np.dot(c, density) / sum(c) for c in ref["components"]])
        scenarios[col] = (
            np.outer(
                gamma.ppf(probabilities, shape, scale=scale) + offset, coeff
            )
            * annual_factor
        )
    if share <= 0.3:
        values = scenarios["C"]
    elif share >= 0.7:
        values = scenarios["D"]
    elif share <= 0.5:
        values = scenarios["C"] + (share - 0.3) / 0.2 * (
            scenarios["B"] - scenarios["C"]
        )
    else:
        values = scenarios["B"] + (share - 0.5) / 0.2 * (
            scenarios["D"] - scenarios["B"]
        )
    return values, annual_factor

def arv_parameter(values, settings, key):
    if key not in ARV_KEYS[1:]:
        raise InputError(["Ogiltig flödeskomponent i ARV-underlaget."])
    matrix, _ = arv_values(values, settings)
    low, mode, high = map(float, matrix[:, ARV_KEYS.index(key)])
    return dict(low=low, mode=mode, high=high,
                derived=dict(kind="arv", metric=key, values=values,
                             settings={k: settings[k] for k in ("start", "end", "rate")}))

def sample_arv(recipe, rng, n):
    matrix, _ = arv_values(recipe["values"], recipe["settings"],
                           rng.uniform(1e-12, 1 - 1e-12, n))
    return matrix[:, ARV_KEYS.index(recipe["metric"])]
