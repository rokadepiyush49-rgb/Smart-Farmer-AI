import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Card, ScreenHeader } from "@/components/ui";
import { Pressable } from "@/motion/Pressable";
import { useAccount } from "@/hooks/useAccount";
import { useFarmLocation } from "@/hooks/useFarmLocation";
import { getWeather } from "@/services/weather";

type Field = "N" | "P" | "K" | "temperature" | "humidity" | "ph" | "rainfall";
type ModelResult = {
  recommendations: { crop: string; name: string; probability: number }[];
  outOfRange: { feature: Field; value: number; trainedRange: [number, number] }[];
  model: { trainedOn: string; rows: number; crops: number; metrics: { heldOutAccuracy: number; cvAccuracyMean: number } };
};

const fields: [Field, string, string][] = [
  ["N", "Nitrogen (N)", "From your soil test report"], ["P", "Phosphorus (P)", "From your soil test report"], ["K", "Potassium (K)", "From your soil test report"],
  ["ph", "Soil pH", "From your soil test report"], ["temperature", "Temperature (°C)", "Typical for the crop season"],
  ["humidity", "Relative humidity (%)", "Typical for the crop season"], ["rainfall", "Rainfall (mm)", "Expected for the crop season"],
];
const blank: Record<Field, string> = { N: "", P: "", K: "", temperature: "", humidity: "", ph: "", rainfall: "" };
const fromNumber = (value: number | null | undefined) => (value == null ? "" : String(value));

