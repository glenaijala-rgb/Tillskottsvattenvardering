import React, { useEffect, useRef, useState } from "react";
import "./analysis.css";

type API = (path: string, method?: string, body?: unknown) => Promise<any>;
type Notify = (delta: number) => void;
const fmt = (v: number, digits = 0) => new Intl.NumberFormat("sv-SE", { maximumFractionDigits: digits }).format(v);
const same = (a: any, b: any) => JSON.stringify(a) === JSON.stringify(b);
const amount = (v: number, unit: string) => `${fmt(v, unit === "st/år" || unit.includes("kg") || unit === "%" || unit === "procentenheter" ? 2 : 0)} ${unit}`;

export function BenefitDistribution({ run, categories, defaults, descriptions, request, onChanged, onPending }: {
  run: any; categories: Record<string, string>; defaults: Record<string, number>; descriptions: Record<string, string>;
  request: API; onChanged: (shares?: Record<string, number>) => void; onPending: Notify;
}) {
  const [selected, setSelected] = useState(run.result.alternatives[0].id);
  const [mode, setMode] = useState("category");
  const [shares, setShares] = useState<Record<string, number>>({ ...defaults, ...run.input.benefit_allocation, ...run.presentation_allocation });
  const [error, setError] = useState("");
  const queue = useRef(Promise.resolve());
  const current = run.result.alternatives.find((a: any) => a.id === selected) || run.result.alternatives[0];
  const data = current.benefit_distribution;
  const rows = (data?.categories || []).filter((row: any) => row.total !== 0).map((row: any) => ({
    ...row, utility: row.total * shares[row.key] / 100, society: row.total * (1 - shares[row.key] / 100),
  })).sort((a: any, b: any) => b.total - a.total);
  const total = rows.reduce((sum: number, row: any) => sum + row.total, 0);
  const utility = rows.reduce((sum: number, row: any) => sum + row.utility, 0);
  const actors = [{ key: "utility", name: "VA-huvudman", value: utility }, { key: "society", name: "Övriga samhället", value: total - utility }];
  const update = (key: string, value: number) => {
    if (!Number.isFinite(value) || value < 0 || value > 100) return;
    const next = { ...shares, [key]: value }; setShares(next); setError(""); onPending(1);
    queue.current = queue.current.catch(() => {}).then(async () => {
      try { await request(`/runs/${run.id}/sensitivity-state`, "PUT", { allocation: next }); onChanged(next); }
      catch (e) { setError(`Aktörsfördelningen kunde inte sparas: ${e}`); }
      finally { onPending(-1); }
    });
  };
  return <section className="card benefit-visual">
    <div className="analysis-heading"><div><p className="eyebrow">VEM FÅR NYTTAN?</p><h2>Nyttornas fördelning</h2></div>
      {run.result.alternatives.length > 1 && <label>Åtgärd för nyttofördelning<select value={selected} onChange={e => setSelected(e.target.value)}>{run.result.alternatives.map((a: any) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>}
    </div>
    {!data ? <><p>Den äldre körningen saknar medelvärden för aktörsdiagram. Gör en ny beräkning för att visa dem. De sparade resultaten finns kvar.</p><div className="table-scroll"><table><thead><tr><th>Nyttotyp</th><th>Nuvärde P50, kr</th></tr></thead><tbody>{Object.entries(current.pv_benefit_categories).map(([key, stats]: any) => <tr key={key}><th>{categories[key]}</th><td>{fmt(stats.p50)}</td></tr>)}</tbody></table></div></> : <>
      <p>Förväntad nytta (medelvärde), omräknad till analysens startår. Medelvärden används här så att delarna summerar till totalen. Resultatöversikten visar median P50.</p>
      <div className="actor-cards">{actors.map(a => <article key={a.key} className={a.key}><span className={`actor-dot ${a.key}`} />{a.name}<strong>{fmt(a.value)} kr</strong><small>{total > 0 ? `${fmt(a.value / total * 100, 1)} % av förväntad nytta` : "Ingen beräknad nytta"}</small></article>)}</div>
      <div className="actor-total" role="img" aria-label={`Nyttornas aktörsfördelning: ${actors.map(a => `${a.name} ${fmt(a.value)} kronor`).join(", ")}`}>
        {actors.map(a => <span key={a.key} className={a.key} style={{ width: `${total > 0 ? a.value / total * 100 : 0}%` }} />)}
      </div>
      <div className="analysis-heading"><strong>Förväntad total nytta: {fmt(total)} kr</strong><div className="view-toggle no-print"><button aria-pressed={mode === "category"} onClick={() => setMode("category")}>Per nyttotyp</button><button aria-pressed={mode === "actor"} onClick={() => setMode("actor")}>Per aktör</button></div></div>
      {(mode === "category" ? [{ key: "total", name: "Nyttor per kategori" }] : actors).map(group => {
        const max = Math.max(1, ...rows.map((r: any) => r[group.key]));
        return <div key={group.key} className="benefit-category-group"><h3>{group.name}</h3>{rows.filter((r: any) => r[group.key] !== 0).sort((a: any, b: any) => b[group.key] - a[group.key]).map((r: any) => <div className="benefit-row" key={r.key}>
          <div className="benefit-row-label"><span>{categories[r.key]}</span><strong>{fmt(r[group.key])} kr</strong></div>
          <div className="benefit-track" role="img" aria-label={`${categories[r.key]}: VA-huvudman ${fmt(r.utility)} kronor, Övriga samhället ${fmt(r.society)} kronor`}>
            {group.key === "total" ? <><span className="utility" style={{ width: `${r.utility / max * 100}%` }} /><span className="society" style={{ width: `${r.society / max * 100}%` }} /></> : <span className={group.key} style={{ width: `${r[group.key] / max * 100}%` }} />}
          </div>
          <details className="benefit-description no-print"><summary>Vad avser nyttan?</summary><p>{descriptions[r.key]}</p></details>
        </div>)}</div>;
      })}
      <div className="table-scroll"><table className="benefit-values"><caption>Belopp i kr, medelvärden med två decimaler. Full beräkningsprecision bevaras i analysfilen.</caption><thead><tr><th>Nyttotyp</th><th>VA-huvudman</th><th>Övriga samhället</th><th>Totalt</th></tr></thead><tbody>{rows.map((r: any) => <tr key={r.key}><th>{categories[r.key]}</th><td>{fmt(r.utility, 2)}</td><td>{fmt(r.society, 2)}</td><td>{fmt(r.total, 2)}</td></tr>)}</tbody><tfoot><tr><th>Summa</th><td>{fmt(utility, 2)}</td><td>{fmt(total - utility, 2)}</td><td>{fmt(total, 2)}</td></tr></tfoot></table></div>
      <details className="allocation-settings no-print"><summary>Ändra fördelningen mellan aktörerna</summary><p>Andelen för Övriga samhället blir automatiskt resten. Fördelningen ändrar inte den totala nyttan. Minskat förnyelsebehov och övriga löpande kostnader har VA-huvudman som grundantagande; övriga nyttor har Övriga samhället. Kontrollera fördelningen för ert projekt.</p>
        {rows.map((r: any) => <label key={r.key} className="allocation-row"><span>{categories[r.key]}</span><span><input type="number" min="0" max="100" value={shares[r.key]} aria-label={`${categories[r.key]}, VA-huvudmannens andel`} onChange={e => update(r.key, e.target.valueAsNumber)} /> % VA-huvudman · {fmt(100 - shares[r.key])} % Övriga samhället</span></label>)}
      </details>
    </>}{error && <p className="notice" role="alert">{error}</p>}
  </section>;
}

type Config = { alternative_id: string; rate: number; carbon: number; years: number; water: number; flood: number; overflow: number; investment: number };
const factorKeys: Record<string, string> = { water: "volume_reduction", flood: "flood_reduction", overflow: "overflow_reduction", investment: "investment" };
const definitions = [
  ["rate", "Diskonteringsränta", "%"], ["carbon", "Koldioxidvärdering", "kr/kg CO₂e"], ["years", "Tidshorisont", "år"],
  ["water", "Minskning tillskottsvatten", "m³/år"], ["flood", "Minskning källaröversvämningar", "st/år"],
  ["overflow", "Minskning bräddning", "m³/år"], ["investment", "Åtgärdskostnad – investering", "kr"],
];

export function Sensitivity({ run, request, onChanged, onPending, enabled }: { run: any; request: API; onChanged: () => void; onPending: Notify; enabled: boolean }) {
  const [config, setConfig] = useState<Config | null>(null);
  const [defaults, setDefaults] = useState<Record<string, Config>>({});
  const [entries, setEntries] = useState<any[]>([]);
  const [entry, setEntry] = useState<any>(null);
  const [error, setError] = useState("");
  const [updating, setUpdating] = useState(false);
  const [retry, setRetry] = useState(0);
  const sequence = useRef(0);
  const saving = useRef(Promise.resolve());
  const savedConfig = useRef<Config | null>(null);
  const callbacks = useRef({ onPending, onChanged }); callbacks.current = { onPending, onChanged };
  useEffect(() => {
    if (!enabled || config) return;
    let active = true;
    request(`/runs/${run.id}/sensitivity`).then(data => {
      if (!active) return;
      setDefaults(data.defaults); setEntries(data.entries);
      savedConfig.current = data.state.config || null;
      const restored = data.entries.find((s: any) => s.id === data.state.selected_id) || data.entries[0];
      setEntry(restored || null);
      const candidate = data.state.config || restored?.config;
      setConfig(candidate && data.defaults[candidate.alternative_id] ? candidate : Object.values(data.defaults)[0] as Config);
    }).catch(e => { if (active) setError(String(e)); });
    return () => { active = false; };
  }, [run.id, enabled]);
  useEffect(() => {
    if (!config) return;
    const token = ++sequence.current;
    setError("");
    if (!same(savedConfig.current, config)) {
    callbacks.current.onPending(1);
    saving.current = saving.current.catch(() => {}).then(async () => {
      try { await request(`/runs/${run.id}/sensitivity-state`, "PUT", { config }); savedConfig.current = config; callbacks.current.onChanged(); }
      catch (e) { if (sequence.current === token) setError(`Inställningarna kunde inte sparas: ${e}`); throw e; }
      finally { callbacks.current.onPending(-1); }
    });
    saving.current.catch(() => {});
    }
    const existing = entries.find(s => same(s.config, config));
    if (existing) { setEntry(existing); setUpdating(false); return; }
    setUpdating(true);
    // Include the debounce in pending work so a file cannot omit the latest test.
    callbacks.current.onPending(1);
    let started = false;
    const timer = window.setTimeout(async () => {
      started = true;
      try {
        await saving.current;
        let value: any;
        for (let attempt = 0; attempt < 6; attempt++) {
          try { value = await request(`/runs/${run.id}/sensitivity`, "POST", config); break; }
          catch (e) {
            if (!String(e).includes("En beräkning pågår") || attempt === 5) throw e;
            await new Promise(resolve => setTimeout(resolve, 600));
            if (sequence.current !== token) return;
          }
        }
        callbacks.current.onChanged();
        if (sequence.current !== token) return;
        setEntry(value); setEntries(previous => [value, ...previous]);
        await request(`/runs/${run.id}/sensitivity-state`, "PUT", { selected_id: value.id });
      } catch (e) { if (sequence.current === token) setError(String(e)); }
      finally { if (sequence.current === token) setUpdating(false); callbacks.current.onPending(-1); }
    }, 650);
    return () => { window.clearTimeout(timer); if (!started) callbacks.current.onPending(-1); sequence.current++; };
  }, [config, retry]);
  if (!config) return <section className="card"><h1>Känslighetsanalys</h1><p role="status">{error || "Hämtar grundberäkningen…"}</p></section>;
  const base = defaults[config.alternative_id];
  if (!base) return null;
  const project = run.input, alt = project.alternatives.find((a: any) => a.id === config.alternative_id);
  const original = run.result.alternatives.find((a: any) => a.id === config.alternative_id);
  const current = entry && same(entry.config, config) ? entry.result.alternatives.find((a: any) => a.id === config.alternative_id) : null;
  const valid = !!current && !updating && !error;
  const set = (key: string, value: number) => { if (Number.isFinite(value)) setConfig({ ...config, [key]: value }); };
  const metricDefs = [["costs", "Total kostnad"], ["benefits", "Total nytta"], ["npv", "Totalt nettonuvärde"], ["probability_positive", "Sannolikhet för positivt nettonuvärde"]];
  const minimumYears = Math.max(1, ...project.alternatives.filter((a: any) => a.active).map((a: any) => a.end - project.analysis.start), ...Object.values(project.baseline).map((p: any) => p.derived?.kind === "arv" ? p.derived.values.next_year - project.analysis.start : 1));
  return <div className="report sensitivity-report">
    <header className="intro"><div><p className="eyebrow">STEG 6 · UTFORSKA ANTAGANDEN</p><h1>Känslighetsanalys</h1><p>{project.name} · Grundberäkning {new Date(run.created).toLocaleString("sv-SE")} · revision {run.revision}</p><p><strong>{alt.name}</strong> · Ursprung: {project.analysis.start}–{project.analysis.end}, {fmt(project.analysis.rate, 2)} % ränta.<br/>Ditt test: {project.analysis.start}–{project.analysis.start + config.years}, {fmt(config.rate, 2)} % ränta.</p></div><div className="export-actions no-print">{valid && <a className="button primary" href={`/api/sensitivities/${entry.id}/export/pdf`} download>Exportera känslighetsrapport</a>}<button disabled={!valid} onClick={() => window.print()}>Skriv ut känslighetsanalys</button></div></header>
    <p>Ändra antaganden och jämför med den sparade grundberäkningen. Alla aktiva alternativ räknas om med samma slumpfrö. Effekter och investering ändras för vald åtgärd; ränta, koldioxidvärdering och tidshorisont gäller hela analysen.</p>
    <div className="sensitivity-toolbar no-print"><label>Åtgärd att undersöka<select aria-label="Åtgärd att undersöka" value={config.alternative_id} onChange={e => setConfig(defaults[e.target.value])}>{run.result.alternatives.map((a: any) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
      <button onClick={() => setConfig({ ...base })}>Återställ till ursprungsvärden</button>
      <label>Sparat känslighetstest<select value={valid ? entry.id : ""} onChange={e => { const chosen = entries.find(s => s.id === e.target.value); if (chosen) { setEntry(chosen); setConfig(chosen.config); } }}><option value="">Aktuella reglage</option>{entries.map(s => <option key={s.id} value={s.id}>{new Date(s.created).toLocaleString("sv-SE")} · {project.alternatives.find((a: any) => a.id === s.config.alternative_id)?.name}</option>)}</select></label>
    </div>
    <div className="sensitivity-layout"><section className="card sensitivity-controls" aria-label="Känslighetsreglage">
      <h2>Antaganden att prova</h2><p className="caption">100 % behåller den ursprungliga åtgärdseffekten eller investeringen. Hela osäkerhetsintervallet skalas med samma faktor.</p>
      {definitions.map(([key, label, unit], index) => {
        const factor = key in factorKeys, parameter = alt.params[factorKeys[key]];
        const inherited = key === "flood" && project.excluded_groups?.includes("Källaröversvämningar") || key === "overflow" && project.excluded_groups?.includes("Bräddning");
        const excluded = factor && (parameter.excluded || inherited);
        const originalValue = factor ? (excluded ? 0 : parameter.mode) : (base as any)[key];
        const value = (config as any)[key], actual = factor ? originalValue * value / 100 : value;
        const baseline = project.baseline[{ water: "volume", flood: "floods", overflow: "overflow" }[key] || "volume"];
        const limit = factor && key !== "investment" && (parameter.high ?? parameter.mode) > 0 ? Math.min(1000, Math.floor(100 * (baseline.low ?? baseline.mode) / (parameter.high ?? parameter.mode))) : 1000;
        const min = key === "years" ? minimumYears : 0;
        const max = key === "rate" ? Math.max(10, base.rate, value) : key === "years" ? 100 : key === "carbon" ? Math.max(10, base.carbon * 3, value) : Math.max(100, Math.min(200, limit));
        const step = key === "years" ? 1 : factor ? 1 : key === "rate" ? .1 : .01;
        const disabled = factor && (excluded || originalValue === 0);
        const marker = ((base as any)[key] - min) / (max - min || 1) * 100;
        return <React.Fragment key={key}>{index === 3 && <h3>Vald åtgärd: {alt.name}</h3>}<div className="sensitivity-field">
          <div className="sensitivity-label"><label htmlFor={`sensitivity-${key}`}>{label}</label><span className="exact-input"><input type="number" min={min} max={factor ? limit : max} step={step} disabled={disabled} value={value} aria-label={`${label}, exakt värde`} onChange={e => set(key, e.target.valueAsNumber)} />{factor ? "%" : unit}</span></div>
          <div className="sensitivity-range"><div className="original-label" id={`original-${key}`}>Ursprung: <strong>{amount(originalValue, unit)}</strong></div><input id={`sensitivity-${key}`} type="range" min={min} max={max} step={step} value={Math.min(max, value)} disabled={disabled} aria-describedby={`original-${key}`} aria-valuetext={`${value} ${factor ? "% av ursprungsvärdet, " : ""}${amount(actual, unit)}`} onChange={e => set(key, e.target.valueAsNumber)} /><span className="original-tick" aria-hidden="true" style={{ left: `calc(8px + (100% - 16px) * ${marker / 100})` }} /></div>
          <div className="sensitivity-values"><span>{disabled ? (excluded ? "Inte aktuellt" : "Ursprungsvärdet är noll") : `${min}–${max} ${factor ? "%" : unit}`}</span><strong>Ditt test: {amount(actual, unit)}</strong></div>
          <p className="caption">Skillnad från ursprung: {actual - originalValue > 0 ? "+" : ""}{amount(actual - originalValue, unit === "%" ? "procentenheter" : unit)}</p>
          {key === "carbon" && project.analysis.carbon_asek && <p className="caption">Startårets värde. Hela ASEK-kurvan skalas lika mycket.</p>}
          {key === "years" && <p className="caption">{project.analysis.start}–{project.analysis.start + value}. Byggår och kopplat investeringsår måste rymmas.</p>}
        </div></React.Fragment>;
      })}
    </section><div className="sensitivity-output"><section className="card"><h2>Jämförelse med grundberäkningen</h2><p>Belopp i kronor, nuvärden för hela respektive analysperiod. Median P50. Sannolikhet avser andelen simuleringar där nettonuvärdet är större än noll.</p>
      <p className="calculation-state" role="status">{updating ? "Räknar om med dina antaganden…" : error ? "Kontrollera antagandena nedan." : "Beräkningen är klar och sparad lokalt."}</p>
      {error && <div role="alert" className="notice">{error}<button onClick={() => setRetry(retry + 1)}>Försök igen</button></div>}
      <div className="sensitivity-metrics">{metricDefs.map(([key, label]) => {
        const probability = key === "probability_positive", old = probability ? original[key] * 100 : original[key].p50, changed = valid ? (probability ? current[key] * 100 : current[key].p50) : null;
        const show = (v: number) => `${fmt(v, probability ? 1 : 0)} ${probability ? "%" : "kr"}`;
        return <article key={key}><h3>{label}</h3><span className="metric-origin">Ursprung: {show(old)}</span><strong className="metric-new">{changed === null ? "Inväntar giltigt resultat" : show(changed)}</strong><span>{changed === null ? "" : `${changed - old > 0 ? "+" : ""}${fmt(changed - old, probability ? 1 : 0)} ${probability ? "procentenheter" : "kr"}`}</span></article>;
      })}</div>
      {valid && <div className="table-scroll"><table><caption>Ursprungligt värde, nytt värde och skillnad</caption><thead><tr><th>Resultatmått</th><th>Ursprung</th><th>Ditt test</th><th>Skillnad</th></tr></thead><tbody>{metricDefs.map(([key, label]) => {
        const p = key === "probability_positive", a = p ? original[key] * 100 : original[key].p50, b = p ? current[key] * 100 : current[key].p50;
        return <tr key={key}><th>{label}</th><td>{amount(a, p ? "%" : "kr")}</td><td>{amount(b, p ? "%" : "kr")}</td><td>{fmt(b - a, p ? 1 : 0)} {p ? "procentenheter" : "kr"}</td></tr>;
      })}</tbody></table></div>}
    </section><section className="card"><h3>Grundberäkningen ligger kvar</h3><p>Reglagen ändrar ett separat test. Spara hela analysen till fil för att ta med grundberäkning, inställningar och sparade känslighetstester.</p></section></div></div>
    {valid && <section className="card"><h2>Parametrar i denna känslighetsanalys</h2><div className="table-scroll"><table><thead><tr><th>Parameter</th><th>Ursprung</th><th>Ditt test</th></tr></thead><tbody>{entry.parameters.map((p: any) => <tr key={p.key}><th>{p.label}</th><td>{amount(p.original, p.unit)}</td><td>{amount(p.value, p.unit)}{p.factor !== null ? ` (${fmt(p.factor)} %)` : ""}</td></tr>)}</tbody></table></div></section>}
  </div>;
}
