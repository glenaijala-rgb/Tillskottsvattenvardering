"""Read-only exports of an immutable saved calculation and its exact input revision."""
from datetime import datetime
from io import BytesIO
from pathlib import Path
from xml.sax.saxutils import escape
from zoneinfo import ZoneInfo
import json

from .catalog import BASE, ALT, CATEGORIES
from .carbon import ASEK, carbon_schedule
from .benefits import distribution, DESCRIPTIONS

APP_VERSION = (Path(__file__).resolve().parents[1] / "VERSION").read_text().strip()
PERCENTILES = ("p05", "p25", "p50", "p75", "p95")
GREEN, INK, GREY, PALE, GOLD = "205348", "243B34", "64736A", "F0F5EF", "B18438"


def fmt(value, digits=0):
    if value is None:
        return "–"
    return f"{value:,.{digits}f}".replace(",", " ").replace(".", ",")


def stamp(value):
    return datetime.fromisoformat(value.replace("Z", "+00:00")).astimezone(ZoneInfo("Europe/Stockholm")).strftime("%Y-%m-%d %H:%M")


def excluded(project, key, item, group, baseline=False):
    inherited = key in ("flood_reduction", "overflow_reduction") and (
        "Källaröversvämningar" if key == "flood_reduction" else "Bräddning"
    ) in project.get("excluded_groups", [])
    return item.get("excluded", False) or inherited or (baseline and group in project.get("excluded_groups", []))


def parameter_rows(project):
    groups = [("Nuläge", project["baseline"], BASE, True, True)] + [
        (f"Åtgärd {i+1} · {a['name']}", a["params"], ALT, False, a["active"]) for i,a in enumerate(project["alternatives"])
    ]
    for name, params, catalog, base, active in groups:
        for key, label, unit, group, _ in catalog:
            item = params[key]
            state = "Inaktiv åtgärd" if not active else "Inte aktuellt" if excluded(project, key, item, group, base) else "Ingår"
            kind = "P05 / P50 / P95 (gamma)" if item.get("derived", {}).get("kind") == "arv" else "Min / mest troligt / max"
            yield [name, group, key, label, unit, item.get("low"), item.get("mode"), item.get("high"), state, kind, item.get("source", ""), item.get("note", "")]


def flatten(value, prefix=""):
    """Lossless typed leaves, including empty containers and explicit nulls."""
    if isinstance(value, dict) and value:
        for key, child in value.items():
            yield from flatten(child, prefix + "/" + str(key).replace("~", "~0").replace("/", "~1"))
    elif isinstance(value, list) and value:
        for index, child in enumerate(value):
            yield from flatten(child, prefix + "/" + str(index))
    else:
        kind = "null" if value is None else "object" if isinstance(value, dict) else "array" if isinstance(value, list) else "boolean" if isinstance(value, bool) else "number" if isinstance(value, (int, float)) else "string"
        yield prefix, kind, json.dumps(value, ensure_ascii=False) if isinstance(value, (list, dict)) else value