export default function Recommend() {
  const { user, loading } = useAccount();
  const { location } = useFarmLocation();
  const farm = user?.farm;
  const [values, setValues] = useState(blank);
  const [weatherNote, setWeatherNote] = useState("");
  const [match, setMatch] = useState<ModelResult | null>(null);
  const [matchError, setMatchError] = useState("");
  const [matching, setMatching] = useState(false);
  const [answer, setAnswer] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!farm) return;
    queueMicrotask(() => setValues((current) => ({ ...current, N: current.N || fromNumber(farm.soilN), P: current.P || fromNumber(farm.soilP), K: current.K || fromNumber(farm.soilK), ph: current.ph || fromNumber(farm.soilPh) })));
  }, [farm]);

  async function fillFromWeather() {
    if (!location) { setWeatherNote("Select a weather location first."); return; }
    try {
      const weather = await getWeather(location.lat, location.lon);
      setValues((current) => ({ ...current, temperature: String(weather.temp), humidity: String(weather.humidity) }));
      setWeatherNote(`Filled from today's weather at ${location.label}. Today's reading may differ from the season's typical values, so adjust if you know better.`);
    } catch { setWeatherNote("Weather is unavailable right now. Enter the values yourself."); }
  }

  async function runModel(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (matching) return;
    setMatching(true); setMatchError(""); setMatch(null);
    try {
      const response = await fetch("/api/recommend/crop", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(Object.fromEntries(Object.entries(values).map(([key, value]) => [key, Number(value)]))) });
      const result = await response.json();
      if (!response.ok) throw Error(result.error || "Crop recommendation is unavailable.");
      setMatch(result);
    } catch (failure) { setMatchError(failure instanceof Error ? failure.message : "Crop recommendation is unavailable."); }
    finally { setMatching(false); }
  }

  async function plan() {
    if (!farm || busy) return;
    setBusy(true);
    setError("");
    setAnswer("");
    try {
      const weather = location ? await getWeather(location.lat, location.lon).catch(() => null) : null;
      const modelMatch = match ? { inputs: values, topCrops: match.recommendations, inputsOutsideTrainingRange: match.outOfRange.map((item) => item.feature) } : null;
      const question = `A farmer requests preliminary options for the NEXT crop, not a diagnosis or guaranteed recommendation. Use only these saved inputs: ${JSON.stringify({ farm, selectedWeatherLocation: location?.label || null, currentWeather: weather ? { temperatureC: weather.temp, condition: weather.condition, observedAt: weather.observedAt.toISOString() } : null, soilAndClimateModelMatch: modelMatch })}. If a model match is included, it comes from a random forest trained on a public 22-crop Indian dataset; explain where it agrees or disagrees with the farm record and season. Suggest up to three candidate crops only if the information supports them. Explain which inputs support each, what important soil test, irrigation, season and local agronomy data are missing, and what the farmer should verify with a local agricultural expert. Do not invent yields, prices, profits or source data. Keep it concise.`;
      const response = await fetch("/api/assistant", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ question }) });
      const result = await response.json();
      if (!response.ok) throw Error(result.error || "Crop planning is unavailable.");
      setAnswer(result.answer);
    } catch (failure) { setError(failure instanceof Error ? failure.message : "Crop planning is unavailable."); }
    finally { setBusy(false); }
  }

  return <div className="px-5 pt-6 pb-32 text-canopy">
    <ScreenHeader title="Plan your next crop" subtitle="Soil test, season and your saved farm record" />

    <Card className="mt-4">
      <h2 className="font-bold">Soil and climate match</h2>
      <p className="mt-1 text-sm text-muted">A machine learning model compares your soil test and season values with 2,200 records covering 22 crops grown in India. It runs on our server; nothing is sent to an outside AI service.</p>
      <form onSubmit={runModel} className="mt-4 grid grid-cols-2 gap-3">
        {fields.map(([key, label, hint]) => <label key={key} className="grid min-w-0 content-start gap-1 text-sm font-bold">{label}
          <input type="number" required step="any" min="0" max={key === "ph" ? 14 : key === "humidity" ? 100 : undefined} value={values[key]} onChange={(event) => setValues({ ...values, [key]: event.target.value })} className="w-full rounded-xl bg-cream p-3 font-normal" />
          <span className="text-xs font-normal text-muted">{hint}</span>
        </label>)}
        <button type="button" onClick={() => void fillFromWeather()} className="col-span-2 text-left text-sm font-bold text-leaf underline">Fill temperature and humidity from today's weather</button>
        {weatherNote && <p className="col-span-2 text-xs text-muted">{weatherNote}</p>}
        <Pressable type="submit" className="col-span-2" disabled={matching}>{matching ? "Checking…" : "Find matching crops"}</Pressable>
      </form>
      {farm && (farm.soilN == null || farm.soilPh == null) && <p className="mt-3 text-xs text-muted">Save your soil test values in <Link className="font-bold text-leaf underline" to="/farm">My farm</Link> to fill them in here automatically.</p>}
      {matchError && <p role="alert" className="mt-3 rounded-2xl bg-clay-wash p-3 text-sm">{matchError}</p>}
      {match && <div className="mt-4">
        <h3 className="font-bold">Closest matches</h3>
        <ol className="mt-2 grid gap-2">
          {match.recommendations.map((item, index) => <li key={item.crop} className="flex items-center justify-between rounded-xl bg-cream p-3 text-sm">
            <span className="font-bold">{index + 1}. {item.name}</span><span>{Math.round(item.probability * 100)}% of model votes</span>
          </li>)}
        </ol>
        {match.outOfRange.length > 0 && <p role="alert" className="mt-3 rounded-2xl bg-clay-wash p-3 text-sm">These values are outside what the model was trained on, so treat the result with extra caution: {match.outOfRange.map((item) => `${item.feature} ${item.value} (trained ${item.trainedRange[0]}–${item.trainedRange[1]})`).join(", ")}.</p>}
        <p className="mt-3 text-xs text-muted">Model: random forest, {Math.round(match.model.metrics.heldOutAccuracy * 1000) / 10}% accurate on held-out records from the same public dataset (trained {match.model.trainedOn}). That accuracy is on the dataset, not on real fields. It does not consider market prices, irrigation, season length or local pests. Confirm with a local agricultural expert or Krishi Vigyan Kendra before sowing.</p>
      </div>}
    </Card>

    <Card className="mt-4">
      <h2 className="font-bold">AI planning notes</h2>
      {loading ? <p className="mt-2">Loading your farm…</p> : !user ? <p className="mt-2">Sign in to use your own farm information. <Link className="font-bold text-leaf underline" to="/workspace">Sign in</Link></p> : !farm ? <p className="mt-2">Save your farm details first. <Link className="font-bold text-leaf underline" to="/farm">My farm</Link></p> : <>
        <p className="mt-2 text-sm">{farm.area} acres · {farm.soil} soil · current crop {farm.crop} · previous crop {farm.previousCrop}</p>
        <p className="mt-1 text-sm text-muted">{farm.village} · sowing date {farm.sownOn}</p>
        <p className="mt-1 text-sm text-muted">Water source: {farm.irrigation || "not provided"} · measured soil pH: {farm.soilPh ?? "not provided"}{farm.soilTestDate ? ` (tested ${farm.soilTestDate})` : ""}</p>
        <p className="mt-2 text-sm">Weather location: {location?.label || "not selected"}. <Link className="font-bold text-leaf underline" to="/weather">Set location</Link></p>
        <p className="mt-3 text-xs text-muted">Generate sends these farm details, current weather{match ? " and the soil and climate match above" : ""} to Gemini. The result is preliminary AI planning information, not a validated suitability score.</p>
        <Pressable className="mt-4" disabled={busy} onClick={() => void plan()}>{busy ? "Preparing options…" : "Generate planning notes"}</Pressable>
      </>}
    </Card>
    {error && <p role="alert" className="mt-4 rounded-2xl bg-clay-wash p-4 text-sm">{error}</p>}
    {answer && <Card className="mt-4"><h2 className="font-bold">Preliminary crop options</h2><p className="mt-3 whitespace-pre-line text-sm leading-relaxed">{answer}</p><p className="mt-3 text-xs text-muted">Check suitability and treatment decisions with a local agricultural expert. <Link to="/market" className="font-bold text-leaf underline">See dated mandi reports</Link></p></Card>}
  </div>;
}
