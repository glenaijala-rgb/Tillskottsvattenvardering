import React, {
  useEffect,
  useState,
  createContext,
  useContext,
  useId,
  useRef,
} from "react";
import { createRoot } from "react-dom/client";
import "./style.css";
import "./workflow.css";
import { help } from "./help";
import { BenefitDistribution, Sensitivity } from "./analysis";

type P = {
  excluded?: boolean;
  low: number | null;
  mode: number | null;
  high: number | null;
  source: string;
  note: string;
  derived?: any;
};
type Field = [string, string, string, string, number];
type Alternative = {
  id: string;
  name: string;
  active: boolean;
  start: number;
  end: number;
  shares: number[];
  params: Record<string, P>;
};
type Project = {
  excluded_groups?: string[];
  name: string;
  area: string;
  responsible?: string;
  notes: string;
  analysis: {
    start: number;
    end: number;
    rate: number;
    carbon: number | null;
    carbon_asek?: boolean;
    seed: number;
    iterations: number;
  };
  small_share: number;
  baseline: Record<string, P>;
  alternatives: Alternative[];
  helpers: any[];
};
type Saved = { id: string; revision: number; archived: number; data: Project };
type Stats = {
  p05: number;
  p25: number;
  p50: number;
  p75: number;
  p95: number;
};
const fmt = (v: number, dec = 0) =>
  new Intl.NumberFormat("sv-SE", { maximumFractionDigits: dec }).format(v);
const parse = (text: string) =>
  text.trim() === "" ? null : Number(text.replace(/\s/g, "").replace(",", "."));
async function api(path: string, method = "GET", body?: unknown, rawJSON = false) {
  const r = await fetch("/api" + path, {
    method,
    headers: method === "GET" ? {} : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : rawJSON ? body as string : JSON.stringify(body),
  });
  const data = await r.json();
  if (!r.ok) {
    const error = new Error(
      Array.isArray(data.detail)
        ? data.detail
            .map((x: any) => (typeof x === "string" ? x : JSON.stringify(x)))
            .join("\n")
        : data.detail || "Något gick fel.",
    );
    Object.assign(error, { fields: data.fields || [] });
    throw error;
  }
  return data;
}
type FieldIssue = { path: string; message: string };
const IssueContext = createContext<FieldIssue[]>([]);
function effectIssues(project: Project | null): FieldIssue[] {
  if (!project) return [];
  const issues: FieldIssue[] = [];
  const finite = (v: unknown): v is number =>
    typeof v === "number" && Number.isFinite(v);
  const pairs = [
    ["volume", "volume_reduction", "tillskottsvatten", "m³/år", ""],
    [
      "floods",
      "flood_reduction",
      "källaröversvämningar",
      "st/år",
      "Källaröversvämningar",
    ],
    ["overflow", "overflow_reduction", "bräddning", "m³/år", "Bräddning"],
  ];
  project.alternatives.forEach((alt, index) => {
    if (!alt.active) return;
    pairs.forEach(([baseKey, key, label, unit, group]) => {
      const base = project.baseline[baseKey];
      const reduction = alt.params[key];
      if (
        !base ||
        !reduction ||
        reduction.excluded ||
        project.excluded_groups?.includes(group)
      )
        return;
      const limit = base.low ?? base.mode;
      const entered = reduction.high ?? reduction.mode;
      if (!finite(limit) || !finite(entered) || limit < 0 || entered <= limit)
        return;
      const uncertain =
        base.low != null ||
        base.high != null ||
        reduction.low != null ||
        reduction.high != null;
      const message = uncertain
        ? `Minskningen av ${label} är som högst ${fmt(entered, 10)} ${unit}, men nulägets lägsta värde är bara ${fmt(limit, 10)} ${unit}. Minskningens max får inte överstiga nulägets min; annars kan simuleringen ge ett negativt antal eller en negativ volym efter åtgärden.`
        : `Du anger en minskning av ${label} med ${fmt(entered, 10)} ${unit}, men i nuläget finns bara ${fmt(limit, 10)} ${unit}. Det går inte att ta bort mer än vad som finns idag.`;
      issues.push({ path: `alternatives.${index}.params.${key}`, message });
    });
  });
  return issues;
}
function FieldValidation({
  path,
  children,
}: {
  path?: string;
  children: React.ReactNode;
}) {
  const issues = useContext(IssueContext).filter((e) => e.path === path);
  const id = useId();
  const message = [...new Set(issues.map((e) => e.message))].join(" ");
  return (
    <div
      className={message ? "invalid-field" : "validated-field"}
      data-field-path={path}
      title={message || undefined}
    >
      {children}
      {message && (
        <p className="field-error" id={id}>
          {message}
        </p>
      )}
    </div>
  );
}
function FieldInfo({ label, helpKey }: { label: string; helpKey: string }) {
  const content = help[helpKey];
  if (!content) return null;
  return (
    <details className="field-info">
      <summary aria-label={"Information om " + label}>
        <span className="info-icon" aria-hidden="true">
          i
        </span>{" "}
        Information
      </summary>
      <p>{content[0]}</p>
      <p>{content[1]}</p>
    </details>
  );
}
function NumberField({
  label,
  shortLabel,
  value,
  onChange,
  unit,
  errorPath,
  helpKey,
  readOnly = false,
  invalid = false,
  grouped = !!unit?.includes("kr"),
  required = true,
  decimals,
  inputDecimals,
}: {
  label: string;
  shortLabel?: string;
  value: number | null;
  onChange: (v: number | null) => void;
  unit?: string;
  errorPath?: string;
  helpKey?: string;
  readOnly?: boolean;
  invalid?: boolean;
  grouped?: boolean;
  required?: boolean;
  decimals?: number;
  inputDecimals?: number;
}) {
  const display = (v: number | null) => {
    if (v == null) return "";
    if (decimals !== undefined) return fmt(v, decimals);
    const [integer, fraction] = String(v).split(".");
    const whole = grouped
      ? integer.replace(/\B(?=(\d{3})+(?!\d))/g, " ")
      : integer;
    return whole + (fraction === undefined ? "" : "," + fraction);
  };
  const [focused, setFocused] = useState(false);
  const [text, setText] = useState(() => display(value));
  const edited = useRef(false);
  useEffect(() => {
    if (!focused) setText(display(value));
  }, [value, focused, grouped, decimals]);
  return (
    <FieldValidation path={errorPath}>
      <label className="field">
        {shortLabel || label}
        {unit && <span className="unit">{unit}</span>}
        <input
          aria-label={label}
          aria-required={required && !readOnly}
          className={required && !readOnly && value == null ? "missing-input" : ""}
          readOnly={readOnly}
          aria-invalid={invalid || undefined}
          data-live-invalid={invalid ? "true" : undefined}
          inputMode="decimal"
          value={text}
          onFocus={() => {
            edited.current = false;
            setFocused(true);
            if (decimals !== undefined && inputDecimals === undefined && value != null) setText(String(value).replace(".", ","));
          }}
          onChange={(e) => {
            edited.current = true;
            setText(e.target.value);
            const v = parse(e.target.value);
            if (v === null || Number.isFinite(v)) onChange(v);
          }}
          onBlur={() => {
            let v = parse(text);
            if (edited.current && v !== null && Number.isFinite(v) && inputDecimals !== undefined) {
              v = Number(v.toFixed(inputDecimals));
              if (v !== value) onChange(v);
            }
            setFocused(false);
            setText(display(v !== null && !Number.isFinite(v) ? value : v));
          }}
        />
      </label>
      {required && !readOnly && value == null && <small className="missing-hint">Obligatorisk uppgift</small>}
      {helpKey && <FieldInfo label={label} helpKey={helpKey} />}
    </FieldValidation>
  );
}
function ParameterPanel({ label, collapsed, children }: {
  label: string; collapsed: boolean; children: React.ReactNode;
}) {
  if (!collapsed) return <div className="parameter">{children}</div>;
  return <details className="parameter folded-parameter">
    <summary>{label}</summary><div className="folded-content">{children}</div>
  </details>;
}
function ReductionBar({ label, unit, value, baseline, onChange, decimals }: {
  label: string; unit: string; value: P; baseline: P; onChange: (p: P) => void;
  decimals?: number;
}) {
  const total = baseline.mode;
  const ready = total != null && Number.isFinite(total) && total >= 0;
  const percent = ready && total! > 0 && value.mode != null ? value.mode / total! * 100 : 0;
  return <div className="reduction-bar">
    <div><strong>{value.mode == null || !ready ? "–" : fmt(percent, 1) + " %"}</strong><span> minskning (mest troligt)</span></div>
    <input type="range" min={0} max={ready ? total! : 0} step={decimals === undefined ? "any" : 10 ** -decimals}
      value={ready ? Math.min(total!, Math.max(0, value.mode ?? 0)) : 0}
      disabled={!ready || total === 0} aria-label={label + ", dragreglage"}
      aria-valuetext={`${fmt(percent, 1)} procent minskning`}
      style={{ "--reduction": `${Math.max(0, Math.min(100, percent))}%` } as React.CSSProperties}
      onChange={event => {
        const entered = Number(event.target.value);
        const mode = decimals === undefined ? entered : Number(entered.toFixed(decimals));
        onChange({ ...value, mode, low: value.low == null ? null : Math.min(value.low, mode),
          high: value.high == null ? null : Math.max(value.high, mode), derived: undefined });
      }} />
    <div className="reduction-scale"><span>0 %</span><span>100 % · {ready ? fmt(total!, 2) + " " + unit : "Nuläge saknas"}</span></div>
  </div>;
}
function Parameters({ fields, values, onChange, support, errorScope, excludedGroups = [],
  onGroupToggle, groupContent, afterParameter, examples = {}, activeGroup, baseline, requiredFields = true,
}: {
  activeGroup?: string; baseline?: Record<string, P>;
  requiredFields?: boolean;
  groupContent?: (group: string) => React.ReactNode;
  afterParameter?: (key: string) => React.ReactNode;
  examples?: Record<string, [number | null, number, number | null]>;
  excludedGroups?: string[]; onGroupToggle?: (group: string, excluded: boolean) => void;
  errorScope?: string; support?: (key: string) => React.ReactNode;
  fields: Field[]; values: Record<string, P>; onChange: (key: string, p: P) => void;
}) {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  return <>{[...new Set(fields.map(x => x[3]))].filter(g => !activeGroup || g === activeGroup).map(group => (
    <section className="card" key={group}>
      <div className="section-title"><h2>{group === "Volymer" ? "Årlig tillskottsvattenvolym" : group}</h2>
        {onGroupToggle && ["Rening", "Pumpning", "Källaröversvämningar", "Bräddning"].includes(group) &&
          <label className="exclude-choice"><input type="checkbox" aria-label={group + ": Inte aktuellt"}
            checked={excludedGroups.includes(group)} onChange={e => onGroupToggle(group, e.target.checked)} />Inte aktuellt</label>}
      </div>
      {!(onGroupToggle && excludedGroups.includes(group)) && <>
        {groupContent?.(group)}
        <details className="field-info"><summary><span className="info-icon" aria-hidden="true">i</span> Om osäkerhet</summary>
          <p>Min och max beskriver osäkerheten i uppgiften. Mest troligt är det troligaste utfallet, inte medelvärdet. Ange bara mest troligt för ett fast värde; annars behövs både min och max. Osäkra manuella värden använder beta-PERT. För kopplade ARV-värden visas P05, P50 och P95, och stödets gammafördelning används direkt.</p>
        </details>
        {fields.filter(x => x[3] === group).map(([key, label, unit]) => {
          const value = values[key];
          const fieldSupport = support?.(key);
          const uncertain = value.low != null || value.high != null || !!expanded[key];
          const arv = value.derived?.kind === "arv";
          const collapsed = ["damage_small", "damage_large", "social_small", "social_large", "overflow_internal", "overflow_external"].includes(key);
          const infoOnly = ["treatment_co2", "arv_ground"].includes(key);
          const baseKey = ({volume_reduction: "volume", flood_reduction: "floods", overflow_reduction: "overflow"} as Record<string, string>)[key];
          const current = baseKey ? baseline?.[baseKey] : undefined;
          const inherited = (key === "flood_reduction" && excludedGroups.includes("Källaröversvämningar")) || (key === "overflow_reduction" && excludedGroups.includes("Bräddning"));
          const canExclude = !!errorScope && ["other", "construction_co2", "traffic", "renewal", "other_cost", "other_benefit", "flood_reduction", "overflow_reduction"].includes(key);
          const excluded = inherited || (value.excluded === true && key !== "investment");
          const choice = canExclude && <label className="exclude-choice"><input type="checkbox" aria-label={label + ": Inte aktuellt"}
            checked={excluded} disabled={inherited} onChange={e => onChange(key, {...value, excluded: e.target.checked})} />{inherited ? "Inte aktuellt i nuläget" : "Inte aktuellt"}</label>;
          if (excluded) return <div className="excluded-row" key={key}><strong>{label}</strong>{choice}</div>;
          const provenance = <>
            {uncertain && <p>För ett fast värde: töm både min och max. Uppgifterna tas aldrig bort när du byter vy.</p>}
            {value.source && key !== "overflow" && <p className="source-label">Källa: {value.source}</p>}
            {examples[key] && [value.low,value.mode,value.high].every((v,i) => v === examples[key][i]) && <p className="source-label">Startvärde från Göteborgsexemplet · kontrollera att det passar området.</p>}
            {help[key] && <p>{help[key][0]}</p>}
          </>;
          return <div key={key}>
            {fieldSupport && <div className="supported-heading"><strong>{label}</strong>{fieldSupport}</div>}
            <FieldValidation path={errorScope ? errorScope + "." + key : undefined}>
            {key === "arv_ground" && <p className="notice">Marginalvärdena ska inte användas vid stora flödesförändringar, exempelvis när allt tillskottsvatten tas bort. ARV-metoden är ännu inte slutligt granskad.</p>}
            <ParameterPanel label={label} collapsed={collapsed}>
              <div className={current ? "effect-with-bar" : ""}>
                <div className={"parameter-row " + (uncertain ? "with-interval" : "fixed-value")}>
                  <div>{!fieldSupport && !collapsed && <strong>{label}</strong>}<small>{unit}</small>{choice}</div>
                  {(uncertain ? ["low", "mode", "high"] as const : ["mode"] as const).map(k => {
                    const caption = arv ? {low:"P05",mode:"P50",high:"P95"}[k] : {low:"Min",mode:"Mest troligt",high:"Max"}[k];
                    return <NumberField key={k} grouped={unit.includes("kr")} label={`${label}, ${caption.toLowerCase()}`}
                      shortLabel={caption} value={value[k]} required={requiredFields && (k === "mode" || value.low != null || value.high != null)}
                      decimals={key === "traffic" ? 0 : key.startsWith("arv_") || (k === "mode" && ["floods", "volume_reduction"].includes(key)) ? 1 : undefined}
                      inputDecimals={["floods", "volume_reduction"].includes(key) && k === "mode" ? 1 : undefined}
                      onChange={v => onChange(key, {...value, [k]:v, excluded:false, derived:undefined,
                        source:value.source.startsWith("Beräkningshjälp:") ? "Eget värde" : value.source,
                        note:value.source.startsWith("Beräkningshjälp:") ? "Manuellt ändrat; tidigare stödberäkning finns kvar som underlag." : value.note})} />;
                  })}
                </div>
                {current && <ReductionBar label={label} unit={unit} value={value} baseline={current} decimals={key === "volume_reduction" ? 1 : undefined} onChange={v => onChange(key,v)} />}
              </div>
              <label className="check uncertainty-choice"><input type="checkbox" checked={uncertain} disabled={value.low != null || value.high != null}
                onChange={e => setExpanded({...expanded,[key]:e.target.checked})} />Ange ett osäkerhetsintervall</label>
              {!infoOnly && provenance}
              {current && <p className="baseline-reference">Nuläge: {current.mode == null ? "uppgift saknas" : `${fmt(current.mode,3)} ${unit} (mest troligt)`}{current.low != null && ` · Min ${fmt(current.low,3)} ${unit}`}. Minskningen får inte överstiga nuläget.</p>}
              {value.derived && <p className="source-label">Kopplat till beräkningsstöd. {arv ? "P05–P95 är percentiler; hela fördelningen följer med till resultatet." : "Osäkerheten följer med till resultatet."} Manuell ändring bryter kopplingen.</p>}
              <details className="field-info"><summary aria-label={"Information om " + label}><span className="info-icon" aria-hidden="true">i</span> Information</summary>
                {infoOnly && provenance}
                {help[key] && <p>{help[key][1]}</p>}
                {unit.startsWith("kr") && <p>Ange faktisk resursåtgång utan moms, avskrivningar och låneränta. Använd samma prisnivå för alla belopp och undvik dubbelräkning.</p>}
                {examples[key] && <div className="example-info"><h4>Startvärde från Göteborgsexemplet</h4>
                  <p>Min: {examples[key][0] == null ? "–" : fmt(examples[key][0]!,5)} · Mest troligt: {fmt(examples[key][1],5)} · Max: {examples[key][2] == null ? "–" : fmt(examples[key][2]!,5)} {unit}.</p>
                  <p>Källa: TSV KNA.xlsb, blad Nuläge, exempelkolumner G–I, rad {fields.find(f=>f[0]===key)?.[4]}. Kontrollera att underlaget passar området.</p>
                </div>}
                {key !== "overflow" && <>
                  <label className="field">Källa<input value={value.source} onChange={e=>onChange(key,{...value,source:e.target.value})} /></label>
                  <label className="field">Kommentar<input value={value.note} onChange={e=>onChange(key,{...value,note:e.target.value})} /></label>
                </>}
              </details>
            </ParameterPanel>
            </FieldValidation>
            {afterParameter?.(key)}
          </div>;
        })}
      </>}
    </section>
  ))}</>;
}
const helperDefinitions: Record<
  string,
  { name: string; fields: [string, string, string, number][] }