def excel_report(run):
    from openpyxl import Workbook
    from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
    from openpyxl.chart import BarChart, Reference
    from openpyxl.workbook.properties import CalcProperties
    from openpyxl.utils import get_column_letter

    project, result = run["input"], run["result"]
    workbook = Workbook()
    workbook.remove(workbook.active)
    workbook.calculation = CalcProperties(calcMode="auto", fullCalcOnLoad=True)
    workbook.properties.title = project["name"]
    workbook.properties.subject = "Tillskottsvattenvärdering - komplett beräkningsunderlag"
    workbook.properties.creator = "Tillskottsvattenvärdering " + APP_VERSION

    def sheet(name, title, headers, rows, widths=None):
        ws = workbook.create_sheet(name)
        ws.sheet_view.showGridLines = False
        ws.column_dimensions["A"].width = 2
        ws.cell(2, 2, title).font = Font(name="Calibri", size=14, bold=True, color=GREEN)
        ws.cell(3, 2, name).font = Font(name="Calibri", size=10, color=GREY)
        ws.cell(4, 2, f"{project['name']} | revision {run['revision']} | {stamp(run['created'])}").font = Font(name="Calibri", size=10, color=GREY)
        for row_index in (2, 3, 4):
            ws.cell(row_index, 2).data_type = "s"
        for col, header in enumerate(headers, 2):
            cell = ws.cell(6, col, header)
            cell.font = Font(name="Calibri", size=10, bold=True, color="FFFFFF")
            cell.fill = PatternFill("solid", fgColor=GREEN)
            cell.alignment = Alignment(vertical="center", wrap_text=True)
            ws.column_dimensions[get_column_letter(col)].width = (widths or {}).get(col - 2, 24)
            ws.cell(2, col).border = Border(bottom=Side(style="thin", color=GREEN))
        ws.row_dimensions[6].height = 30
        for row_index, row in enumerate(rows, 7):
            max_lines = 1
            for col, value in enumerate(row, 2):
                cell = ws.cell(row_index, col, value)
                # All user strings are literal; never execute spreadsheet formulas.
                if isinstance(value, str):
                    cell.data_type = "s"
                    width = ws.column_dimensions[get_column_letter(col)].width
                    max_lines = max(max_lines, sum(max(1, int(len(line) / max(10, width - 2)) + 1) for line in value.splitlines()) or 1)
                cell.font = Font(name="Calibri", size=10, color=INK)
                cell.alignment = Alignment(vertical="center", wrap_text=True)
                if isinstance(value, (int, float)) and not isinstance(value, bool):
                    cell.number_format = '#,##0.00;[Red]-#,##0.00;0'
                    if headers[col-2] in ("År", "Byggstart", "Färdigställande", "Nr", "Delnummer"):
                        cell.number_format = "0"
                if row_index % 2:
                    cell.fill = PatternFill("solid", fgColor=PALE)
            ws.row_dimensions[row_index].height = min(409, max(16, 14 * max_lines + 4))
        ws.freeze_panes = "C7"
        ws.auto_filter.ref = f"B6:{get_column_letter(len(headers)+1)}{max(6, ws.max_row)}"
        ws.sheet_properties.pageSetUpPr.fitToPage = True
        ws.page_setup.orientation = "landscape"
        ws.page_setup.paperSize = ws.PAPERSIZE_A4
        ws.page_setup.fitToWidth = 1
        ws.page_setup.fitToHeight = 0
        ws.print_title_rows = "1:6"
        ws.oddFooter.center.text = "Sida &P av &N"
        return ws

    summary = sheet("Sammanfattning", "Åtgärdernas samhällsekonomiska resultat",
        ["Åtgärd", "NNV P05, kr", "NNV P50, kr", "NNV P95, kr", "Nyttor P50, kr", "Kostnader P50, kr", "Sannolikhet för positivt nettonuvärde", "Annuitet P50, kr/år"],
        [[a["name"], a["npv"]["p05"], a["npv"]["p50"], a["npv"]["p95"], a["benefits"]["p50"], a["costs"]["p50"], a["probability_positive"], a["annuity"]["p50"]] for a in result["alternatives"]], {0:34})
    for row in range(7, summary.max_row + 1):
        summary.cell(row, 8).number_format = "0.0%"
    chart = BarChart()
    chart.title = "Nettonuvärde, median (P50)"
    chart.y_axis.title = "Kronor"
    chart.add_data(Reference(summary, min_col=4, min_row=6, max_row=summary.max_row), titles_from_data=True)
    chart.set_categories(Reference(summary, min_col=2, min_row=7, max_row=summary.max_row))
    chart.legend = None
    chart.width, chart.height = 24, 11
    summary.add_chart(chart, f"B{max(13, summary.max_row+3)}")
    metadata = [["Projektnamn", project["name"]], ["Ansvarig person", project.get("responsible", "")], ["Beskrivning", project.get("notes", "")], ["Rapportversion", APP_VERSION], ["Beräkningsversion", result["version"]], ["Projektrevision", run["revision"]], ["Beräknad", stamp(run["created"])], ["Körnings-ID", run["id"]], ["Indata SHA-256", result["input_hash"]], ["Koldioxidmetod", "ASEK 8.1 (2019 års penningvärde)" if project["analysis"].get("carbon_asek") else "Manuellt fast värde"], ["Metod", result["method_note"]], ["Verifieringsstatus", result["validation_note"]]]
    setting_labels = {"start":"Startår", "end":"Slutår", "rate":"Diskonteringsränta, %", "carbon_asek":"Använd ASEK 8.1", "carbon":"Sparat manuellt koldioxidvärde, kr/kg CO2e (används endast i manuellt läge)", "seed":"Slumpfrö", "iterations":"Antal simuleringar"}
    metadata += [[setting_labels.get(key,key), "Ja" if value is True else "Nej" if value is False else value] for key, value in project["analysis"].items()]
    metadata += [["Andel mindre byggnader, %", project["small_share"]], ["Bortvalda områden", ", ".join(project.get("excluded_groups", []))]]
    project_sheet = sheet("Projekt", "Projekt och beräkningsförutsättningar", ["Uppgift", "Värde"], metadata, {0:42,1:100})
    for row in project_sheet.iter_rows(min_row=7,min_col=2,max_col=3):
        if row[0].value in ("Startår", "Slutår", "Slumpfrö", "Antal simuleringar", "Projektrevision"):
            row[1].number_format = "0"
    rows = list(parameter_rows(project))
    headers = ["Nuläge / åtgärd", "Område", "Parameternyckel", "Parameter", "Enhet", "Min / P05", "Trolig / P50", "Max / P95", "Status", "Intervalltyp", "Källa", "Kommentar"]
    widths = {0:25,1:24,2:24,3:46,4:15,5:18,6:18,7:18,8:20,9:28,10:65,11:85}
    sheet("Nuläge", "Samtliga nulägesuppgifter", headers, [r for r in rows if r[0] == "Nuläge"], widths)
    sheet("Parametrar åtgärder", "Samtliga åtgärdsuppgifter, även inaktiva", headers, [r for r in rows if r[0] != "Nuläge"], widths)
    sheet("Åtgärder", "Genomförande och fördelning av minskat vatten", ["ID", "Namn", "Aktiv", "Byggstart", "Färdigställande", "Grundvatten, %", "Trög regnpåverkan, %", "Snabb regnpåverkan, %"],
        [[a["id"], a["name"], a["active"], a["start"], a["end"], *a["shares"]] for a in project["alternatives"]], {1:35})
    annual = []
    for a in result["alternatives"]:
        for row in a["annual"]:
            for key, label in [("benefit", "Nyttor"), ("cost", "Kostnader"), ("net", "Netto"), ("discounted_net", "Diskonterat netto")]:
                annual.append([a["name"], row["year"], label, "kr", *[row[key][p] for p in PERCENTILES]])
    sheet("Årsresultat", "Årsvisa resultat och samtliga percentiler", ["Åtgärd", "År", "Resultat", "Enhet", *[p.upper() for p in PERCENTILES]], annual, {0:35,2:28})
    categories = []
    for key, stats in result["baseline"].items():
        categories.append(["Nuläge", "Årlig kostnad vid referensåret", CATEGORIES.get(key,key), "kr/år", *[stats[p] for p in PERCENTILES]])
    for a in result["alternatives"]:
        for name in ("npv", "annuity", "benefits", "costs"):
            categories.append([a["name"], name, "Totalt", "kr/år" if name=="annuity" else "kr", *[a[name][p] for p in PERCENTILES]])
        for name in ("after", "annual_benefits", "annual_costs", "construction", "pv_benefit_categories", "pv_cost_categories"):
            for key, stats in a[name].items():
                categories.append([a["name"], name, CATEGORIES.get(key,key), "kr/år" if name in ("after","annual_benefits","annual_costs") else "kr", *[stats[p] for p in PERCENTILES]])
    sheet("Resultatposter", "Resultat per post med full numerisk precision", ["Nuläge / åtgärd", "Resultatgrupp", "Post", "Enhet", *[p.upper() for p in PERCENTILES]], categories, {0:30,1:35,2:42})
    helper_rows = [[i+1, h.get("kind"), h.get("target"), path, kind, value] for i,h in enumerate(project.get("helpers",[])) for path,kind,value in flatten(h)]
    sheet("Beräkningsstöd", "Alla sparade stödberäkningar och underlag", ["Nr", "Stöd", "Mål", "Dataväg", "Datatyp", "Värde"], helper_rows, {3:65,5:95})
    schedule = result.get("carbon_schedule") or carbon_schedule(project["analysis"])
    sheet("Koldioxidvärdering", "Koldioxidvärdering per utsläppsår", ["År", "kr/kg CO2e", "Metod / prisnivå"], [[r["year"],r["value"],"ASEK 8.1 / 2019" if project["analysis"].get("carbon_asek") else "Manuellt värde"] for r in schedule], {2:45})
    sources = sheet("Källor", "Källor och metodnoteringar", ["Källa", "Uppgift"], [["ASEK 8.1, tabell 14.1", ASEK["source"]], ["Tabellens tidsgräns", ASEK["extension"]], ["ARV", "Gammafördelningen bevaras för kopplade värden. P05/P95 är percentiler, inte absoluta gränser."], ["Årliga tabeller", "Referensårets priser används i sammanställningarna för årliga poster. Årsresultaten och nuvärdena använder respektive års koldioxidvärde."], ["Exportens omfattning", "Samtliga lagrade projektdata och beräknade resultat från den valda körningen. Enskilda Monte Carlo-dragningar lagras inte av programmet."], ["Rådata", "JSON Pointer i Dataväg, med typ och delnummer. Långa strängar delas i delar om högst 30 000 tecken."], ["Verifiering", result["validation_note"]]], {0:32,1:110})
    sources["C7"].hyperlink = ASEK["source"]
    sources["C7"].font = Font(name="Calibri", size=10, underline="single", color="0563C1")
    # This preserves every stored value, including recipes, IDs, hidden legacy data,
    # inactive alternatives, metadata and source notes not represented in summary sheets.
    raw = []
    for path, kind, value in flatten(run):
        parts = [value[i:i+30000] for i in range(0,len(value),30000)] if isinstance(value,str) and value else [value]
        raw.extend([path,kind,i+1,part] for i,part in enumerate(parts))
    sheet("Alla sparade data", "Fullständigt underlag för spårbarhet", ["Dataväg (JSON Pointer)", "Datatyp", "Delnummer", "Värde"], raw, {0:80,1:15,2:15,3:110})
    workbook.active = 0
    output = BytesIO()
    workbook.save(output)
    return output.getvalue()


