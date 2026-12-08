import numpy as np
from .engine import InputError, finite, summary, sample
from .carbon import carbon_value

HELPER_KEYS = {
    "climate": [
        "trenchless_length",
        "trenchless_factor",
        "trench_length",
        "trench_factor",
    ],
    "traffic": [
        "trenchless_length",
        "trenchless_speed",
        "trench_length",
        "trench_speed",
        "delay",
        "vehicles",
        "time_cost",
    ],
}


def helper_parameters(kind, values):
    params = {}
    for key in HELPER_KEYS[kind]:
        raw = values.get(key)
        item = (
            raw if isinstance(raw, dict) else {"mode": raw, "low": None, "high": None}
        )
        m, lo, hi = item.get("mode"), item.get("low"), item.get("high")
        if lo is None and hi is None:
            lo = hi = m
        if not all(finite(x) for x in (lo, m, hi)) or not 0 <= lo <= m <= hi <= 1e15:
            raise InputError(
                [f"{key}: kräver 0 ≤ min ≤ troligt ≤ max, eller ett fast värde."]
            )
        if "speed" in key and lo <= 0:
            raise InputError(
                [f"{key}: hastigheten måste vara större än noll i hela intervallet."]
            )
        params[key] = {"low": lo, "mode": m, "high": hi}
    return params


def helper_formula(kind, v):
    if kind == "climate":
        return (
            v["trenchless_length"] * v["trenchless_factor"]
            + v["trench_length"] * v["trench_factor"]
        )
    return (
        (
            v["trenchless_length"] / v["trenchless_speed"]
            + v["trench_length"] / v["trench_speed"]
        )
        * v["delay"]
        * v["vehicles"]
        * v["time_cost"]
        / 3600
    )


def sample_derived(recipe, rng, n):
    kind = recipe.get("kind")
    values = recipe.get("values", {})
    if kind == "arv":
        from .arv import sample_arv
        return sample_arv(recipe, rng, n)
    if kind not in HELPER_KEYS:
        raise InputError(["Ogiltig kopplad stödberäkning."])
    params = helper_parameters(kind, values)
    return helper_formula(kind, {k: sample(p, rng, n) for k, p in params.items()})


def derived_parameter(kind, v):
    params = helper_parameters(kind, v)
    lo = {k: p["high"] if "speed" in k else p["low"] for k, p in params.items()}
    hi = {k: p["low"] if "speed" in k else p["high"] for k, p in params.items()}
    mode = {k: p["mode"] for k, p in params.items()}
    return {
        "low": helper_formula(kind, lo),
        "mode": helper_formula(kind, mode),
        "high": helper_formula(kind, hi),
        "derived": {"kind": kind, "values": params},
    }


