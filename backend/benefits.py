"""Actor allocation of additive expected benefits; never sum marginal medians."""
import math

ACTORS = {"utility": "VA-huvudman", "society": "Övriga samhället"}
DEFAULT_SHARES = {
    "treatment": 100, "treatment_co2": 0, "pumping": 100, "pumping_co2": 0,
    "flood_damage": 50, "flood_social": 0, "overflow_internal": 100,
    "overflow_external": 0, "arv": 100, "renewal": 100, "other": 100,
    "other_benefit": 0,
}
DESCRIPTIONS = {
    "treatment": "Minskade kostnader för drift och underhåll vid rening av tillskottsvatten.",
    "treatment_co2": "Samhällets nytta av minskad klimatpåverkan från rening.",
    "pumping": "VA-huvudmannens minskade kostnader för pumpning.",
    "pumping_co2": "Samhällets nytta av minskad klimatpåverkan från pumpning.",
    "flood_damage": "Undvikna fysiska skador. Grundfördelning 50 % VA-huvudman och 50 % övriga samhället, inklusive fastighetsägare.",
    "flood_social": "Minskat lidande och övriga konsekvenser för drabbade vid översvämning.",
    "overflow_internal": "Minskat behov av dagvattenrening när bräddningen minskar.",
    "overflow_external": "Värderas utifrån samhällets betalningsvilja för minskad påverkan på vattenmiljön.",
    "arv": "Minskat investeringsbehov i reningsverket till följd av minskat tillskottsvatten.",
    "renewal": "Minskat förnyelsebehov. Fördelas till VA-huvudman som redigerbart grundantagande.",
    "other": "Minskade övriga löpande kostnader. Fördelas till VA-huvudman som redigerbart grundantagande.",
    "other_benefit": "Övriga nyttor. Fördelas till övriga samhället som redigerbart grundantagande.",
}


def allocation(values=None):
    if values is None:
        return dict(DEFAULT_SHARES)
    if not isinstance(values, dict) or set(values) - DEFAULT_SHARES.keys():
        raise ValueError("Ogiltig aktörsindelning.")
    if any(type(v) not in (int, float) or not math.isfinite(v) or not 0 <= v <= 100 for v in values.values()):
        raise ValueError("VA-huvudmannens andel ska vara 0–100 %.")
    return {**DEFAULT_SHARES, **values}


def distribution(means, shares=None):
    shares = allocation(shares)
    rows = [{"key": key, "total": value, "utility": value * shares[key] / 100,
             "society": value * (1 - shares[key] / 100), "utility_share": shares[key]}
            for key, value in means.items()]
    return {"statistic": "mean", "categories": rows,
            "total": sum(x["total"] for x in rows),
            "actors": {actor: sum(x[actor] for x in rows) for actor in ACTORS}}
