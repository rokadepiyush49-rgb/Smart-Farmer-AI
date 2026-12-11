import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Search, TrendingUp } from "lucide-react";
import { Card, ScreenHeader } from "@/components/ui";

type State = { id: number; name: string };
type Report = { crop: string; state: string; date: string | null; records: { market: string; district: string; price: number }[] };
const crops = ["Wheat", "Soyabean", "Onion", "Cotton", "Tomato", "Potato"];

export default function Market() {
  const [crop, setCrop] = useState("");
  const [state, setState] = useState<number | null>(null);
  const [states, setStates] = useState<State[]>([]);
  const [report, setReport] = useState<Report | null>(null);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [statesError, setStatesError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetch("/api/mandi/states").then((response) => response.ok ? response.json() : Promise.reject())
      .then((data: State[]) => setStates(data))
      .catch(() => setStatesError("State list is unavailable. Try again later."));
  }, []);

  useEffect(() => {
    if (!crop || state === null) return;
    const controller = new AbortController();
    fetch(`/api/mandi/prices?crop=${encodeURIComponent(crop)}&state=${state}`, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw Error("Reported mandi prices are unavailable. Please try again later.");
        return response.json() as Promise<Report>;
      })
      .then(setReport)
      .catch((failure) => { if (!controller.signal.aborted) setError(failure.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [crop, state]);

  const rows = useMemo(() => report?.records.filter((item) =>
    `${item.market} ${item.district}`.toLowerCase().includes(query.trim().toLowerCase())) || [], [report, query]);
  function selectCrop(value: string) { setLoading(state !== null); setReport(null); setError(""); setCrop(value); }
  function selectState(value: number | null) { setLoading(value !== null && !!crop); setReport(null); setError(""); setState(value); }

  return (
    <div className="px-5 pt-6 pb-32">
      <ScreenHeader title="Mandi prices" subtitle="Reported wholesale modal prices · ₹ per quintal" />
      <p className="mt-3 text-sm text-muted">These are reported market prices, not offers from verified buyers. Check the report date and contact the mandi before making a sale.</p>
      <Link to="/workspace" className="mt-4 block rounded-2xl bg-leaf p-4 text-center font-bold text-white">Publish my harvest offer →</Link>

      <div className="mt-5 grid gap-3">
        <label className="text-sm font-bold text-canopy" htmlFor="mandi-state">State or union territory</label>
        <select id="mandi-state" value={state ?? ""} onChange={(event) => selectState(event.target.value ? Number(event.target.value) : null)} className="w-full rounded-2xl bg-surface p-3 text-canopy shadow-soft">
          <option value="">Choose a state</option>
          {states.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
        <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1" aria-label="Commodity">
          {crops.map((item) => <button key={item} type="button" onClick={() => selectCrop(item)} aria-pressed={crop === item}
            className={`shrink-0 rounded-full px-4 py-2.5 text-sm font-bold ${crop === item ? "bg-leaf text-white" : "bg-surface text-canopy"}`}>{item === "Soyabean" ? "Soybean" : item}</button>)}
        </div>
      </div>

      <Card className="mt-4 bg-gradient-to-r from-sun-wash to-cream">
        <div className="flex items-center gap-3">
          <TrendingUp className="h-6 w-6 text-leaf" />
          <div>
            <p className="font-bold text-canopy">{report ? `${report.crop} · ${report.state}` : "Choose a state and crop"}</p>
            <p className="text-sm text-muted">{report?.date ? `Reported ${new Date(`${report.date}T00:00:00+05:30`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" })}` : loading ? "Loading source data…" : "No report selected"}</p>
          </div>
        </div>
      </Card>

      {(error || statesError) && <p role="alert" className="mt-4 rounded-2xl bg-clay-wash p-4 text-sm text-clay">{error || statesError}</p>}
      <label className="mt-5 flex items-center gap-2 rounded-2xl bg-surface px-4 py-3 shadow-soft">
        <Search className="h-5 w-5 text-muted" />
        <input type="search" aria-label="Search mandi or district" placeholder="Search mandi or district" value={query} onChange={(event) => setQuery(event.target.value)} className="min-w-0 flex-1 bg-transparent text-canopy outline-none" />
      </label>
      <p className="mt-4 text-sm text-muted">{loading ? "Loading…" : report ? `${rows.length} reported markets shown` : "Select a state and crop to load reported prices."}</p>
      <div className="mt-3 grid gap-3">
        {rows.map((item, index) => <Card key={`${item.market}-${item.district}-${index}`}>
          <div className="flex justify-between gap-3">
            <div><p className="font-bold text-canopy">{item.market}</p><p className="text-sm text-muted">{item.district}</p></div>
            <p className="shrink-0 font-display text-lg font-extrabold text-leaf">₹{item.price.toLocaleString("en-IN")}</p>
          </div>
        </Card>)}
      </div>
      {!loading && !error && report && rows.length === 0 && <p className="mt-4 text-sm text-muted">No matching reported prices for this selection in the last three days.</p>}
      <a href="https://agmarknet.gov.in/" target="_blank" rel="noreferrer" className="mt-5 inline-block text-sm font-bold text-leaf underline">Source: Government of India Agmarknet ↗</a>
    </div>
  );
}