> = {
  climate: {
    name: "Klimatpåverkan anläggning",
    fields: [
      ["trenchless_length", "Längd schaktfritt", "m", 0],
      ["trench_length", "Längd med schakt", "m", 0],
      ["trenchless_factor", "Utsläpp schaktfritt", "kg CO₂e/m", 10],
      ["trench_factor", "Utsläpp med schakt", "kg CO₂e/m", 104],
    ],
  },
  traffic: {
    name: "Trafikpåverkan",
    fields: [
      ["trenchless_length", "Längd schaktfritt", "m", 0],
      ["trench_length", "Längd med schakt", "m", 0],
      ["trenchless_speed", "Hastighet schaktfritt", "m/dygn", 100],
      ["trench_speed", "Hastighet med schakt", "m/dygn", 5],
      ["delay", "Försening per fordon", "sekunder", 30],
      ["vehicles", "Årsmedeldygntrafik", "fordon/dygn", 5000],
      ["time_cost", "Tidskostnad", "kr/timme/fordon", 125],
    ],
  },
  flood: { name: "Källaröversvämningsrisk", fields: [] },
  arv: {
    name: "Investering reningsverk",
    fields: [
      ["share", "Andel tillskottsvatten", "%", 50],
      ["next_year", "Nästa nyinvestering", "år", 2032],
      ["building_share", "Andel bygg (resten installation)", "%", 70],
      ["building_life", "Livslängd bygg", "år", 50],
      ["installation_life", "Livslängd installation", "år", 25],
      ["building_reinvestment", "Reinvestering bygg", "%", 30],
      ["installation_reinvestment", "Reinvestering installation", "%", 50],
    ],
  },
};
function Helpers({
  project,
  onApply,
  notify,
  kind,
  target,
}: {
  kind: string;
  target: string;
  project: Project;
  onApply: (entry: any, target: string) => void;
  notify: (s: string) => void;
}) {
  const [uncertain, setUncertain] = useState(false);
  const [values, setValues] = useState<any>({});
  const [result, setResult] = useState<any>(null);
  useEffect(() => {
    const previous = [...project.helpers]
      .reverse()
      .find((h) => h.kind === kind && h.target === target);
    const initial = structuredClone(
      previous?.values ||
        (kind === "flood"
          ? { times: [null, null, null, null], counts: [null, null, null, null] }
          : Object.fromEntries(
              helperDefinitions[kind].fields.map((x) => [x[0], x[3]]),
            )),
    );
    if (kind === "climate" && !previous) {
      initial.trenchless_factor = {
        low: 1,
        mode: 10,
        high: 217,
        source: "Göteborgsexempel, TSV KNA.xlsb, Beräkningshjälp!H48:J48",
        note: "Historiskt exempel; bedöm lokal relevans.",
      };
      initial.trench_factor = {
        low: 33,
        mode: 104,
        high: 855,
        source: "Göteborgsexempel, TSV KNA.xlsb, Beräkningshjälp!H49:J49",
        note: "Historiskt exempel; bedöm lokal relevans.",
      };
    }
    if (kind === "traffic" && !previous) {
      const examples = {
        trenchless_speed: [80, 100, 150],
        trench_speed: [4, 5, 6],
        delay: [5, 30, 120],
        vehicles: [300, 5000, 40000],
        time_cost: [null, 125, null],
      };
      for (const [key, v] of Object.entries(examples))
        initial[key] = {
          low: v[0],
          mode: v[1],
          high: v[2],
          source:
            "Göteborgsexempel, TSV KNA.xlsb, Beräkningshjälp!I63 och H66:J69",
          note: "Historiskt exempel; bedöm lokal relevans.",
        };
    }
    if (["climate", "traffic"].includes(kind)) {
      if (!previous) {
        initial.trench_length = null;
        initial.trenchless_length = null;
      }
      const shared = [...project.helpers]
        .reverse()
        .find(
          (h) => h.target === target && ["climate", "traffic"].includes(h.kind),
        );
      if (shared)
        for (const k of ["trench_length", "trenchless_length"])
          initial[k] = structuredClone(shared.values[k]);
      const hasUncertainty = Object.values(initial).some(
        (v) => v && typeof v === "object" && "mode" in v,
      );
      if (hasUncertainty)
        for (const k of Object.keys(initial))
          if (typeof initial[k] === "number" || initial[k] === null)
            initial[k] = {
              low: null,
              mode: initial[k],
              high: null,
              source: "",
              note: "",
            };
    }
    if (kind === "flood") {
      // Keep old saved curves intact until the user explicitly chooses a new four-row input.
      while (initial.times.length < 4) { initial.times.push(null); initial.counts.push(null); }
    }
    if (kind === "arv" && !previous) initial.next_year = Math.min(project.analysis.start + 2, project.analysis.end);
    setValues(structuredClone(initial));
    setResult(null);
    setUncertain(
      Object.values(initial).some(
        (v) => v && typeof v === "object" && "mode" in v,
      ),
    );
  }, [kind, target]);
  useEffect(() => setResult(null), [project.analysis]);
  const update = (k: string, v: any) => {
    setValues({ ...values, [k]: v });
    setResult(null);
  };
  return (
    <>
      <section className="card">
        <h2>{helperDefinitions[kind].name}</h2>
        <p className="muted">
          Ursprung och indata sparas när du använder resultatet. Klimat- och
          trafikhjälpen kan använda fasta värden eller osäkerhetsintervall.
          Föreslagna startvärden måste anpassas till ditt projekt.
        </p>
        <p className="muted">
          Ändringar används först när du väljer Använd. Spara därefter
          projektet. Stänger du stödet innan dess lämnas ändringarna bort.
        </p>
        {["climate", "traffic"].includes(kind) && (
          <p>
            Ledningslängder hämtas från senast använda klimat- eller
            trafikunderlag för denna åtgärd. Ändrade längder behöver användas i
            båda beräkningarna.
          </p>
        )}
        {kind === "arv" && (
          <p className="notice">
            Stödet fyller i tre marginalvärden med P05, P50 och P95. Gammafördelningens osäkerhet följer med till huvudberäkningen. Metoden behöver slutgranskas.
          </p>
        )}
        {kind === "flood" && (
          <p>
            Ange återkomsttid och antal översvämmade källare för minst två och högst fyra regn. Lämna övriga rader tomma. Noll betyder att inga källare översvämmas. Bortom den största angivna återkomsttiden antas samma skadeantal.
          </p>
        )}
        {kind === "climate" && (
          <details className="field-info">
            <summary aria-label="Information om klimatfaktorer">
              <span className="info-icon" aria-hidden="true">
                i
              </span>{" "}
              Information om utsläpp per meter
            </summary>
            <p>
              Grundfilens Göteborgsexempel används som startvärden i nya
              klimatunderlag. Sparade underlag behåller sina egna värden.
            </p>
            <table>
              <thead>
                <tr>
                  <th>Arbetssätt</th>
                  <th>Min</th>
                  <th>Mest troligt</th>
                  <th>Max</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th>Schaktfritt</th>
                  <td>1</td>
                  <td>10</td>
                  <td>217</td>
                </tr>
                <tr>
                  <th>Med schakt</th>
                  <td>33</td>
                  <td>104</td>
                  <td>855</td>
                </tr>
              </tbody>
            </table>
            <p>
              Enhet: kg CO₂e/m. Källa: TSV KNA.xlsb, Beräkningshjälp!H48:J49.
              Vägledningen beskriver dessa som schabloner från Göteborg för
              schaktfritt arbete (exempelvis infodring) och arbete med schakt
              (exempelvis separering).
            </p>
            <p>
              Värdena är historiska exempel och behöver bedömas för projektets
              material, dimensioner och arbetsmetod. De är utsläpp, inte kronor.
              Stödet multiplicerar längden med utsläppet per meter; kostnaden
              beräknas med projektets koldioxidvärdering. Osäkerhetsintervallet
              är förvalt. Om du väljer fasta värden används bara det mest
              troliga värdet.
            </p>
          </details>
        )}
        {kind === "traffic" && (
          <details className="field-info">
            <summary aria-label="Information om trafikexempel">
              <span className="info-icon" aria-hidden="true">
                i
              </span>{" "}
              Information om trafikens startvärden
            </summary>
            <p>
              Historiska Göteborgsexempel från TSV KNA.xlsb, Beräkningshjälp!I63
              och H66:J69. Vägledningen anger att tidskostnaden bygger på en
              VTI-studie, men fullständig studiereferens och prisår framgår inte
              av den granskade vägledningstexten.
            </p>
            <table>
              <thead>
                <tr>
                  <th>Uppgift</th>
                  <th>Min</th>
                  <th>Mest troligt</th>
                  <th>Max</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th>Schaktfritt, m/dygn</th>
                  <td>80</td>
                  <td>100</td>
                  <td>150</td>
                </tr>
                <tr>
                  <th>Schakt, m/dygn</th>
                  <td>4</td>
                  <td>5</td>
                  <td>6</td>
                </tr>
                <tr>
                  <th>Försening, sekunder/fordon</th>
                  <td>5</td>
                  <td>30</td>
                  <td>120</td>
                </tr>
                <tr>
                  <th>Årsmedeldygntrafik, fordon/dygn</th>
                  <td>300</td>
                  <td>5 000</td>
                  <td>40 000</td>
                </tr>
                <tr>
                  <th>Tidskostnad, kr/timme/fordon</th>
                  <td>–</td>
                  <td>125</td>
                  <td>–</td>
                </tr>
              </tbody>
            </table>
            <p>
              Byggtid uppskattas som längd delad med arbetstakt. Förlorad
              trafiktid värderas med försening, trafikmängd och tidskostnad. Byt
              exemplen mot lokala uppgifter när sådana finns. 125 kr är ett fast
              historiskt exempel, inte en aktuell rekommendation. Längderna
              måste anges för åtgärden; noll i längdfältet är inget
              Göteborgsexempel.
            </p>
          </details>
        )}
        {kind === "arv" && (
          <details className="field-info">
            <summary aria-label="Information om reningsverkets exempelvärden">
              <span className="info-icon" aria-hidden="true">
                i
              </span>{" "}
              Information om reningsverkets startvärden
            </summary>
            <p>Grundfilens exempel finns i Beräkningshjälp!H8:I10:</p>
            <table>
              <thead>
                <tr>
                  <th>Uppgift</th>
                  <th>Bygg</th>
                  <th>Installation</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th>Andel av nyinvesteringen</th>
                  <td>70 %</td>
                  <td>30 %</td>
                </tr>
                <tr>
                  <th>Livslängd</th>
                  <td>50 år</td>
                  <td>25 år</td>
                </tr>
                <tr>
                  <th>Reinvestering efter livslängden</th>
                  <td>30 %</td>
                  <td>50 %</td>
                </tr>
              </tbody>
            </table>
            <p>
              Installationens andel är resten efter byggandelen.
              Reinvesteringsandel betyder hur stor del av respektive komponents
              ursprungliga investering som återinvesteras efter dess livslängd.
              Modellen bygger på expertbedömningar av dimensionering och
              använder referensscenarier för 30, 50 och 70 procent
              tillskottsvatten. Värden mellan scenarierna interpoleras; utanför
              30–70 procent används närmaste scenario.
            </p>
            <p>
              Andel tillskottsvatten 50 % och ett föreslaget nyinvesteringsår två år efter analysstart är
              programmets redigerbara startantaganden, inte förifyllda
              projektspecifika värden från grundfilen. Ange egna uppgifter.
              Stödet beräknar marginalnyttor, inte hela reningsverkets
              investeringskostnad. Den rekonstruerade metoden behöver
              slutgranskas.
            </p>
          </details>
        )}
        {kind === "flood" && (
          <details className="field-info">
            <summary aria-label="Information om översvämningsunderlag">
              <span className="info-icon" aria-hidden="true">
                i
              </span>{" "}
              Information om återkomsttider och skadeantal
            </summary>
            <p>
              Välj de återkomsttider som du har modellerat eller bedömt. Minst två kompletta rader behövs. Raderna sorteras efter återkomsttid inför beräkning. Samma återkomsttid får inte upprepas och skadeantal får inte minska när återkomsttiden ökar.
            </p>
            <p>
              Stödet beräknar ett förväntat årsantal från riskkurvan. Sällsynta
              men allvarliga händelser kan därför påverka resultatet. Ange antal
              källare, inte procent. Saknas ett sådant underlag behöver du göra
              en dokumenterad egen bedömning.
            </p>
          </details>
        )}
        <div className="grid">
          {!uncertain &&
            helperDefinitions[kind].fields.map(([key, label, unit]) => (
              <NumberField
                key={kind + key}
                helpKey={key}
                label={label}
                unit={unit}
                value={values[key] ?? null}
                onChange={(v) => update(key, v)}
              />
            ))}
        </div>
        {["climate", "traffic"].includes(kind) && (
          <label className="check">
            <input
              type="checkbox"
              checked={uncertain}
              onChange={(e) => {
                const enabled = e.target.checked;
                setUncertain(enabled);
                setValues(
                  Object.fromEntries(
                    Object.entries(values).map(([k, v]: any) => [
                      k,
                      enabled
                        ? {
                            low: null,
                            mode: v,
                            high: null,
                            source: "",
                            note: "",
                          }
                        : v.mode,
                    ]),
                  ),
                );
                setResult(null);
              }}
            />
            Ange osäkerhetsintervall
          </label>
        )}
        {uncertain && (
          <Parameters
            fields={helperDefinitions[kind].fields.map(([k, l, u]) => [
              k,
              l,
              u,
              "Osäkra indata",
              0,
            ])}
            values={values}
            onChange={(key, p) => update(key, p)}
          />
        )}{" "}
        {kind === "flood" && <div className="flood-input">
          {values.times?.length > 4 && <p className="notice">Det sparade underlaget har fler än fyra rader och bevaras oförändrat.
            <button onClick={()=>{setValues({times:[null,null,null,null],counts:[null,null,null,null]});setResult(null);}}>Skapa ett nytt underlag med fyra rader</button></p>}
          {(values.times || []).map((t: number | null, i: number) => <div className="flood-input-row" key={i}>
            <span className="flood-row-number">{i + 1}</span>
            <NumberField label={`Återkomsttid, rad ${i+1}`} unit="år" value={t}
              required={values.counts[i] != null || (i < 2 && values.times.filter((t:number|null,j:number)=>t != null && values.counts[j] != null).length < 2)} onChange={v=>update("times",values.times.map((x: number|null,j:number)=>i===j?v:x))} />
            <NumberField label={`Antal översvämmade källare, rad ${i+1}`} unit="st" value={values.counts[i]}
              required={t != null || (i < 2 && values.times.filter((t:number|null,j:number)=>t != null && values.counts[j] != null).length < 2)} onChange={v=>update("counts",values.counts.map((x:number|null,j:number)=>i===j?v:x))} />
          </div>)}
        </div>}
        <button
          className="primary"
          onClick={async () => {
            try {
              setResult(
                await api("/helpers/" + kind, "POST", {
                  values,
                  settings: project.analysis,
                }),
              );
            } catch (e) {
              notify(String(e));
            }
          }}
        >
          Beräkna stödvärde
        </button>
      </section>
      {result && (
        <section className="card">
          <h2>Beräknat stödvärde</h2>
          <p>{result.note}</p>
          {result.distribution && (
            <p>
              P05: {fmt(result.distribution.p05, 2)}, P50:{" "}
              {fmt(result.distribution.p50, 2)}, P95:{" "}
              {fmt(result.distribution.p95, 2)} {result.unit}. Beloppen nedan
              använder troliga indata.
            </p>
          )}
          {result.metrics ? (
            <table>
              <thead>
                <tr>
                  <th>Flöde</th>
                  <th>P05</th>
                  <th>P50</th>
                  <th>P95</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(result.metrics).map(([k, s]: any) => (
                  <tr key={k}>
                    <td>
                      {
                        {
                          sewage: "Spillvatten",
                          arv_ground: "Grundvattenpåverkan",
                          arv_slow: "Trög regnpåverkan",
                          arv_fast: "Snabb regnpåverkan",
                        }[k as string]
                      }
                    </td>
                    <td>{fmt(s.p05, 1)}</td>
                    <td>{fmt(s.p50, 1)}</td>
                    <td>{fmt(s.p95, 1)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <div className="metrics">
              {result.emissions !== undefined && (
                <div>
                  <span>Utsläpp</span>
                  <strong>{fmt(result.emissions, 2)} kg CO₂e</strong>
                </div>
              )}
              {result.cost !== undefined && (
                <div>
                  <span>Kostnad</span>
                  <strong>{fmt(result.cost, 2)} kr</strong>
                </div>
              )}
              {result.expected !== undefined && (
                <div>
                  <span>Förväntat antal</span>
                  <strong>{fmt(result.expected, 1)} st/år</strong>
                </div>
              )}
            </div>
          )}
          <button
            className="primary"
            onClick={() => {
              onApply(
                { kind, values, result, created: new Date().toISOString() },
                ["arv", "flood"].includes(kind) ? "baseline" : target,
              );
              setResult(null);
            }}
          >
            Använd{" "}
            {kind === "arv"
              ? "värden och osäkerhet i nuläget"
              : ["flood"].includes(kind)
                ? "i nuläget"
                : "i åtgärden"}
          </button>
        </section>
      )}
    </>
  );
}
function FieldSupport({
  project,
  kind,
  target,
  onApply,
  notify,
}: {
  project: Project;
  kind: string;
  target: string;
  onApply: (entry: any, target: string) => void;
  notify: (s: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const saved = [...project.helpers]
    .reverse()
    .find((h) => h.kind === kind && h.target === target);
  const parameters =
    target === "baseline"
      ? project.baseline
      : project.alternatives.find((a) => a.id === target)!.params;
  const keys = {
    climate: ["construction_co2"],
    traffic: ["traffic"],
    flood: ["floods"],
    arv: ["arv_ground", "arv_slow", "arv_fast"],
  }[kind]!;
  const linked = keys.every(
    (k) =>
      parameters[k].source ===
      "Beräkningshjälp: " + helperDefinitions[kind].name,
  );
  const latest = [...project.helpers]
    .reverse()
    .find(
      (h) => h.target === target && ["climate", "traffic"].includes(h.kind),
    );
  const outdated =
    saved &&
    latest &&
    ["climate", "traffic"].includes(kind) &&
    ["trench_length", "trenchless_length"].some(
      (k) =>
        JSON.stringify(saved.values[k]) !== JSON.stringify(latest.values[k]),
    );
  return (
    <div className="inline-support">
      <button
        className="support-toggle"
        aria-label={
          (open ? "Stäng stöd för " : "Öppna stöd för ") +
          helperDefinitions[kind].name
        }
        aria-expanded={open}
        title={
          outdated && linked
            ? "Ledningslängder har ändrats. Uppdatera underlaget."
            : saved
              ? "Visa eller ändra sparat beräkningsunderlag"
              : "Beräkna värdet med stöd"
        }
        onClick={() => setOpen(!open)}
      >
        {open
          ? "Stäng stöd"
          : outdated && linked
            ? "Uppdatera stöd"
            : "Beräkningsstöd"}
      </button>
      {open && (
        <div className="support-panel">
          <p className="muted">
            {linked ? "Beräknat med stöd" : "Eget värde"}
            {saved && !linked
              ? " · tidigare beräkningsunderlag finns sparat"
              : ""}
          </p>
          {outdated && linked && (
            <p className="notice">
              Ledningslängder har ändrats i det andra stödet. Beräkna och använd
              underlaget på nytt för att uppdatera detta värde.
            </p>
          )}
          <Helpers
            project={project}
            kind={kind}
            target={target}
            notify={notify}
            onApply={onApply}
          />
        </div>
      )}
    </div>
  );
}
function IntervalChart({
  alts,
  metric,
  title,
}: {
  alts: any[];
  metric: string;
  title: string;
}) {
  const min = Math.min(0, ...alts.map((a) => a[metric].p05));
  const max = Math.max(0, ...alts.map((a) => a[metric].p95));
  const scale = (v: number) => 170 + ((v - min) / (max - min || 1)) * 420;
  return (
    <section className="card chart">
      <h2>{title}</h2>
      <svg
        viewBox={`0 0 650 ${60 + alts.length * 64}`}
        role="img"
        aria-label={`${title}, kronor. Punkter visar median och intervall P05 till P95.`}
      >
        <line
          x1={scale(0)}
          x2={scale(0)}
          y1={10}
          y2={alts.length * 64 + 10}
          stroke="#c6d3ce"
        />
        {alts.map((a, i) => {
          const s: Stats = a[metric],
            y = 36 + i * 64;
          return (
            <g key={a.id}>
              <text x="0" y={y + 4}>
                {a.name.slice(0, 22)}
              </text>
              <line
                x1={scale(s.p05)}
                x2={scale(s.p95)}
                y1={y}
                y2={y}
                stroke="#538b7d"
                strokeWidth="3"
              />
              <rect
                x={scale(s.p25)}
                y={y - 10}
                width={Math.max(2, scale(s.p75) - scale(s.p25))}
                height="20"
                fill="#bdd9cc"
              />
              <circle cx={scale(s.p50)} cy={y} r="5" fill="#173d36" />
              <text x={scale(s.p50)} y={y + 27} textAnchor="middle">
                {fmt(s.p50)} kr
              </text>
              <title>{`${a.name}: P05 ${fmt(s.p05)}, P50 ${fmt(s.p50)}, P95 ${fmt(s.p95)} kr`}</title>
            </g>
          );
        })}
      </svg>
      <p className="caption">Punkt: P50. Låda: P25–P75. Linje: P05–P95.</p>
    </section>
  );
}
function Breakdown({
  alts,
  metric,
  title,
  categories,
}: {
  alts: any[];
  metric: string;
  title: string;
  categories: Record<string, string>;
}) {
  const rows = alts.flatMap((a) =>
    Object.entries(a[metric])
      .filter(([, v]: any) => v.p50 !== 0)
      .map(([key, v]: any) => ({ name: a.name, key, value: v.p50 })),
  );
  if (metric === "pv_benefit_categories") {
    rows.sort((a, b) => b.value - a.value);
  }
  const max = Math.max(1, ...rows.map((x) => Math.abs(x.value)));
  return (
    <section className="card">
      <h2>{title}</h2>
      {rows.length ? (
        rows.map((x, i) => (
          <div className="bar-row" key={i}>
            <div>
              {x.name} · {categories[x.key]}
              <strong>{fmt(x.value)} kr</strong>
            </div>
            <div className="track">
              <div style={{ width: (Math.abs(x.value) / max) * 100 + "%" }} />
            </div>
          </div>
        ))
      ) : (
        <p>Inga belopp i detta typfall.</p>
      )}
      <p className="caption">
        Kategoriernas medianer (P50), diskonterade till analysens startår.
        Medianer är inte alltid additiva.
      </p>
    </section>
  );
}
function Results({
  run,
  categories,
  stale,
  inputLabels,
  catalog,
  onChanged,
  onPending,
  pendingExport,
}: {
  run: any;
  categories: Record<string, string>;
  stale: boolean;
  inputLabels: Record<string, string>;
  catalog: any;
  onChanged: (shares?: Record<string, number>) => void;
  onPending: (delta: number) => void;
  pendingExport: boolean;
}) {
  if (!run || !run.result)
    return (
      <section className="card">
        <h1>Resultat</h1>
        <p>
          Fyll i nuläge och minst en åtgärd. Välj sedan Beräkna för att spara en
          resultatkörning.
        </p>
      </section>
    );
  const r = run.result,
    alts = r.alternatives;
  const excluded = [
    ...(run.input.excluded_groups || []).map(
      (name: string) => name + " (alla åtgärder)",
    ),
    ...[
      { name: "Nuläge", params: run.input.baseline },
      ...run.input.alternatives.filter((a: Alternative) => a.active),
    ].flatMap((g: { name: string; params: Record<string, P> }) =>
      Object.entries(g.params)
        .filter(([, v]) => v.excluded)
        .map(([key]) => `${g.name}: ${inputLabels[key] || key}`),
    ),
  ];
  return (
    <div className="report">
      <header className="intro">
        <div>
          <p className="eyebrow">
            Sparad värdering · {new Date(run.created).toLocaleString("sv-SE")}
          </p>
          <h1>{run.input.name}</h1>
          {run.input.responsible && <p>Ansvarig person: {run.input.responsible}</p>}
          <p>
            {run.input.area} · {run.input.analysis.start}–
            {run.input.analysis.end} · {run.input.analysis.rate} % ränta
          </p>
        </div>
        <div className="export-actions no-print">
          <a className="button primary" aria-disabled={pendingExport} href={pendingExport ? undefined : `/api/runs/${run.id}/export/pdf`} download>Exportera PDF-rapport</a>
          <a className="button" aria-disabled={pendingExport} href={pendingExport ? undefined : `/api/runs/${run.id}/export/xlsx`} download>Exportera till Excel</a>
        </div>
      </header>
      {excluded.length > 0 && (
        <section className="card">
          <h2>Ingår inte i värderingen</h2>
          <p>
            Följande har markerats som Inte aktuellt och bidrar inte till
            resultatet:
          </p>
          <ul>
            {excluded.map((text: string, i: number) => (
              <li key={i}>{text}</li>
            ))}
          </ul>
        </section>
      )}
      {stale && (
        <div className="notice">
          Indata har ändrats sedan denna beräkning. Resultatet visar den sparade
          körningens underlag.
        </div>
      )}
      <div className="notice">{r.validation_note}</div>
      <section className="card result-overview">
        <h2>Vad visar jämförelsen?</h2>
        <p>
          Jämfört med att behålla nuläget. Beloppen avser hela analysperioden.
        </p>
        <div className="result-cards">
          {alts.map((a: any) => (
            <article key={a.id}>
              <h3>{a.name}</h3>
              <strong
                className={
                  "result-value " + (a.npv.p50 >= 0 ? "positive" : "negative")
                }
              >
                {fmt(a.npv.p50)} kr
              </strong>
              <p>Nettonuvärde, median (P50)</p>
              <p><strong>{fmt(a.probability_positive * 100, 1)} %</strong><br />Sannolikhet för positivt nettonuvärde</p>
              <small>Osäkerhetsintervall (P05–P95)</small>
              <p>
                {fmt(a.npv.p05)} till {fmt(a.npv.p95)} kr
              </p>
              <p>
                {a.npv.p05 < 0 && a.npv.p95 > 0
                  ? "Modellens intervall omfattar både positiva och negativa utfall."
                  : a.npv.p95 <= 0
                    ? "Modellens intervall ligger på eller under noll."
                    : "Modellens intervall ligger på eller över noll."}
              </p>
            </article>
          ))}
        </div>
        <p>
          Positivt nettonuvärde betyder att beräknade nyttor överstiger
          kostnaderna. Utfallet beror på dina antaganden.
        </p>
      </section>
      <details className="result-details">
        <summary>Jämförelsetabell och förklaring av osäkerhet</summary>
        <section className="card">
          <h2>Jämförelse med nuläget</h2>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Åtgärd</th>
                  <th>NNV P05</th>
                  <th>NNV P50</th>
                  <th>NNV P95</th>
                  <th>Annuitet P50</th>
                  <th>Sannolikhet för positivt nettonuvärde</th>
                </tr>
              </thead>
              <tbody>
                {alts.map((a: any) => (
                  <tr key={a.id}>
                    <th>{a.name}</th>
                    <td>{fmt(a.npv.p05)} kr</td>
                    <td className={a.npv.p50 >= 0 ? "positive" : "negative"}>
                      {fmt(a.npv.p50)} kr
                    </td>
                    <td>{fmt(a.npv.p95)} kr</td>
                    <td>{fmt(a.annuity.p50)} kr/år</td>
                    <td>{fmt(a.probability_positive * 100, 1)} %</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>
            Positivt nettonuvärde innebär större beräknade nyttor än kostnader.
            P50 är medianen av simuleringarna.
          </p>
          <details>
            <summary>Så tolkar du resultat och osäkerhet</summary>
            <p>
              Nettonuvärdet är diskonterade nyttor minus diskonterade kostnader,
              jämfört med nuläget. Annuiteten omvandlar nettonuvärdet till ett
              lika stort årligt belopp över analysperioden.
            </p>
            <p>
              P05–P95 omfattar de mittersta 90 procenten av modellens simulerade
              utfall. Det är inte en garanti för verkligheten: resultatet beror
              på indata, antaganden och vilka effekter som ingår. Använd
              analysen som del av en bredare bedömning.
            </p>
          </details>
        </section>
      </details>
      <BenefitDistribution key={run.id} run={run} categories={categories} defaults={catalog.actor_shares || {}} descriptions={catalog.category_descriptions || {}} request={api} onChanged={onChanged} onPending={onPending} />
      <details className="result-details">
        <summary>Vad driver resultatet? Visa diagram</summary>
        <IntervalChart
          alts={alts}
          metric="npv"
          title="Nettonuvärde med osäkerhet"
        />
        <div className="chart-pair">
          <IntervalChart
            alts={alts}
            metric="benefits"
            title="Nuvärde av nyttor"
          />
          <IntervalChart
            alts={alts}
            metric="costs"
            title="Nuvärde av kostnader"
          />
        </div>
        <Breakdown
          alts={alts}
          metric="pv_cost_categories"
          title="Kostnadernas fördelning"
          categories={categories}
        />
      </details>
      <details className="result-details">
        <summary>Årliga kostnader och beräkningsdetaljer</summary>
        <section className="card">
          <h2>Årliga kostnader efter åtgärd</h2>
          <p>Odiskonterade kr/år. Varje cell visar P05 / P50 / P95.</p>
          {run.input.analysis.carbon_asek && <p>Postsammanställningarna använder koldioxidvärdet för referensåret {r.annual_reference_year || run.input.analysis.start}. Årsvis förlopp och nuvärden använder respektive utsläppsårs värde.</p>}
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Kategori</th>
                  <th>Nuläge</th>
                  {alts.map((a: any) => (
                    <th key={a.id}>{a.name}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {Object.entries(r.baseline).map(([key, s]: any) => (
                  <tr key={key}>
                    <th>{categories[key]}</th>
                    {[s, ...alts.map((a: any) => a.after[key])].map(
                      (x: any, i: number) => (
                        <td key={i}>
                          {fmt(x.p05)} / <b>{fmt(x.p50)}</b> / {fmt(x.p95)}
                        </td>
                      ),
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        {alts.map((a: any) => (
          <section className="card" key={a.id}>
            <h2>{a.name} – detaljer</h2>
            <p>
              Andel simulerade utfall med positivt NNV:{" "}
              {fmt(a.probability_positive * 100, 1)} %.
            </p>
            {[
              ["annual_benefits", "Årliga nyttor efter åtgärd (kr/år)"],
              ["annual_costs", "Tillkommande årliga kostnader (kr/år)"],
              ["construction", run.input.analysis.carbon_asek ? "Byggnation i referensårets koldioxidvärde (kr)" : "Byggnation, totalt före diskontering (kr)"],
            ].map(([key, label]) => (
              <details key={key}>
                <summary>{label}</summary>
                <table>
                  <thead>
                    <tr>
                      <th>Post</th>
                      <th>P05</th>
                      <th>P50</th>
                      <th>P95</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Object.entries(a[key]).map(([k, s]: any) => (
                      <tr key={k}>
                        <td>{categories[k]}</td>
                        <td>{fmt(s.p05)}</td>
                        <td>{fmt(s.p50)}</td>
                        <td>{fmt(s.p95)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </details>
            ))}
            <details>
              <summary>Årsvis förlopp</summary>
              <table>
                <thead>
                  <tr>
                    <th>År</th>
                    <th>Nyttor P50</th>
                    <th>Kostnader P50</th>
                    <th>Netto P50</th>
                    <th>Diskonterat netto P50</th>
                  </tr>
                </thead>
                <tbody>
                  {a.annual.map((row: any) => (
                    <tr key={row.year}>
                      <th>{row.year}</th>
                      <td>{fmt(row.benefit.p50)}</td>
                      <td>{fmt(row.cost.p50)}</td>
                      <td>{fmt(row.net.p50)}</td>
                      <td>{fmt(row.discounted_net.p50)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          </section>
        ))}
      </details>
      <section className="card">
        <h2>Antaganden och spårbarhet</h2>
        <p>{r.method_note}</p>
        <p>
          Beräkningsversion {r.version}. {r.iterations} simuleringar, slumpfrö{" "}
          {r.seed}. Projektrevision {run.revision}.
        </p>
        <p>{run.input.notes}</p>
        <details className="input-details">
          <summary>Visa alla sparade indata</summary>
          <InputReport project={run.input} labels={inputLabels} />
        </details>
      </section>
    </div>
  );
}
function InputReport({
  project,
  labels,
}: {
  project: Project;
  labels: Record<string, string>;
}) {
  return (
    <>
      <p>
        Områden som inte ingår: {project.excluded_groups?.join(", ") || "Inga"}.
      </p>
      <p>
        Andel mindre byggnader: {project.small_share} %. Koldioxidvärdering:{" "}
        {project.analysis.carbon_asek ? "ASEK 8.1, årsspecifik i 2019 års penningvärde" : `${project.analysis.carbon} kr/kg CO₂e (manuellt)`}.
      </p>
      {[
        { name: "Nuläge", params: project.baseline },
        ...project.alternatives.map((a) => ({
          ...a,
          name: `${a.name} (${a.active ? "aktiv" : "inaktiv"}), byggår ${a.start}–${a.end}, flödesandelar ${a.shares.join("/")} %`,
        })),
      ].map((g, i) => (
        <div key={i}>
          <h3>{g.name}</h3>
          <table>
            <thead>
              <tr>
                <th>Parameter</th>
                <th>Min</th>
                <th>Trolig</th>
                <th>Max</th>
                <th>Källa / kommentar</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(g.params).map(([k, v]) => {
                const group = {
                  treatment: "Rening",
                  treatment_co2: "Rening",
                  arv_ground: "Rening",
                  arv_slow: "Rening",
                  arv_fast: "Rening",
                  energy: "Pumpning",
                  electricity: "Pumpning",
                  electricity_co2: "Pumpning",
                  floods: "Källaröversvämningar",
                  damage_small: "Källaröversvämningar",
                  damage_large: "Källaröversvämningar",
                  social_small: "Källaröversvämningar",
                  social_large: "Källaröversvämningar",
                  overflow: "Bräddning",
                  overflow_internal: "Bräddning",
                  overflow_external: "Bräddning",
                  flood_reduction: "Källaröversvämningar",
                  overflow_reduction: "Bräddning",
                }[k];
                const excluded =
                  v.excluded ||
                  (group &&
                    project.excluded_groups?.includes(group) &&
                    (i === 0 ||
                      ["flood_reduction", "overflow_reduction"].includes(k)));
                return excluded ? (
                  <tr key={k}>
                    <td>{labels[k] || k}</td>
                    <td colSpan={4}>
                      Inte aktuellt – ingår inte i beräkningen
                    </td>
                  </tr>
                ) : (
                  <tr key={k}>
                    <td>{labels[k] || k}</td>
                    <td>{v.low ?? "–"}</td>
                    <td>{v.mode ?? "–"}</td>
                    <td>{v.high ?? "–"}</td>
                    <td>
                      {v.source} {v.note}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ))}
    </>
  );
}
const steps = [
  ["project", "Projekt"],
  ["baseline", "Nuläge"],
  ["alternatives", "Åtgärder"],
  ["review", "Granska"],
  ["results", "Resultat"],
  ["sensitivity", "Känslighetsanalys"],
];
function GroupNav({
  groups,
  active,
  onChange,
  status,
}: {
  groups: string[];
  active: string;
  onChange: (group: string) => void;
  status: (group: string) => string;
}) {
  return (
    <nav className="group-nav" aria-label="Delar i aktuellt steg">
      <p className="eyebrow">EN DEL I TAGET</p>
      {groups.map((group) => (
        <button
          key={group}
          aria-current={active === group ? "step" : undefined}
          className={(active === group ? "selected " : "") + (/saknas|Kontrollera|Komplettera/.test(status(group)) ? "needs-data" : "completed-data")}
          onClick={() => onChange(group)}
        >
          {group === "Volymer" ? "Volym" : group}
          <small>{status(group)}</small>
        </button>
      ))}
      <p className="group-guidance">
        Du kan byta del när du vill och spara ett ofärdigt utkast.
      </p>
      <p className="group-guidance">
        Tomt = uppgift saknas.
        <br />0 = värdet är noll.
        <br />
        Inte aktuellt = ingår inte.
      </p>
    </nav>
  );
}
function App() {
  const [catalog, setCatalog] = useState<any>(null),
    [projects, setProjects] = useState<any[]>([]),
    [saved, setSaved] = useState<Saved | null>(null),
    [project, setProject] = useState<Project | null>(null),
    [tab, setTab] = useState("project"),
    [altIndex, setAltIndex] = useState(0),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false),
    [runs, setRuns] = useState<any[]>([]),
    [run, setRun] = useState<any>(null),
    [showArchived, setShowArchived] = useState(false),
    [backups, setBackups] = useState<string[]>([]),
    [backupChoice, setBackupChoice] = useState("");
  const [baselineGroup, setBaselineGroup] = useState("Volymer");
  const [alternativeGroup, setAlternativeGroup] = useState("Om åtgärden");
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [focusPath, setFocusPath] = useState("");
  const [review, setReview] = useState<{
    snapshot: string;
    fields: FieldIssue[];
    errors: string[];
  } | null>(null);
  const [reviewError, setReviewError] = useState("");
  const [completion, setCompletion] = useState<{
    snapshot: string;
    fields: FieldIssue[];
    errors: string[];
  } | null>(null);
  const [serverIssues, setFieldIssues] = useState<FieldIssue[]>([]);
  const [analysisPending, setAnalysisPending] = useState(0);
  const [fileDirty, setFileDirty] = useState(false);
  const [fileStatus, setFileStatus] = useState("");
  const [initialDraft, setInitialDraft] = useState<string | null>(null);
  const [leaveAction, setLeaveAction] = useState<(() => Promise<void>) | null>(null);
  const [recovery, setRecovery] = useState<any>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const pendingRef = useRef(0);
  const pending = (delta: number) => { pendingRef.current = Math.max(0, pendingRef.current + delta); setAnalysisPending(pendingRef.current); };
  const snapshot = JSON.stringify(project);
  useEffect(() => {
    if (!project) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      api("/validate", "POST", project).then(result => {
        if (cancelled) return;
        setCompletion({snapshot, ...result});
        // Refresh already reported errors, without showing new errors while typing.
        setFieldIssues(previous => result.fields.filter((issue: FieldIssue) =>
          previous.some(old => old.path === issue.path)));
      }).catch(() => { if (!cancelled) setCompletion(null); });
    }, 350);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [snapshot]);
  useEffect(() => {
    if (tab !== "review" || !project) return;
    let cancelled = false;
    setReviewError("");
    api("/validate", "POST", project)
      .then((result) => {
        if (!cancelled) {
          setReview({ snapshot, ...result });
          setFieldIssues(result.fields);
        }
      })
      .catch((error) => {
        if (!cancelled) setReviewError(String(error));
      });
    return () => {
      cancelled = true;
    };
  }, [tab, snapshot]);
  useEffect(() => {
    if (!focusPath) return;
    const container = Array.from(
      document.querySelectorAll<HTMLElement>("[data-field-path]"),
    ).find((el) => el.dataset.fieldPath === focusPath);
    if (container) {
      container.querySelectorAll<HTMLDetailsElement>("details.folded-parameter").forEach(details => { details.open = true; });
      container.scrollIntoView({ block: "center" });
      container.querySelector<HTMLElement>("input,select,button")?.focus();
      setFocusPath("");
    }
  }, [focusPath, tab, baselineGroup, alternativeGroup, altIndex]);
  const goToIssue = (path: string) => {
    if (path.startsWith("alternatives")) {
      setTab("alternatives");
      const index = Number(path.split(".")[1]);
      if (Number.isInteger(index)) setAltIndex(index);
      const key = path.split(".")[3];
      setAlternativeGroup(
        path.endsWith(".shares") ? "Effekter" : catalog?.alternative.find((f: Field) => f[0] === key)?.[3] ||
          "Om åtgärden",
      );
    } else if (path.startsWith("baseline") || path === "small_share") {
      setTab("baseline");
      setBaselineGroup(
        path === "small_share"
          ? "Källaröversvämningar"
          : catalog?.baseline.find(
              (f: Field) => f[0] === path.split(".")[1],
            )?.[3] || "Volymer",
      );
    } else setTab("project");
    setFocusPath(path);
  };
  // These comparisons are recalculated as either the baseline or effect changes.
  const fieldIssues = [
    ...(completion?.snapshot === snapshot ? completion.fields : []),    ...serverIssues.filter(
      (issue) => !issue.message.includes("maximal minskning för"),
    ),
    ...effectIssues(project),
  ];
  useEffect(() => {
    setFieldIssues([]);
  }, [
    JSON.stringify(project?.excluded_groups),
    JSON.stringify(
      [
        project?.baseline,
        ...(project?.alternatives.map((a) => a.params) || []),
      ].map((params) =>
        Object.entries(params || {})
          .filter(([, v]) => v.excluded)
          .map(([k]) => k),
      ),
    ),
  ]);
  // Recompute the dependent share in drafts, including older saved projects.
  // The original saved revision remains unchanged until the user saves.
  useEffect(() => {
    if (!project) return;
    let changed = false;
    const alternatives = project.alternatives.map((a) => {
      const [ground, slow] = a.shares;
      const fast =
        typeof ground === "number" &&
        Number.isFinite(ground) &&
        typeof slow === "number" &&
        Number.isFinite(slow)
          ? Math.round((100 - ground - slow) * 1e10) / 1e10
          : null;
      if (a.shares[2] === fast && !a.params.investment.excluded) return a;
      changed = true;
      return { ...a, shares: [ground, slow, fast as number],
        params: {...a.params, investment: {...a.params.investment, excluded:false}} };
    });
    if (changed) setProject({ ...project, alternatives });
  }, [project]);
  const arvSettings = JSON.stringify(project ? {start:project.analysis.start,end:project.analysis.end,rate:project.analysis.rate} : null);
  useEffect(() => {
    if (!project || !Number.isInteger(project.analysis.start) || !Number.isInteger(project.analysis.end) || project.analysis.end <= project.analysis.start || project.analysis.end-project.analysis.start > 100 || project.analysis.rate == null || project.analysis.rate < 0 || project.analysis.rate > 100) return;
    const linked = Object.values(project.baseline).find(v=>v.derived?.kind === "arv")?.derived;
    if (!linked || JSON.stringify(linked.settings) === arvSettings) return;
    const values = {...linked.values};
    if (values.next_year < project.analysis.start || values.next_year > project.analysis.end) values.next_year = Math.min(project.analysis.start+2,project.analysis.end);
    let cancelled=false;
    api("/helpers/arv","POST",{values,settings:project.analysis}).then(result=>{
      if (cancelled) return;
      setProject(current=> {
        if (!current) return current;
        const baseline = {...current.baseline};
        for (const [key,value] of Object.entries(result.apply)) if (baseline[key].derived?.kind === "arv") baseline[key]={...(value as P),source:"Beräkningshjälp: Investering reningsverk",note:result.note};
        return {...current,baseline,helpers:[...current.helpers,{kind:"arv",target:"baseline",values,result}]};
      });
    }).catch(error=>{if(!cancelled)setMessage(String(error));});
    return ()=>{cancelled=true;};
  }, [arvSettings, saved?.id]);
  const dirty =
    !!project && snapshot !== (saved ? JSON.stringify(saved.data) : initialDraft);
  const stepComplete = (key: string) => {
    if (!project || completion?.snapshot !== snapshot) return false;
    if (key === "results") return !!run?.result && !dirty && run.revision === saved?.revision;
    if (key === "sensitivity") return false;
    if (key === "review") return review?.snapshot === snapshot && !review.errors.length;
    // Unmapped validation errors must not produce a misleading completion mark.
    if (completion.errors.some(error => !completion.fields.some(issue => issue.message === error))) return false;
    const belongs = (path: string) => key === "project"
      ? path === "name" || path.startsWith("analysis.")
      : key === "baseline" ? /^(baseline|small_share)/.test(path)
      : path.startsWith("alternatives");
    return ![...completion.fields, ...effectIssues(project)].some(issue => belongs(issue.path));
  };
  const refresh = async () => setProjects(await api("/projects"));
  useEffect(() => {
    try { setRecovery(JSON.parse(localStorage.getItem("tsv-v031-recovery") || "null")); } catch { /* Invalid recovery data must not prevent startup. */ }
    Promise.all([api("/catalog"), api("/projects")])
      .then(([c, p]) => {
        setCatalog(c);
        setProjects(p);
      })
      .catch((e) => setMessage(String(e)));
  }, []);
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (dirty || fileDirty || analysisPending > 0) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, fileDirty, analysisPending]);
  useEffect(() => {
    if (!project) return;
    try {
      if (dirty) localStorage.setItem("tsv-v031-recovery", JSON.stringify({ project, savedId: saved?.id, savedRevision: saved?.revision, date: new Date().toISOString() }));
      else localStorage.removeItem("tsv-v031-recovery");
    } catch { setMessage("Den lokala återställningskopian kunde inte skrivas. Spara projektet eller analysfilen innan du stänger."); }
  }, [snapshot, dirty, saved?.id]);
  useEffect(() => {
    document
      .querySelectorAll<HTMLElement>("[data-field-path]")
      .forEach((container) => {
        const error = container.querySelector<HTMLElement>(".field-error");
        container
          .querySelectorAll<HTMLElement>("input,select")
          .forEach((input) => {
            if (error) {
              input.setAttribute("aria-invalid", "true");
              input.setAttribute("aria-describedby", error.id);
              input.setAttribute("title", error.textContent || "");
            } else {
              if (input.dataset.liveInvalid !== "true")
                input.removeAttribute("aria-invalid");
              input.removeAttribute("aria-describedby");
              input.removeAttribute("title");
            }
          });
      });
  }, [fieldIssues, tab, altIndex, project]);
  // Print expanded data without permanently changing the interactive view.
  useEffect(() => {
    let opened: HTMLDetailsElement[] = [];
    const before = () => {
      if (opened.length) return;
      opened = Array.from(
        document.querySelectorAll<HTMLDetailsElement>(
          ".report details:not([open])",
        ),
      );
      opened.forEach((x) => (x.open = true));
    };
    const after = () => {
      opened.forEach((x) => (x.open = false));
      opened = [];
    };
    window.addEventListener("beforeprint", before);
    window.addEventListener("afterprint", after);
    return () => {
      window.removeEventListener("beforeprint", before);
      window.removeEventListener("afterprint", after);
    };
  }, []);
  const guard = (action: () => Promise<void>) => {
    if (dirty || fileDirty || analysisPending > 0) setLeaveAction(() => action);
    else execute(action);
  };
  const execute = async (fn: () => Promise<void>) => {
    setBusy(true);
    setMessage("");
    try {
      await fn();
    } catch (e) {
      const fields: FieldIssue[] = (e as any).fields || [];
      setFieldIssues(fields);
      if (fields.length) {
        goToIssue(fields[0].path);
      }
      setMessage(
        fields.length
          ? `${new Set(fields.map((f) => f.path)).size} fält behöver kontrolleras. Se de röda markeringarna vid inmatningen.`
          : String(e).replace(/^Error: /, ""),
      );
    } finally {
      setBusy(false);
    }
  };
  const load = async (id: string) => {
    const p = await api("/projects/" + id);
    setFieldIssues([]);
    setSaved(p);
    setProject(p.data);
    setInitialDraft(null);
    setAltIndex(0);
    setFileDirty(false); setFileStatus("");
    const rs = await api("/projects/" + id + "/runs");
    setRuns(rs);
    const last = rs.find((x: any) => x.status === "complete");
    setRun(last ? await api("/runs/" + last.id) : null);
    setTab("project");
    setLibraryOpen(false);
    setBaselineGroup("Volymer");
    setAlternativeGroup("Om åtgärden");
  };
  const save = async () => {
    if (!project) throw new Error("Inget projekt är öppet.");
    const p = await api(
      saved ? "/projects/" + saved.id : "/projects",
      saved ? "PUT" : "POST",
      saved ? { data: project, revision: saved.revision } : project,
    );
    setSaved(p);
    setProject(p.data);
    await refresh();
    return p as Saved;
  };
  const create = async (example = false) => {
    setFieldIssues([]);
    const draft = await api("/template?example=" + example);
    setProject(draft);
    setInitialDraft(example ? null : JSON.stringify(draft));
    setAltIndex(0);
    setSaved(null);
    setFileDirty(example); setFileStatus("");
    setRun(null);
    setRuns([]);
    setTab("project");
    setLibraryOpen(false);
    setBaselineGroup("Volymer");
    setAlternativeGroup("Om åtgärden");
  };
  const exportFile = async () => {
    if (!project) return;
    // Acquire the file handle while the browser still has the user's click gesture.
    const suggestedName = (project.name || "Analys").replace(/[<>:"/\\|?*]/g, "-").slice(0, 100) + ".tsvanalys";
    let handle: any = null;
    if ((window as any).showSaveFilePicker) {
      try { handle = await (window as any).showSaveFilePicker({ suggestedName, types: [{ description: "Tillskottsvattenanalys", accept: { "application/json": [".tsvanalys"] } }] }); }
      catch (e) { if ((e as Error).name === "AbortError") return false; throw e; }
    }
    // Let queued scenario/presentation writes complete before taking the snapshot.
    for (let attempt = 0; pendingRef.current > 0 && attempt < 120; attempt++) await new Promise(resolve => setTimeout(resolve, 250));
    if (pendingRef.current > 0) throw new Error("En analys håller fortfarande på att sparas. Försök igen när beräkningen är klar.");
    const p = dirty || !saved ? await save() : saved;
    const response = await fetch(`/api/projects/${p.id}/file`);
    if (!response.ok) throw new Error("Analysfilen kunde inte skapas.");
    const blob = await response.blob();
    if (handle) {
      const writable = await handle.createWritable();
      try { await writable.write(blob); await writable.close(); }
      catch (e) { await writable.abort().catch(() => {}); throw e; }
      setFileStatus(`Sparad till fil ${new Date().toLocaleTimeString("sv-SE")}`);
    } else {
      const url = URL.createObjectURL(blob), link = document.createElement("a"); link.href = url; link.download = suggestedName; link.click(); setTimeout(() => URL.revokeObjectURL(url), 30000);
      setFileStatus("Analysfilen har skickats för nedladdning. Kontrollera filen i Hämtade filer.");
    }
    setFileDirty(false); setMessage(handle ? "Hela analysen har sparats till fil." : "Analysfilen är klar för nedladdning. Kontrollera att webbläsaren har sparat filen.");
    return true;
  };
  const chooseImport = () => guard(async () => { fileInput.current?.click(); });
  const importFile = (file: File) => execute(async () => {
    if (file.size > 30_000_000) throw new Error("Analysfilen är för stor (högst 30 MB).");
    const raw = await file.text();
    try { JSON.parse(raw); } catch { throw new Error("Filen kunde inte läsas. Välj en .tsvanalys-fil från programmet."); }
    // Send the original JSON bytes: JS would rewrite 2.0 as 2 and invalidate the checksum.
    const imported = await api("/import", "POST", raw, true);
    await refresh(); await load(imported.id);
    setFileStatus("Öppnad från fil: " + file.name);
    setMessage("Analysen har öppnats som en separat kopia. Tidigare projekt och sparade resultat finns kvar.");
  });
  const patch = (change: Partial<Project>) =>
    setProject((p) => (p ? { ...p, ...change } : p));
  const updateAlt = (index: number, change: Partial<Alternative>) => {
    if (project)
      patch({
        alternatives: project.alternatives.map((a, i) =>
          i === index ? { ...a, ...change } : a,
        ),
      });
  };
  const apply = (entry: any, target: string) => {
    if (!project) return;
    const newP = structuredClone(project);
    const params =
      target === "baseline"
        ? newP.baseline
        : newP.alternatives.find((a) => a.id === target)!.params;
    Object.entries(entry.result.apply).forEach(
      ([key, value]) =>
        (params[key] = {
          ...(typeof value === "object"
            ? (value as P)
            : { low: null, high: null, mode: value as number }),
          source: "Beräkningshjälp: " + helperDefinitions[entry.kind].name,
          note: entry.result.note,
        }),
    );
    newP.helpers.push({ ...entry, target });
    setProject(newP);
    setMessage(
      "Stödvärdet har förts över. Spara projektet för att behålla det.",
    );
  };
  const calculateProject = () =>
    execute(async () => {
      setFieldIssues([]);
      const p = dirty || !saved ? await save() : saved;
      const r = await api("/projects/" + p.id + "/calculate", "POST", {
        revision: p.revision,
      });
      setRun(r);
      setFileDirty(true);
      setRuns(await api("/projects/" + p.id + "/runs"));
      setTab("results");
    });
  const baselineGroups = [
    ...new Set<string>((catalog?.baseline || []).map((f: Field) => f[3])),
  ];
  const alternativeGroups = [
    "Om åtgärden",
    ...new Set<string>((catalog?.alternative || []).map((f: Field) => f[3]).filter((g:string)=>g!=="Övrigt")),
    "Övrigt",
  ];
  const groupStatus = (group: string, alternative = false) => {
    if (!project) return "";
    if (!alternative && project.excluded_groups?.includes(group))
      return "Inte aktuellt";
    const fields: Field[] =
      (alternative ? catalog?.alternative : catalog?.baseline) || [];
    const params = alternative
      ? project.alternatives[altIndex]?.params
      : project.baseline;
    const members = fields.filter((f) => f[3] === group);
    const prefix = alternative ? `alternatives.${altIndex}.` : "baseline.";
    if (
      [...fieldIssues, ...(completion?.snapshot === snapshot ? completion.fields : [])].some(
        (issue) =>
          issue.path.startsWith(prefix) &&
          (members.some((f) => issue.path.endsWith("." + f[0])) ||
            (group === "Om åtgärden" && !issue.path.includes(".params.") && !issue.path.endsWith(".shares")) ||
            (group === "Effekter" && issue.path.endsWith(".shares"))),
      ) ||
      (!alternative &&
        group === "Källaröversvämningar" &&
        fieldIssues.some((i) => i.path === "small_share"))
    )
      return "Kontrollera";
    if (alternative && !project.alternatives[altIndex]?.active) return "Inte aktuellt";
    if (!members.length) {
      const a = project.alternatives[altIndex];
      return !a?.name?.trim() || a.start == null || a.end == null ? "Komplettera" : "Klart";
    }
    if (alternative && group === "Effekter" && project.alternatives[altIndex].shares.some(v=>v==null)) return "Komplettera";
    const included = members.filter(
      ([key]) =>
        !params?.[key]?.excluded &&
        !(
          alternative &&
          ((key === "flood_reduction" &&
            project.excluded_groups?.includes("Källaröversvämningar")) ||
            (key === "overflow_reduction" &&
              project.excluded_groups?.includes("Bräddning")))
        ),
    );
    if (!included.length) return "Inte aktuellt";
    const missing = included.filter(
      ([key]) => params?.[key]?.mode == null,
    ).length;
    return missing
      ? `${missing} uppgifter saknas`
      : "Klart";
  };
  const inputNavigation = () => {
    if (!project) return null;
    const issues = completion?.snapshot === snapshot ? completion.fields : fieldIssues;
    const entries: {label:string;path:string;status:string}[] = [];
    const entry = (label:string,path:string, paths:string[], excluded=false) => {
      const found = issues.filter(i=>paths.some(p=>i.path===p || i.path.startsWith(p+".")));
      entries.push({label,path:found[0]?.path || path,status:excluded ? "Inte aktuellt" : found.length ? `${new Set(found.map(i=>i.path)).size} uppgifter saknas / kontrollera` : "Klart"});
    };
    entry("Projekt", "name", ["name","analysis"]);
    baselineGroups.forEach(g=> {
      const fields:Field[]=catalog.baseline.filter((f:Field)=>f[3]===g);
      entry("Nuläge · " + (g==="Volymer"?"Volym":g),"baseline."+fields[0][0],fields.map(f=>"baseline."+f[0]).concat(g==="Källaröversvämningar"?["small_share"]:[]),project.excluded_groups?.includes(g) || fields.every(f=>project.baseline[f[0]].excluded));
    });
    project.alternatives.forEach((a,i)=>entry(`Åtgärd ${i+1} · ${a.name}`,`alternatives.${i}.name`,[`alternatives.${i}`],!a.active));
    return <GroupNav groups={entries.map(e=>e.label)} active="" status={g=>entries.find(e=>e.label===g)!.status}
      onChange={g=>goToIssue(entries.find(e=>e.label===g)!.path)} />;
  };
  const move = (direction: number) => {
    const groups =
      tab === "baseline"
        ? baselineGroups
        : tab === "alternatives"
          ? alternativeGroups
          : [];
    const current = tab === "baseline" ? baselineGroup : alternativeGroup;
    const index = groups.indexOf(current) + direction;
    if (groups.length && index >= 0 && index < groups.length) {
      (tab === "baseline" ? setBaselineGroup : setAlternativeGroup)(
        groups[index],
      );
    } else {
      const next = steps[steps.findIndex(([key]) => key === tab) + direction];
      if (next) {
        setTab(next[0]);
        if (next[0] === "baseline")
          setBaselineGroup(
            direction > 0
              ? baselineGroups[0]
              : baselineGroups[baselineGroups.length - 1],
          );
        if (next[0] === "alternatives")
          setAlternativeGroup(
            direction > 0
              ? alternativeGroups[0]
              : alternativeGroups[alternativeGroups.length - 1],
          );
      }
    }
    window.scrollTo({ top: 0 });
  };
  const nextLabel =
    tab === "baseline"
      ? baselineGroups[baselineGroups.indexOf(baselineGroup) + 1] || "Åtgärder"
      : tab === "alternatives"
        ? alternativeGroups[alternativeGroups.indexOf(alternativeGroup) + 1] ||
          "Granska"
        : tab === "results" ? "Känslighetsanalys" : "Nuläge";
  const alt = project?.alternatives[altIndex];
  const shareComplete =
    !!alt &&
    alt.shares.every((v) => typeof v === "number" && Number.isFinite(v));
  const shareSum = shareComplete
    ? alt!.shares.reduce((a, b) => a + b, 0)
    : null;
  const sharesInvalid =
    !shareComplete ||
    alt!.shares.some((v) => v < 0 || v > 100) ||
    Math.abs(shareSum! - 100) > 1e-8;
  const shareError = !shareComplete
    ? "Ange både grundvattenpåverkan och trög regnpåverkan."
    : "Andelarna måste ligga mellan 0 och 100 %. Grundvattenpåverkan och trög regnpåverkan får tillsammans vara högst 100 %.";
  return (
    <div className={"app guided-app" + (libraryOpen ? " library-open" : "")}>
      <input className="import-input" ref={fileInput} type="file" accept=".tsvanalys,.json" aria-label="Importera analysfil" onChange={e => { const file = e.target.files?.[0]; e.target.value = ""; if (file) importFile(file); }} />
      {leaveAction && <div className="save-dialog-backdrop">
        <section role="dialog" aria-modal="true" aria-labelledby="save-dialog-title" className="save-dialog">
          <h2 id="save-dialog-title">Spara innan du lämnar?</h2>
          <p>Det finns ändringar som ännu inte har sparats till analysfil. Välj en flyttbar fil eller spara projektet lokalt på denna dator.</p>
          <p>Fortsätt utan att spara kastar ändringar som inte sparats lokalt. Redan sparade projekt och resultat finns kvar.</p>
          <div className="save-dialog-actions">
            <button className="primary" disabled={busy || analysisPending > 0} onClick={() => execute(async () => {
              if (await exportFile()) { const action = leaveAction; setLeaveAction(null); await action(); }
            })}>Spara fil och fortsätt</button>
            <button disabled={busy || analysisPending > 0} onClick={() => execute(async () => {
              if (dirty || !saved) await save(); const action = leaveAction; setLeaveAction(null); await action();
            })}>Spara lokalt och fortsätt</button>
            <button disabled={busy || analysisPending > 0} onClick={() => execute(async () => {
              const action = leaveAction;
              localStorage.removeItem("tsv-v031-recovery"); setRecovery(null);
              setLeaveAction(null); await action();
            })}>Fortsätt utan att spara</button>
            <button disabled={busy} onClick={() => setLeaveAction(null)}>Avbryt</button>
          </div>
        </section>
      </div>}
      <aside
        className="sidebar no-print"
        aria-label="Projektbibliotek"
        hidden={!libraryOpen}
      >
        <button onClick={() => setLibraryOpen(false)}>
          Stäng projektlistan ×
        </button>
        <a className="brand" href="/">
          Tillskottsvatten<span>VÄRDERING</span>
        </a>
        <p className="side-caption">Samhällsekonomiskt beslutsstöd</p>
        <button
          className="primary"
          disabled={busy}
          onClick={() => guard(() => create())}
        >
          + Nytt projekt
        </button>
        <button disabled={busy} onClick={() => guard(() => create(true))}>
          Öppna syntetiskt typfall
        </button>
        <button disabled={busy} onClick={chooseImport}>Öppna analys från fil</button>
        <div className="side-heading">MINA PROJEKT</div>
        <label className="check">
          <input
            type="checkbox"
            checked={showArchived}
            onChange={(e) => setShowArchived(e.target.checked)}
          />
          Visa arkiverade
        </label>
        <div className="project-list">
          {projects
            .filter((x) => showArchived || !x.archived)
            .map((p) => (
              <button
                disabled={busy}
                key={p.id}
                className={saved?.id === p.id ? "selected" : ""}
                onClick={() => {
                  guard(() => load(p.id));
                }}
              >
                <strong>{p.name}</strong>
                <small>
                  {p.archived ? "Arkiverat · " : ""}
                  {p.area || "Inget område angivet"}
                </small>
                <small>{new Date(p.updated).toLocaleDateString("sv-SE")}</small>
              </button>
            ))}
        </div>
        <div className="side-footer">
          <button
            disabled={busy}
            onClick={() =>
              execute(async () => {
                const b = await api("/backup", "POST", {});
                setBackups(await api("/backups"));
                setMessage("Säkerhetskopia skapad: " + b.file);
              })
            }
          >
            Säkerhetskopiera
          </button>
          <button
            disabled={busy}
            onClick={() =>
              execute(async () => setBackups(await api("/backups")))
            }
          >
            Visa säkerhetskopior
          </button>
          {backups.length > 0 && (
            <>
              <label className="field">
                Säkerhetskopia
                <select
                  value={backupChoice}
                  onChange={(e) => setBackupChoice(e.target.value)}
                >
                  <option value="">Välj en kopia</option>
                  {backups.map((b) => (
                    <option key={b}>{b}</option>
                  ))}
                </select>
              </label>
              <button
                disabled={!backupChoice || busy}
                onClick={() =>
                  execute(async () => {
                    const r = await api("/restore", "POST", {
                      file: backupChoice,
                    });
                    await refresh();
                    setMessage(
                      `${r.restored} projekt återställda som nya kopior. Befintliga projekt finns kvar.`,
                    );
                  })
                }
              >
                Återställ som nya projekt
              </button>
            </>
          )}
          <small>Lokalt på din dator</small>
        </div>
      </aside>
      <main>
        <div className="toolbar no-print">
          <button
            aria-expanded={libraryOpen}
            onClick={() => setLibraryOpen(!libraryOpen)}
          >
            Mina projekt
          </button>
          <strong className="toolbar-title">
            Tillskottsvattenvärdering <small>0.3.2</small>
          </strong>
          <span className={"status " + (dirty ? "unsaved" : "")}>
            {busy
              ? "Arbetar…"
              : dirty
                ? "Osparade ändringar"
                : saved
                  ? "Sparat"
                  : project ? "Nytt projekt" : "Inget projekt öppet"}
          </span>
          <div>
            <button
              disabled={!project || busy || analysisPending > 0}
              onClick={() => execute(async () => { await exportFile(); })}
            >Spara analys som fil</button>
            <button
              disabled={!project || busy}
              onClick={() =>
                execute(async () => {
                  await save();
                  setFileDirty(true);
                  setMessage("Projektet är sparat.");
                })
              }
            >
              Spara projekt
            </button>
            <button
              className="primary"
              disabled={
                !project ||
                busy ||
                (tab === "review" &&
                  (review?.snapshot !== snapshot ||
                    !!review?.errors.length ||
                    !!reviewError))
              }
              onClick={() =>
                tab === "review" ? calculateProject() : setTab("review")
              }
            >
              {busy
                ? "Arbetar…"
                : tab === "review"
                  ? "Beräkna"
                  : "Granska underlaget"}
            </button>
          </div>
        </div>
        {project && <div className="save-file-status no-print"><span>{analysisPending > 0 ? "Sparar analysdata…" : dirty || fileDirty ? "Ändringar finns som inte sparats till analysfil." : fileStatus || (saved ? "Projektet finns sparat lokalt. Spara en analysfil för en flyttbar kopia." : "Nytt projekt. Spara projektet eller en analysfil när du vill behålla det.")}</span>{fileStatus && (dirty || fileDirty) && <span>{fileStatus}</span>}</div>}
        {recovery && !project && <section className="file-recovery"><strong>Ett osparat utkast finns från {new Date(recovery.date).toLocaleString("sv-SE")}.</strong><button onClick={() => execute(async () => { let prior = null; if (recovery.savedId) { try { prior = await api("/projects/" + recovery.savedId); } catch { /* Recover as a new project if the old database is unavailable. */ } } setSaved(prior?.revision === recovery.savedRevision ? prior : null); setProject(recovery.project); setFileDirty(true); setRecovery(null); })}>Återställ utkast</button><button onClick={() => { localStorage.removeItem("tsv-v031-recovery"); setRecovery(null); }}>Ta bort återställningskopian</button></section>}
        {message && (
          <div role="alert" className="message no-print">
            <button
              aria-label="Stäng meddelande"
              onClick={() => setMessage("")}
            >
              ×
            </button>
            {message}
          </div>
        )}
        {!project ? (
          <div className="welcome">
            <p className="eyebrow">FRÅN UNDERLAG TILL BESLUT</p>
            <h1>
              Värdera åtgärder
              <br />
              mot tillskottsvatten.
            </h1>
            <p>
              Jämför nyttor och kostnader, undersök osäkerheter och samla dina
              värderingsprojekt på ett ställe.
            </p>
            <button className="primary" onClick={() => guard(() => create())}>
              Skapa ditt första projekt
            </button>
            <button onClick={chooseImport}>Öppna analys från fil</button>
            <p className="muted">
              Du kan också öppna ett syntetiskt typfall för att prova hela
              flödet.
            </p>
          </div>
        ) : (
          <>
            <nav className="tabs no-print" aria-label="Projektets delar">
              {steps.map(([key, label], index) => (
                <button
                  key={key}
                  className={tab === key ? "selected" : ""}
                  aria-current={tab === key ? "step" : undefined}
                  onClick={() => setTab(key)}
                >
                  <span className="step-number">{index + 1}</span>
                  {label}
                  {stepComplete(key) && (
                    <span className="step-complete" role="img" aria-label="Klart"
                      title={key === "results" ? "Resultatet motsvarar aktuella indata" : "Ifyllt och utan upptäckta indatafel. Källor och antaganden behöver fortfarande bedömas."}>✓</span>
                  )}
                  {fieldIssues.some((e) =>
                    key === "project"
                      ? e.path === "name" || e.path.startsWith("analysis.")
                      : key === "baseline"
                        ? /^(baseline|small_share)/.test(e.path)
                        : key === "alternatives"
                          ? e.path.startsWith("alternatives")
                          : false,
                  )
                    ? " · Fel"
                    : ""}
                </button>
              ))}
            </nav>
            {fieldIssues.length > 0 && (
              <p className="validation-summary" role="status">
                Markerade fält behöver kontrolleras. Effekterna jämförs direkt
                med nuläget. Öppna Granska igen för att uppdatera övriga fel.
              </p>
            )}
            <IssueContext.Provider value={fieldIssues}>
              <fieldset className="content editor" disabled={busy}>
                {tab === "project" && (
                  <>
                    <header className="intro">
                      <p className="eyebrow">VÄRDERINGSPROJEKT</p>
                      <h1>Projekt och förutsättningar</h1>
                      <p>
                        Börja med projektets namn. Arbetet sparas först när du
                        väljer Spara projekt eller Beräkna.
                      </p>
                    </header>
                    <section className="card">
                      <FieldValidation path={"name"}>
                        <label className="field">
                          Projektnamn
                          <input
                            value={project.name}
                            aria-required="true" className={!project.name.trim() ? "missing-input" : ""}
                            onChange={(e) => patch({ name: e.target.value })}
                          />
                        </label>
                      </FieldValidation>
                      <label className="field">
                        Ansvarig person
                        <input value={project.responsible || ""} maxLength={200}
                          onChange={e => patch({responsible: e.target.value})} />
                      </label>
                      <label className="field">
                        Beskrivning och anteckningar
                        <textarea
                          rows={5}
                          value={project.notes}
                          onChange={(e) => patch({ notes: e.target.value })}
                        />
                      </label>
                      {saved && (
                        <div className="actions">
                          <button
                            onClick={() => {
                              guard(async () => {
                                  const p = await api(
                                    "/projects/" + saved.id + "/copy",
                                    "POST",
                                    {},
                                  );
                                  await refresh();
                                  await load(p.id);
                                });
                            }}
                          >
                            Kopiera sparat projekt
                          </button>
                          <button
                            onClick={() =>
                              execute(async () => {
                                await api(
                                  "/projects/" + saved.id + "/archive",
                                  "POST",
                                  { archived: !saved.archived },
                                );
                                setSaved({
                                  ...saved,
                                  archived: saved.archived ? 0 : 1,
                                });
                                await refresh();
                              })
                            }
                          >
                            {saved.archived
                              ? "Återställ från arkiv"
                              : "Arkivera projekt"}
                          </button>
                        </div>
                      )}
                    </section>
                    <section className="card">
                      <h2>Analysens förutsättningar</h2>

                      <div className="grid">
                        {(
                          [
                            ["start", "Startår", "år"],
                            ["end", "Slutår", "år"],
                            ["rate", "Diskonteringsränta", "%"],

                          ] as const
                        ).map(([k, l, u]) => (
                          <NumberField
                            key={k}
                            helpKey={k}
                            label={l}
                            unit={u}
                            errorPath={"analysis." + k}
                            value={project.analysis[k]}
                            onChange={(v) =>
                              patch({
                                analysis: { ...project.analysis, [k]: v },
                              })
                            }
                          />
                        ))}
                      </div>
                      <div className="carbon-setting">
                        <label className="check"><input type="checkbox" checked={project.analysis.carbon_asek ?? false}
                          onChange={e=>patch({analysis:{...project.analysis,carbon_asek:e.target.checked}})} />Använd Trafikverkets ASEK 8.1</label>
                        {project.analysis.carbon_asek ? <p className="asek-value"><strong>{fmt(catalog.asek.values[String(Math.min(2105,Math.max(2019,project.analysis.start)))],2)} kr/kg CO₂e</strong> vid startåret. Värdet följer sedan utsläppsåret.</p> :
                          <NumberField label="Koldioxidvärdering" unit="kr/kg CO₂e" value={project.analysis.carbon} errorPath="analysis.carbon"
                            onChange={v=>patch({analysis:{...project.analysis,carbon:v}})} />}
                        <FieldInfo label="Koldioxidvärdering" helpKey="carbon" />
                      </div>
                      <details
                        className="calculation-settings"
                        open={
                          fieldIssues.some((e) =>
                            ["analysis.seed", "analysis.iterations"].includes(
                              e.path,
                            ),
                          )
                            ? true
                            : undefined
                        }
                      >
                        <summary>Beräkningsinställningar</summary>
                        <p>
                          Slumpfröet gör beräkningen reproducerbar. Fler
                          simuleringar ger stabilare numeriska resultat men gör
                          inte antagandena säkrare.
                        </p>
                        <div className="grid">
                          <NumberField
                            label="Slumpfrö"
                            helpKey="seed"
                            errorPath="analysis.seed"
                            value={project.analysis.seed}
                            onChange={(v) =>
                              patch({
                                analysis: {
                                  ...project.analysis,
                                  seed: v as number,
                                },
                              })
                            }
                          />
                          <FieldValidation path={"analysis.iterations"}>
                            <label className="field">
                              Simuleringar
                              <select
                                value={project.analysis.iterations}
                                onChange={(e) =>
                                  patch({
                                    analysis: {
                                      ...project.analysis,
                                      iterations: Number(e.target.value),
                                    },
                                  })
                                }
                              >
                                <option value={1000}>1 000</option>
                                <option value={10000}>10 000</option>
                              </select>
                            </label>
                            <FieldInfo
                              label="Simuleringar"
                              helpKey="iterations"
                            />
                          </FieldValidation>
                        </div>
                      </details>
                    </section>
                    <section className="card">
                      <h2>Så används modellen</h2>
                      <p>
                        Jämför upp till tre åtgärder med nuläget. Analysen
                        omfattar kommunens kostnader och effekter för resten av
                        samhället och är en del av ett bredare beslutsunderlag.
                      </p>
                      <p>
                        Börja med tillgängliga uppgifter och förbättra
                        underlaget stegvis. Prioritera poster som är osäkra
                        eller har stor påverkan på resultatet. Välj ”inte aktuellt”; tomma fält betyder
                        att uppgifter saknas. Arbetet kan sparas även när det är
                        ofullständigt.
                      </p>
                      <p className="notice">
                        Versionen är under verifiering mot Excel-grundfilen.
                        ARV-hjälpen använder en dokumenterad rekonstruktion.
                      </p>
                    </section>
                  </>
                )}
                {tab === "baseline" && (
                  <>
                    <header className="intro">
                      <h1>Nuläge</h1>
                      <p>
                        Gemensamma förutsättningar för alla åtgärder. Min och
                        max beskriver osäkerheten, inte årets variation.
                      </p>
                    </header>
                    <div className="guide-layout">
                      <GroupNav
                        groups={baselineGroups}
                        active={baselineGroup}
                        onChange={setBaselineGroup}
                        status={(group) => groupStatus(group)}
                      />
                      <div className="guide-form">
                        <Parameters
                          activeGroup={baselineGroup}
                          examples={catalog.examples}
                          groupContent={(group) =>
                            group === "Källaröversvämningar" ? (
                              <div className="flood-shares">
                                <h3>Fördelning av översvämmade byggnader</h3>
                                <div className="grid">
                                  {" "}
                                  <NumberField
                                    helpKey="small_share"
                                    errorPath="small_share"
                                    label="Andel mindre byggnader bland de översvämmade"
                                    unit="%"
                                    value={project.small_share}
                                    onChange={(v) =>
                                      patch({ small_share: v as number })
                                    }
                                  />
                                  <div className="field">
                                    Andel större byggnader
                                    <strong>
                                      {fmt(100 - project.small_share, 2)} %
                                    </strong>
                                  </div>
                                </div>
                              </div>
                            ) : null
                          }
                          support={(key) => {
                            const kind = { floods: "flood", arv_ground: "arv" }[
                              key
                            ];
                            return kind ? (
                              <FieldSupport
                                project={project}
                                kind={kind}
                                target="baseline"
                                onApply={apply}
                                notify={setMessage}
                              />
                            ) : null;
                          }}
                          excludedGroups={project.excluded_groups || []}
                          onGroupToggle={(group, excluded) => {
                            patch({
                              excluded_groups: excluded
                                ? [...(project.excluded_groups || []), group]
                                : (project.excluded_groups || []).filter(
                                    (g) => g !== group,
                                  ),
                            });
                            setFieldIssues([]);
                          }}
                          errorScope="baseline"
                          fields={catalog?.baseline || []}
                          values={project.baseline}
                          onChange={(k, p) =>
                            patch({ baseline: { ...project.baseline, [k]: p } })
                          }
                        />
                      </div>
                    </div>
                  </>
                )}
                {tab === "alternatives" && alt && (
                  <>
                    <header className="intro">
                      <h1>Åtgärder</h1>
                      <p>
                        Varje alternativ jämförs med samma nuläge. Nyttor och
                        löpande kostnader börjar året efter färdigställandet.
                      </p>
                    </header>
                    <div className="subnav">
                      {project.alternatives.map((a, i) => (
                        <button
                          key={a.id}
                          className={i === altIndex ? "selected" : ""}
                          onClick={() => setAltIndex(i)}
                        >
                          {a.name}
                          {!a.active ? " · inaktiv" : ""}
                          {fieldIssues.some((e) =>
                            e.path.startsWith("alternatives." + i + "."),
                          )
                            ? " · Fel"
                            : ""}
                        </button>
                      ))}
                    </div>
                    <div className="guide-layout">
                      <GroupNav
                        groups={alternativeGroups}
                        active={alternativeGroup}
                        onChange={setAlternativeGroup}
                        status={(group) => groupStatus(group, true)}
                      />
                      <div className="guide-form">
                        {!alt.active && (
                          <p className="notice">
                            Detta alternativ är inaktivt och ingår inte i
                            beräkningen. Aktivera det under Om åtgärden.
                          </p>
                        )}
                        {alternativeGroup === "Om åtgärden" && (
                          <section className="card">
                            <FieldValidation path="alternatives">
                              <label className="check">
                                <input
                                  type="checkbox"
                                  checked={alt.active}
                                  onChange={(e) =>
                                    updateAlt(altIndex, {
                                      active: e.target.checked,
                                    })
                                  }
                                />
                                Ta med i analysen
                              </label>
                            </FieldValidation>
                            <FieldValidation
                              path={"alternatives." + altIndex + ".name"}
                            >
                              <label className="field">
                                Namn på åtgärden
                                <input
                                  value={alt.name}
                                  aria-required={alt.active} className={alt.active && !alt.name.trim() ? "missing-input" : ""}
                                  onChange={(e) =>
                                    updateAlt(altIndex, {
                                      name: e.target.value,
                                    })
                                  }
                                />
                              </label>
                            </FieldValidation>
                            <div className="grid">
                              <NumberField
                                errorPath={
                                  "alternatives." + altIndex + ".start"
                                }
                                helpKey="build_start"
                                label="Byggstart"
                                required={alt.active}
                                value={alt.start}
                                onChange={(v) =>
                                  updateAlt(altIndex, { start: v as number })
                                }
                              />
                              <NumberField
                                errorPath={"alternatives." + altIndex + ".end"}
                                helpKey="build_end"
                                label="Färdigställande"
                                required={alt.active}
                                value={alt.end}
                                onChange={(v) =>
                                  updateAlt(altIndex, { end: v as number })
                                }
                              />
                            </div>

                          </section>
                        )}
                        {alternativeGroup !== "Om åtgärden" && (
                          <Parameters
                            activeGroup={alternativeGroup}
                            baseline={project.baseline}
                            key={alt.id}
                            afterParameter={key => key === "volume_reduction" ? <div className="water-distribution">
                            <h3>Fördelning av borttaget tillskottsvatten</h3>
                            <p>
                              Andelarna gäller den volym som åtgärden tar bort,
                              inte allt vatten i nuläget.
                            </p>
                            <div
                              className={
                                "grid share-fields" +
                                (sharesInvalid ? " shares-invalid" : "")
                              }
                              role="group"
                              aria-label="Fördelning av borttaget tillskottsvatten"
                              data-field-path={
                                "alternatives." + altIndex + ".shares"
                              }
                              aria-describedby={sharesInvalid ? "share-total" : undefined}
                              title={sharesInvalid ? shareError : undefined}
                            >
                              {[
                                "Grundvattenpåverkan",
                                "Trög regnpåverkan",
                                "Snabb regnpåverkan",
                              ].map((label, i) => (
                                <NumberField
                                  key={alt.id + i}
                                  label={label}
                                  required={alt.active}
                                  unit="%"
                                  value={alt.shares[i]}
                                  readOnly={i === 2}
                                  invalid={sharesInvalid}
                                  onChange={(v) => {
                                    if (i === 2) return;
                                    const shares = [...alt.shares];
                                    shares[i] = v as number;
                                    shares[2] = (
                                      typeof shares[0] === "number" &&
                                      typeof shares[1] === "number"
                                        ? Math.round(
                                            (100 - shares[0] - shares[1]) *
                                              1e10,
                                          ) / 1e10
                                        : null
                                    ) as number;
                                    updateAlt(altIndex, { shares });
                                  }}
                                />
                              ))}
                            </div>
                            {sharesInvalid && <p id="share-total" className="field-error" role="status">{shareError}</p>}
                            </div> : null}
                            support={(key) => {
                              const kind = {
                                construction_co2: "climate",
                                traffic: "traffic",
                              }[key];
                              return kind ? (
                                <FieldSupport
                                  key={alt.id + kind}
                                  project={project}
                                  kind={kind}
                                  target={alt.id}
                                  onApply={apply}
                                  notify={setMessage}
                                />
                              ) : null;
                            }}
                            excludedGroups={project.excluded_groups || []}
                            requiredFields={alt.active}
                            errorScope={"alternatives." + altIndex + ".params"}
                            fields={catalog?.alternative || []}
                            values={alt.params}
                            onChange={(k, p) =>
                              updateAlt(altIndex, {
                                params: { ...alt.params, [k]: p },
                              })
                            }
                          />
                        )}
                      </div>
                    </div>
                  </>
                )}
                {tab === "review" && (
                  <div className="guide-layout">{inputNavigation()}<div className="guide-form">
                    <header className="intro">
                      <p className="eyebrow">STEG 4 · GRANSKA</p>
                      <h1>Är underlaget redo att beräknas?</h1>
                      <p>
                        Kontrollera uppgifter, startvärden och avgränsningar.
                        Kontrollen sparar eller ändrar inte projektet.
                      </p>
                    </header>
                    <section className="card">
                      <h2>Kontroll av indata</h2>
                      {reviewError ? (
                        <p role="alert">
                          Kontrollen kunde inte genomföras: {reviewError}. Öppna
                          Granska igen för att försöka på nytt.
                        </p>
                      ) : review?.snapshot !== snapshot ? (
                        <p role="status">Kontrollerar underlaget…</p>
                      ) : review.errors.length ? (
                        <>
                          <p>Följande behöver rättas innan beräkning:</p>
                          <ul className="review-issues">
                            {review.fields.map((issue, i) => (
                              <li key={i}>
                                <button onClick={() => goToIssue(issue.path)}>
                                  {issue.message} →
                                </button>
                              </li>
                            ))}
                          </ul>
                          {review.errors
                            .filter(
                              (error) =>
                                !review.fields.some((f) => f.message === error),
                            )
                            .map((error) => (
                              <p key={error} className="field-error">
                                {error}
                              </p>
                            ))}
                        </>
                      ) : (
                        <p className="review-ok">
                          ✓ Inga indatafel hittades. Kontrollera fortfarande att
                          antagandena passar området.
                        </p>
                      )}
                    </section>
                    <section className="card">
                      <h2>Det här jämförs</h2>
                      <p>
                        {project.name} · {project.analysis.start}–
                        {project.analysis.end} · {project.analysis.rate} % ränta
                      </p>
                      {project.alternatives.map((a, i) => (
                        <p key={a.id}>
                          <button
                            onClick={() => {
                              setAltIndex(i);
                              setAlternativeGroup("Om åtgärden");
                              setTab("alternatives");
                            }}
                          >
                            {a.name || "Åtgärd utan namn"}
                          </button>{" "}
                          ·{" "}
                          {a.active
                            ? `Ingår · byggår ${a.start}–${a.end}`
                            : "Ingår inte"}
                        </p>
                      ))}
                    </section>
                    <section className="card">
                      <h2>Avgränsningar och källor</h2>
                      <p>
                        Granska särskilt startvärden från Göteborgsexemplet,
                        egna antaganden och poster markerade Inte aktuellt.
                        Ifyllda värden innebär inte att underlaget är
                        kvalitetssäkrat.
                      </p>
                      {project.excluded_groups?.length ? (
                        <p>
                          Hela grupper som inte ingår:{" "}
                          {project.excluded_groups.join(", ")}.
                        </p>
                      ) : (
                        <p>Inga hela grupper har valts bort.</p>
                      )}
                      <details>
                        <summary>
                          Visa alla uppgifter, källor och bortval
                        </summary>
                        <div className="table-scroll">
                          <InputReport
                            project={project}
                            labels={Object.fromEntries(
                              [
                                ...(catalog?.baseline || []),
                                ...(catalog?.alternative || []),
                              ].map((f: Field) => [f[0], `${f[1]} (${f[2]})`]),
                            )}
                          />
                        </div>
                      </details>
                    </section>
                    <p className="notice">
                      Excel-verifiering och slutlig metodgranskning av ARV
                      återstår. Granskningen här kontrollerar indata, inte
                      modellens verksamhetsmässiga giltighet.
                    </p>
                  </div></div>
                )}
                {tab === "results" && (
                  <div className="guide-layout">{inputNavigation()}<div className="guide-form">
                    {runs.length > 0 && (
                      <label className="field no-print">
                        Sparad körning
                        <select
                          value={run?.id || ""}
                          disabled={busy || analysisPending > 0}
                          onChange={(e) =>
                            execute(async () =>
                              setRun(await api("/runs/" + e.target.value)),
                            )
                          }
                        >
                          {runs
                            .filter((x) => x.status === "complete")
                            .map((x) => (
                              <option key={x.id} value={x.id}>
                                {new Date(x.created).toLocaleString("sv-SE")} ·
                                revision {x.revision}
                              </option>
                            ))}
                        </select>
                      </label>
                    )}
                    <Results
                      catalog={catalog}
                      onChanged={(shares) => { setFileDirty(true); if (shares) setRun((current: any) => current?.id === run.id ? { ...current, presentation_allocation: shares } : current); }}
                      onPending={pending}
                      pendingExport={analysisPending > 0}
                      run={run}
                      inputLabels={Object.fromEntries(
                        [
                          ...(catalog?.baseline || []),
                          ...(catalog?.alternative || []),
                        ].map((x: Field) => [x[0], `${x[1]} (${x[2]})`]),
                      )}
                      categories={catalog?.categories || {}}
                      stale={
                        dirty || (!!run && run.revision !== saved?.revision)
                      }
                    />
                    {runs
                      .filter((x) => x.status === "failed")
                      .map((x) => (
                        <p className="notice" key={x.id}>
                          Avbruten körning: {x.error}
                        </p>
                      ))}
                  </div></div>
                )}
                {run?.result && <div hidden={tab !== "sensitivity"}><Sensitivity key={run.id} run={run} enabled={tab === "sensitivity"} request={api} onChanged={() => setFileDirty(true)} onPending={pending} /></div>}
                {tab === "sensitivity" && !run?.result && <section className="card"><h1>Känslighetsanalys</h1><p>Beräkna först ett resultat under Granska. Därefter kan du undersöka hur ändrade antaganden påverkar resultatet.</p><button onClick={() => setTab("review")}>Gå till Granska</button></section>}
                <nav
                  className="workflow-footer no-print"
                  aria-label="Föregående och nästa steg"
                >
                  {tab !== "project" ? (
                    <button onClick={() => move(-1)}>← Tillbaka</button>
                  ) : (
                    <span />
                  )}
                  {tab === "review" ? (
                    <button
                      className="primary"
                      disabled={
                        review?.snapshot !== snapshot ||
                        !!review?.errors.length ||
                        !!reviewError
                      }
                      onClick={calculateProject}
                    >
                      Beräkna och visa resultat →
                    </button>
                  ) : tab !== "sensitivity" ? (
                    <button className="primary" onClick={() => move(1)}>
                      Nästa: {nextLabel} →
                    </button>
                  ) : (
                    <button onClick={() => setTab("review")}>
                      Granska aktuella indata
                    </button>
                  )}
                </nav>
              </fieldset>
            </IssueContext.Provider>
          </>
        )}
      </main>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
