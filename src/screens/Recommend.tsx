import { useState } from "react";
import { Link } from "react-router-dom";
import { Card, ScreenHeader } from "@/components/ui";
import { Pressable } from "@/motion/Pressable";
import { useAccount } from "@/hooks/useAccount";
import { useFarmLocation } from "@/hooks/useFarmLocation";
import { getWeather } from "@/services/weather";

export default function Recommend() {
  const { user, loading } = useAccount();
  const { location } = useFarmLocation();
  const [answer, setAnswer] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function plan() {
    if (!user?.farm || busy) return;
    setBusy(true);
    setError("");
    setAnswer("");
    try {
      const weather = location ? await getWeather(location.lat, location.lon).catch(() => null) : null;
      const question = `A farmer requests preliminary options for the NEXT crop, not a diagnosis or guaranteed recommendation. Use only these saved inputs: ${JSON.stringify({ farm: user.farm, selectedWeatherLocation: location?.label || null, currentWeather: weather ? { temperatureC: weather.temp, condition: weather.condition, observedAt: weather.observedAt.toISOString() } : null })}. Suggest up to three candidate crops only if the information supports them. Explain which inputs support each, what important soil test, irrigation, season and local agronomy data are missing, and what the farmer should verify with a local agricultural expert. Do not invent yields, prices, profits or source data. Keep it concise.`;
      const response = await fetch("/api/assistant", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ question }) });
      const result = await response.json();
      if (!response.ok) throw Error(result.error || "Crop planning is unavailable.");
      setAnswer(result.answer);
    } catch (failure) { setError(failure instanceof Error ? failure.message : "Crop planning is unavailable."); }
    finally { setBusy(false); }
  }

  return <div className="px-5 pt-6 pb-32 text-canopy">
    <ScreenHeader title="Plan your next crop" subtitle="Based on your saved farm record" />
    <Card className="mt-4">
      {loading ? <p>Loading your farm…</p> : !user ? <p>Sign in to use your own farm information. <Link className="font-bold text-leaf underline" to="/workspace">Sign in</Link></p> : !user.farm ? <p>Save your farm details first. <Link className="font-bold text-leaf underline" to="/farm">My farm</Link></p> : <>
        <h2 className="font-bold">Inputs you supplied</h2>
        <p className="mt-2 text-sm">{user.farm.area} acres · {user.farm.soil} soil · current crop {user.farm.crop} · previous crop {user.farm.previousCrop}</p>
        <p className="mt-1 text-sm text-muted">{user.farm.village} · sowing date {user.farm.sownOn}</p>
        <p className="mt-1 text-sm text-muted">Water source: {user.farm.irrigation || "not provided"} · measured soil pH: {user.farm.soilPh ?? "not provided"}{user.farm.soilTestDate ? ` (tested ${user.farm.soilTestDate})` : ""}</p>
        <p className="mt-2 text-sm">Weather location: {location?.label || "not selected"}. <Link className="font-bold text-leaf underline" to="/weather">Set location</Link></p>
        <p className="mt-3 text-xs text-muted">Generate sends these farm details and current weather to Gemini. The result is preliminary AI planning information, not a validated suitability score. Soil nutrients, water availability and local crop advice still need checking.</p>
        <Pressable className="mt-4" disabled={busy} onClick={() => void plan()}>{busy ? "Preparing options…" : "Generate crop options"}</Pressable>
      </>}
    </Card>
    {error && <p role="alert" className="mt-4 rounded-2xl bg-clay-wash p-4 text-sm">{error}</p>}
    {answer && <Card className="mt-4"><h2 className="font-bold">Preliminary crop options</h2><p className="mt-3 whitespace-pre-line text-sm leading-relaxed">{answer}</p><p className="mt-3 text-xs text-muted">Check suitability and treatment decisions with a local agricultural expert. <Link to="/market" className="font-bold text-leaf underline">See dated mandi reports</Link></p></Card>}
  </div>;
}