def pdf_report(run):
    from reportlab.lib import colors
    from reportlab.lib.enums import TA_LEFT, TA_RIGHT
    from reportlab.lib.pagesizes import A4
    from reportlab.lib.styles import ParagraphStyle
    from reportlab.lib.units import mm
    from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak, KeepTogether
    from reportlab.graphics.shapes import Drawing, Line, Circle, String, Rect, PolyLine

    def hex_color(value):
        return colors.HexColor("#" + value)

    project, result = run["input"], run["result"]
    width = 174 * mm
    palette = [hex_color(c) for c in (GREEN,GOLD,"667FA0")]
    styles = {
        "body": ParagraphStyle("body", fontName="Helvetica", fontSize=10, leading=15, textColor=hex_color(INK), spaceAfter=9),
        "small": ParagraphStyle("small", fontName="Helvetica", fontSize=8, leading=11, textColor=hex_color(GREY), spaceAfter=7),
        "h1": ParagraphStyle("h1", fontName="Helvetica-Bold", fontSize=25, leading=30, textColor=hex_color(GREEN), spaceAfter=16, keepWithNext=True),
        "h2": ParagraphStyle("h2", fontName="Helvetica-Bold", fontSize=16, leading=21, textColor=hex_color(GREEN), spaceBefore=13, spaceAfter=10, keepWithNext=True),
        "cover": ParagraphStyle("cover", fontName="Helvetica-Bold", fontSize=32, leading=39, textColor=hex_color(GREEN), spaceAfter=22),
        "cell": ParagraphStyle("cell", fontName="Helvetica", fontSize=8, leading=11, textColor=hex_color(INK)),
        "head": ParagraphStyle("head", fontName="Helvetica-Bold", fontSize=8, leading=11, textColor=colors.white),
    }

    def text(value):
        return str(value).replace("CO₂", "CO2").replace("–", "-").replace("—", "-").replace("\u2011", "-").replace("✓", "Ja")

    def para(value, style="body"):
        return Paragraph(escape(text(value)).replace("\n", "<br/>"), styles[style])

    def table(headers, rows, widths, compact=False):
        values = [[para(h,"head") for h in headers]] + [[para(c,"cell") for c in row] for row in rows]
        obj = Table(values, colWidths=widths, repeatRows=1, hAlign="LEFT")
        obj.setStyle(TableStyle([
            ("BACKGROUND", (0,0), (-1,0), hex_color(GREEN)),
            ("ROWBACKGROUNDS", (0,1), (-1,-1), [colors.white,hex_color(PALE)]),
            ("VALIGN", (0,0), (-1,-1), "TOP"),
            ("LEFTPADDING", (0,0), (-1,-1), 8), ("RIGHTPADDING", (0,0), (-1,-1), 8),
            ("TOPPADDING", (0,0), (-1,-1), 4 if compact else 8), ("BOTTOMPADDING", (0,0), (-1,-1), 4 if compact else 8),
            ("LINEBELOW", (0,-1), (-1,-1), .5, hex_color("D6E0D7")),
        ]))
        return obj

    def interval_chart():
        alts = result["alternatives"]
        d = Drawing(width, 70 + 65 * len(alts))
        lo = min(0, min(a["npv"]["p05"] for a in alts))
        hi = max(0, max(a["npv"]["p95"] for a in alts))
        extent = hi-lo or 1
        lo -= extent*.08
        hi += extent*.08
        x = lambda v: 20 + (v-lo)/(hi-lo)*(width-40)
        d.add(Line(x(0),25,x(0),d.height-10,strokeColor=hex_color("BBC9BE"),strokeDashArray=[3,3]))
        for i,a in enumerate(alts):
            y=d.height-38-i*65
            label = text(a["name"])
            if len(label)>65: label=label[:62]+"..."
            d.add(String(20,y+19,label,fontName="Helvetica-Bold",fontSize=9,fillColor=palette[i%3]))
            st=a["npv"]
            d.add(Line(x(st["p05"]),y,x(st["p95"]),y,strokeColor=palette[i%3],strokeWidth=4))
            d.add(Circle(x(st["p50"]),y,5,fillColor=palette[i%3],strokeColor=colors.white))
            d.add(String(20,y-18,f"P05 {fmt(st['p05'])}   |   P50 {fmt(st['p50'])}   |   P95 {fmt(st['p95'])} kr",fontSize=8,fillColor=hex_color(GREY)))
        d.add(String(20,5,"Linje: P05-P95. Punkt: median (P50). Lodrät linje: noll kronor.",fontSize=8,fillColor=hex_color(GREY)))
        return d

    def annual_chart(a, color):
        rows=a["annual"]
        d=Drawing(width,175)
        vals=[row["discounted_net"]["p50"] for row in rows]
        lo,hi=min(0,min(vals)),max(0,max(vals))
        extent=hi-lo or 1
        y=lambda v: 28+(v-lo)/extent*112
        x=lambda i: 55+i/max(1,len(rows)-1)*(width-70)
        for j in range(3):
            value=lo+extent*j/2
            d.add(Line(55,y(value),width-15,y(value),strokeColor=hex_color("DFE7DE")))
            d.add(String(49,y(value)-3,fmt(value/1000,1),textAnchor="end",fontSize=7,fillColor=hex_color(GREY)))
        d.add(PolyLine([coord for i,v in enumerate(vals) for coord in (x(i),y(v))],strokeColor=color,strokeWidth=2))
        d.add(String(0,157,"Diskonterat årsnetto, P50 (tkr)",fontSize=9,fillColor=hex_color(INK)))
        for i in sorted(set([0,len(rows)//2,len(rows)-1])):
            d.add(String(x(i),10,str(rows[i]["year"]),textAnchor="middle",fontSize=8,fillColor=hex_color(GREY)))
        return d

    def benefit_chart(data):
        rows = [r for r in data["categories"] if r["total"]]
        maximum = max([r["total"] for r in rows] + [1])
        d = Drawing(width, 70 + 37 * len(rows))
        blue, green = hex_color("426C9C"), hex_color("4B927C")
        for i, (actor, label, color) in enumerate((("utility", "VA-huvudman", blue), ("society", "Övriga samhället", green))):
            d.add(Rect(i * width / 2, d.height - 15, 8, 8, fillColor=color, strokeColor=None))
            d.add(String(i * width / 2 + 13, d.height - 14, label, fontSize=9, fillColor=hex_color(INK)))
            d.add(String(i * width / 2, d.height - 32, fmt(data["actors"][actor]) + " kr", fontName="Helvetica-Bold", fontSize=12, fillColor=hex_color(INK)))
        for i, row in enumerate(rows):
            y = d.height - 62 - i * 37
            d.add(String(0, y + 8, text(CATEGORIES[row["key"]]), fontSize=8, fillColor=hex_color(INK)))
            d.add(String(width, y + 8, fmt(row["total"]) + " kr", textAnchor="end", fontSize=8, fillColor=hex_color(INK)))
            a, b = row["utility"] / maximum * width, row["society"] / maximum * width
            d.add(Rect(0, y - 5, a, 8, fillColor=blue, strokeColor=None))
            d.add(Rect(a, y - 5, b, 8, fillColor=green, strokeColor=None))
        return d

    def decorate(canvas, doc):
        canvas.saveState()
        w,h=A4
        canvas.setFillColor(hex_color(GREEN))
        canvas.rect(0,h-8*mm,w,8*mm,fill=1,stroke=0)
        canvas.setFont("Helvetica-Bold",8)
        canvas.setFillColor(hex_color(GREY))
        canvas.drawString(18*mm,h-16*mm,"TILLSKOTTSVATTEN / VÄRDERING")
        canvas.setStrokeColor(hex_color("D7E1D8"))
        canvas.line(18*mm,16*mm,w-18*mm,16*mm)
        canvas.setFont("Helvetica",8)
        canvas.drawString(18*mm,11*mm,f"Rapport v{APP_VERSION} | Revision {run['revision']} | {stamp(run['created'])}")
        canvas.drawRightString(w-18*mm,11*mm,f"Sida {doc.page}")
        canvas.restoreState()

    story=[]
    story += [Spacer(1,26*mm),para("SAMHÄLLSEKONOMISKT BESLUTSUNDERLAG","small"),para(project["name"],"cover"),
        para("Känslighetsrapport – åtgärder mot tillskottsvatten" if run.get("sensitivity") else "Värdering av åtgärder mot tillskottsvatten","h2"),
        para(f"Analysperiod {project['analysis']['start']}-{project['analysis']['end']}  |  Diskonteringsränta {fmt(project['analysis']['rate'],1)} %"),
        Spacer(1,12*mm)]
    if project.get("responsible"):
        story.append(para("Ansvarig person: " + project["responsible"]))
    if project.get("notes"):
        story += [para(project["notes"]),Spacer(1,8*mm)]
    story += [table(["I rapporten", "Underlag"], [["Resultat och jämförelse",f"{len(result['alternatives'])} aktiva åtgärdsalternativ"],["Osäkerhet",f"{result['iterations']:,} simuleringar, P05-P95".replace(","," ")],["Beräknad",stamp(run["created"])],["Version",f"Program {APP_VERSION} | beräkningsmotor {result['version']}"]],[width*.45,width*.55]),
        Spacer(1,13*mm),para("Rapporten återger den valda sparade körningen. Beloppen jämför åtgärderna med att behålla nuläget. Alla antaganden behöver bedömas för projektets förutsättningar.","small"),PageBreak()]
    if run.get("sensitivity"):
        sensitivity = run["sensitivity"]
        base = sensitivity["base"]
        story += [para("Känslighetsanalys","h1"), para(f"Grundberäkning {stamp(base['created'])}, revision {base['revision']}. Grundens analysperiod: {base['input']['analysis']['start']}-{base['input']['analysis']['end']}, ränta {fmt(base['input']['analysis']['rate'],1)} %. Ny period: {project['analysis']['start']}-{project['analysis']['end']}, ränta {fmt(project['analysis']['rate'],1)} %."),
                  para("Belopp: nuvärden, median P50. Samma slumpfrö och antal simuleringar används. Effekter och investering ändras för vald åtgärd, övriga reglage gäller hela analysen.","small")]
        for a in result["alternatives"]:
            old = next(x for x in base["result"]["alternatives"] if x["id"] == a["id"])
            rows = []
            for key, label in (("costs", "Total kostnad"), ("benefits", "Total nytta"), ("npv", "Totalt nettonuvärde"), ("probability_positive", "Sannolikhet för positivt nettonuvärde")):
                probability = key == "probability_positive"
                x, y = (old[key] * 100, a[key] * 100) if probability else (old[key]["p50"], a[key]["p50"])
                unit = " %" if probability else " kr"
                rows.append([label, fmt(x,1 if probability else 0)+unit, fmt(y,1 if probability else 0)+unit, fmt(y-x,1 if probability else 0)+(" procentenheter" if probability else " kr")])
            story += [para(a["name"],"h2"), table(["Resultatmått","Ursprung","Ditt test","Skillnad"], rows, [width*.34,width*.22,width*.22,width*.22])]
        story += [PageBreak(),para("Ändrade parametrar","h1"),para(next(a['name'] for a in project['alternatives'] if a['id']==sensitivity['config']['alternative_id']),"h2"),
                  table(["Parameter","Ursprung","Ditt test"],[[p["label"] + (" (ändrad)" if p["original"] != p["value"] else ""),fmt(p["original"],2)+" "+p["unit"],fmt(p["value"],2)+" "+p["unit"]] for p in sensitivity["parameters"]],[width*.43,width*.285,width*.285]),
                  para("Reglagen för effekt och investering skalar hela respektive osäkerhetsintervall. I ASEK-läget skalas hela årskurvan utifrån det angivna värdet i startåret. Grundberäkningen är oförändrad.","small"),PageBreak()]
    story += [para("Resultaten i överblick","h1"),para("Nettonuvärdet visar skillnaden mellan nyttor och kostnader under hela analysperioden, omräknad till analysens startår. Ett positivt värde innebär att de beräknade nyttorna överstiger kostnaderna."),
        table(["Åtgärd","NNV P50, kr","P05-P95, kr","Sannolikhet för positivt nettonuvärde"],[[a["name"],fmt(a["npv"]["p50"]),f"{fmt(a['npv']['p05'])} till {fmt(a['npv']['p95'])}",fmt(a["probability_positive"]*100,1)+" %"] for a in result["alternatives"]],[width*.29,width*.21,width*.30,width*.20]),
        Spacer(1,10*mm),interval_chart(),para("Så läser du osäkerheten","h2"),para("P50 är medianen: hälften av de simulerade resultaten ligger under och hälften över. P05-P95 omfattar de mittersta 90 procenten av modellens simulerade utfall. Intervallet beskriver angivna antaganden och är ingen garanti för verkligt utfall."),
        para(result["validation_note"],"small")]
    for index,a in enumerate(result["alternatives"]):
        story += [PageBreak(),para(a["name"],"h1"),para(f"Nettonuvärde, median: {fmt(a['npv']['p50'])} kr. Annuitet, median: {fmt(a['annuity']['p50'])} kr/år."),
            table(["Sammanställning, nuvärde","P05, kr","P50, kr","P95, kr"],[[label,*[fmt(a[key][p]) for p in ("p05","p50","p95")]] for key,label in [("benefits","Nyttor"),("costs","Kostnader"),("npv","Nettonuvärde")]],[width*.4,width*.2,width*.2,width*.2],compact=True),
            Spacer(1,8*mm),annual_chart(a,palette[index%3]),para("Vad bidrar till resultatet?","h2")]
        rows=[]
        for key in CATEGORIES:
            benefit=a["pv_benefit_categories"].get(key,{}).get("p50",0)
            cost=a["pv_cost_categories"].get(key,{}).get("p50",0)
            if benefit or cost:
                rows.append([CATEGORIES[key],fmt(benefit),fmt(cost)])
        story += [table(["Post","Nyttor P50, kr","Kostnader P50, kr"],rows or [["Inga beräknade belopp","0","0"]],[width*.52,width*.24,width*.24],compact=True),
            Spacer(1,4*mm),para("Posternas medianer kan inte alltid summeras till totalens median. Totala nyttor, kostnader och nettonuvärde beräknas för varje simulering före sammanställning.","small")]
        if a.get("benefit_distribution"):
            shares = run.get("presentation_allocation", project.get("benefit_allocation"))
            data = distribution({row["key"]: row["total"] for row in a["benefit_distribution"]["categories"]}, shares)
            data["categories"].sort(key=lambda row: row["total"], reverse=True)
            story += [PageBreak(),para("Nyttornas fördelning","h1"),para(a["name"],"h2"),
                      para("Förväntade nuvärden (medelvärden). Delarna summerar till den förväntade totalnyttan. Dessa värden kan skilja sig från medianen P50 i resultatöversikten.","small"),benefit_chart(data),
                      para(f"Förväntad total nytta: {fmt(data['total'],2)} kr."),PageBreak(),para("Nyttornas fördelning – belopp","h1"),para(a["name"],"h2"),
                      table(["Nyttotyp","VA-huvudman, kr","Övriga samhället, kr"],[[CATEGORIES[r["key"]],fmt(r["utility"],2),fmt(r["society"],2)] for r in data["categories"] if r["total"]] or [["Inga nyttor","0","0"]],[width*.52,width*.24,width*.24],compact=True),
                      para("Fördelningen mellan aktörerna påverkar inte totalnyttan. Fastighetsägare och klimatnyttor ingår i Övriga samhället. Fysiska översvämningsskador fördelas enligt det sparade redovisningsvalet.","small")]
    story += [PageBreak(),para("Förutsättningar och metod","h1")]
    analysis=project["analysis"]
    method="ASEK 8.1, tabell 14.1. Årsspecifik värdering i 2019 års penningvärde." if analysis.get("carbon_asek") else f"Manuellt fast värde: {fmt(analysis['carbon'],2)} kr/kg CO2e."
    story += [table(["Förutsättning","Värde"],[["Analysperiod",f"{analysis['start']}-{analysis['end']}"],["Diskonteringsränta",fmt(analysis['rate'],1)+" %"],["Koldioxidvärdering",method],["Slumpfrö",str(result["seed"])],["Simuleringar",fmt(result["iterations"])],["Mindre byggnader",fmt(project["small_share"],1)+" %"]],[width*.35,width*.65])]
    if analysis.get("carbon_multiplier", 1) != 1:
        story += [para(f"Koldioxidkurvan multipliceras med {fmt(analysis['carbon_multiplier'],4)} i denna känslighetsanalys.")]
    if analysis.get("carbon_asek"):
        story += [para("ASEK är Trafikverkets analysmetod och samhällsekonomiska kalkylvärden för transportsektorn. Användningen här är ett antagande för VA-projektet. Övriga kostnader behöver anges i samma prisnivå. "+ASEK["extension"])]
    story += [para("Beräkningsregler","h2"),para(result["method_note"]),
        para("Reningsverkets marginalvärden","h2"),para("Marginalvärdena ska inte användas vid stora flödesförändringar, exempelvis när allt tillskottsvatten tas bort. ARV-metoden är ännu inte slutligt granskad. Kopplade ARV-värden behåller gammafördelningen i huvudberäkningen; P05 och P95 är percentiler och inte absoluta gränser."),
        para("Avgränsningar","h2")]
    omitted=[f"{r[0]}: {r[3]} (inte aktuellt)" for r in parameter_rows(project) if r[8]=="Inte aktuellt"]
    omitted += [f"Åtgärd {i+1} · {a['name']}: hela alternativet är inaktivt." for i,a in enumerate(project["alternatives"]) if not a["active"]]
    story += [para("\n".join(omitted) if omitted else "Inga poster har valts bort.")]
    for h in project.get("helpers",[]):
        if h.get("kind")=="flood":
            story += [para("Antagande för källaröversvämningar","h2"),para(h.get("result",{}).get("note","Se sparat stöd i Excel-exporten."))]
    story += [PageBreak(),para("Indata och källor","h1"),para("Alla projektdata, stödberäkningar och årsvisa resultat finns även i Excel-exporten. Tabellen visar de värden som hör till denna körning. Bortvalda poster framgår i metodavsnittet.","small")]
    input_rows=list(parameter_rows(project))
    for name in ["Nuläge"]+[f"Åtgärd {i+1} · {a['name']}" for i,a in enumerate(project["alternatives"]) if a["active"]]:
        rows=[r for r in input_rows if r[0]==name and r[8]=="Ingår"]
        story += [para(name,"h2"),table(["Parameter","Enhet","Min/P05","Trolig/P50","Max/P95"],[[r[3],r[4],fmt(r[5],2),fmt(r[6],2),fmt(r[7],2)] for r in rows],[width*.40,width*.13,width*.15,width*.17,width*.15])]
    story += [para("Källor och kommentarer","h2")]
    seen=set()
    for row in input_rows:
        source,note=row[10],row[11]
        if (source,note) in seen or not(source or note):
            continue
        seen.add((source,note))
        story.append(para(f"{row[3]}: {source}. {note}","small"))
    if analysis.get("carbon_asek"):
        story += [para("Trafikverket, ASEK 8.1 (2026-05-04), kalkylbilaga tabell 14.1.","small"),para(ASEK["source"],"small")]
    story += [para("Spårbarhet","h2"),para(f"Körning: {run['id']}\nIndata SHA-256: {result['input_hash']}\nBeräkningsmotor: {result['version']}. Slumptalsgenerator: {result['generator']}. Percentilmetod: {result['percentile_method']}.","small")]
    output=BytesIO()
    doc=SimpleDocTemplate(output,pagesize=A4,leftMargin=18*mm,rightMargin=18*mm,topMargin=25*mm,bottomMargin=24*mm,
        title=project["name"],author=project.get("responsible") or "Tillskottsvattenvärdering",subject="Samhällsekonomisk värderingsrapport")
    doc.build(story,onFirstPage=decorate,onLaterPages=decorate)
    return output.getvalue()