def calculate_helper(kind, v, settings):
    if not isinstance(v, dict) or not isinstance(settings, dict):
        raise InputError(["Ogiltiga indata till beräkningshjälpen."])
    if kind in HELPER_KEYS and any(isinstance(x, dict) for x in v.values()):
        parameter = derived_parameter(kind, v)
        draws = sample_derived(
            parameter["derived"],
            np.random.default_rng(settings.get("seed", 20260917)),
            1000,
        )
        key = "construction_co2" if kind == "climate" else "traffic"
        result = {
            "distribution": summary(draws),
            "unit": "kg CO₂e" if kind == "climate" else "kr",
            "apply": {key: parameter},
            "note": "De underliggande PERT-fördelningarna sparas och samplas direkt i huvudberäkningen. Resultatet görs inte om till en ny PERT-fördelning. Ändring av det överförda värdets min/trolig/max bryter kopplingen.",
        }
        if kind == "climate":
            carbon = carbon_value(settings, settings.get("start", 2019))
            if not finite(carbon) or carbon < 0:
                raise InputError(["Ange koldioxidvärdering i nuläget först."])
            result.update(emissions=parameter["mode"], cost=parameter["mode"] * carbon)
        else:
            result["cost"] = parameter["mode"]
        return result

    def number(key, minimum=0, maximum=1e15):
        value = v.get(key)
        if not finite(value) or not minimum <= value <= maximum:
            raise InputError([f"{key}: ange ett värde mellan {minimum} och {maximum}."])
        return value

    if kind == "climate":
        kg = number("trenchless_length") * number("trenchless_factor") + number(
            "trench_length"
        ) * number("trench_factor")
        carbon = carbon_value(settings, settings.get("start", 2019))
        if not finite(carbon) or carbon < 0:
            raise InputError(["Ange koldioxidvärdering i nuläget först."])
        return {
            "emissions": kg,
            "cost": kg * carbon,
            "unit": "kg CO₂e",
            "apply": {"construction_co2": kg},
            "note": "Utsläpp förs över i kg. Omräkning till kronor sker i beräkningsmotorn.",
        }
    if kind == "traffic":
        days = number("trenchless_length") / number("trenchless_speed", 1e-9) + number(
            "trench_length"
        ) / number("trench_speed", 1e-9)
        cost = days * number("delay") * number("vehicles") * number("time_cost") / 3600
        return {
            "days": days,
            "cost": cost,
            "unit": "kr",
            "apply": {"traffic": cost},
            "note": "Fast beräkning. Osäkerhetsintervall kan anges efter överföring.",
        }
    if kind == "flood":
        times = v.get("times")
        counts = v.get("counts")
        if (
            not isinstance(times, list)
            or not isinstance(counts, list)
            or len(times) != len(counts)
            or len(times) < 2
            or len(times) > 100
        ):
            raise InputError(
                ["Återkomsttider och skadeantal måste ha samma antal punkter (2–100)."]
            )
        pairs = [(t, c) for t, c in zip(times, counts) if t is not None or c is not None]
        if len(pairs) < 2:
            raise InputError(["Fyll i minst två kompletta rader med återkomsttid och antal översvämningar."])
        if any(t is None or c is None for t, c in pairs):
            raise InputError(["Fyll i båda fälten på varje använd rad, eller lämna hela raden tom."])
        if not all(finite(t) and t > 0 and finite(c) and c >= 0 for t, c in pairs):
            raise InputError(["Återkomsttid ska vara större än noll och antal översvämningar minst noll."])
        pairs.sort(key=lambda pair: pair[0])
        times, counts = map(list, zip(*pairs))
        if (
            not all(finite(t) and t > 0 for t in times)
            or not all(finite(c) and c >= 0 for c in counts)
            or any(b <= a for a, b in zip(times, times[1:]))
            or any(b < a for a, b in zip(counts, counts[1:]))
        ):
            raise InputError(
                ["Återkomsttider ska stiga och skadeantal får inte minska."]
            )
        expected = counts[0] / times[0] + sum(
            (counts[i] - counts[i - 1]) * (1 / times[i] + 1 / times[i - 1]) / 2
            for i in range(1, len(times))
        )
        return {
            "expected": expected,
            "unit": "st/år",
            "apply": {"floods": expected},
            "note": f"Styckvis integration över årlig sannolikhet (1/återkomsttid). Bortom {times[-1]:g}-årsregnet antas samma antal översvämningar ({counts[-1]:g}); större regn kan därför underskattas. Före första punkten används grundfilens antagande.",
        }
    if kind == "arv":
        from .arv import ARV_KEYS, arv_values, arv_parameter
        values, annual_factor = arv_values(v, settings)
        metrics = {key: dict(zip(["p05", "p50", "p95"], map(float, values[:, i])))
                   for i, key in enumerate(ARV_KEYS)}
        return {
            "metrics": metrics, "unit": "kr/m³", "annual_factor": annual_factor,
            "apply": {k: arv_parameter(v, settings, k) for k in ARV_KEYS[1:]},
            "note": "ARV: rekonstruerad modell, ej slutverifierad mot Excel. P05/P50/P95 visar percentiler. Gammafördelningen följer med till huvudberäkningen; percentilerna är inte absoluta gränser. Under 30/över 70 % används ändpunkten. Avsedd för små marginalförändringar.",
        }
    raise InputError(["Okänd beräkningshjälp."])
