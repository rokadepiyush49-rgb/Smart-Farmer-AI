import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Card } from "@/components/ui";
import { Pressable } from "@/motion/Pressable";
import { useAccount } from "@/hooks/useAccount";
import { api } from "@/services/shared";

type FarmDetails = { village: string; area: string; soil: string; crop: string; previousCrop: string; sownOn: string; irrigation: string; soilPh: string; soilTestDate: string };
const empty: FarmDetails = { village: "", area: "", soil: "", crop: "", previousCrop: "", sownOn: "", irrigation: "", soilPh: "", soilTestDate: "" };

export default function Farm() {
  const { user, loading, error } = useAccount();
  const [details, setDetails] = useState<FarmDetails>(empty);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    queueMicrotask(() => setDetails(user?.farm ? { ...empty, ...user.farm, area: String(user.farm.area), soilPh: user.farm.soilPh == null ? "" : String(user.farm.soilPh) } : empty));
  }, [user]);

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const area = Number(details.area);
    if (!Number.isFinite(area) || area <= 0 || area > 100000) { setMessage("Enter a valid land area in acres."); return; }
    const soilPh = details.soilPh ? Number(details.soilPh) : null;
    if (soilPh !== null && (!Number.isFinite(soilPh) || soilPh < 0 || soilPh > 14)) { setMessage("Enter a soil pH between 0 and 14."); return; }
    setBusy(true);
    try {
      await api("farm", { farm: { ...details, area, soilPh } });
      setMessage("Farm details saved.");
      window.dispatchEvent(new Event("smart-farmer-auth"));
    } catch (failure) { setMessage(failure instanceof Error ? failure.message : "Could not save farm details."); }
    finally { setBusy(false); }
  }

  return <div className="px-5 pt-6 pb-32 text-canopy">
    <h1 className="font-display text-[26px] font-extrabold">My farm</h1>
    {loading && <p className="mt-3 text-sm text-muted">Loading your farm…</p>}
    {error && <p role="alert" className="mt-3 text-sm text-clay">{error}</p>}
    {!loading && !user && <Card className="mt-5"><p className="text-sm">Sign in to see and save your own farm details.</p><Link to="/workspace" className="mt-3 inline-block font-bold text-leaf underline">Sign in</Link></Card>}
    {user && <>
      <p className="mt-1 text-sm text-muted">{user.name}{user.farm?.village ? ` · ${user.farm.village}` : ""}</p>
      <Card className="mt-5">
        <h2 className="font-display text-lg font-extrabold">Your farm details</h2>
        <p className="mt-1 text-sm text-muted">Only information you enter here is shown as your farm record.</p>
        <form onSubmit={save} className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {([
            ["village", "Village or district", "text"], ["area", "Land area (acres)", "number"],
            ["soil", "Soil type", "text"], ["crop", "Current crop", "text"],
            ["previousCrop", "Previous crop", "text"], ["sownOn", "Sowing date", "date"],
          ] as const).map(([key, label, type]) => <label key={key} className="grid gap-1 text-sm font-bold">{label}
            <input type={type} required min={type === "number" ? "0.01" : undefined} step={type === "number" ? "0.01" : undefined} maxLength={type === "text" ? 80 : undefined} value={details[key]} onChange={(event) => setDetails({ ...details, [key]: event.target.value })} className="rounded-xl bg-cream p-3 font-normal" />
          </label>)}
          <label className="grid gap-1 text-sm font-bold">Irrigation or water source (optional)
            <input value={details.irrigation} maxLength={100} onChange={(event) => setDetails({ ...details, irrigation: event.target.value })} className="rounded-xl bg-cream p-3 font-normal" />
          </label>
          <label className="grid gap-1 text-sm font-bold">Measured soil pH (optional)
            <input type="number" min="0" max="14" step="0.1" value={details.soilPh} onChange={(event) => setDetails({ ...details, soilPh: event.target.value })} className="rounded-xl bg-cream p-3 font-normal" />
          </label>
          <label className="grid gap-1 text-sm font-bold">Soil test date (optional)
            <input type="date" max={new Date().toISOString().slice(0, 10)} value={details.soilTestDate} onChange={(event) => setDetails({ ...details, soilTestDate: event.target.value })} className="rounded-xl bg-cream p-3 font-normal" />
          </label>
          <Pressable type="submit" className="sm:col-span-2" disabled={busy}>{busy ? "Saving…" : "Save farm details"}</Pressable>
        </form>
        {message && <p role="status" className="mt-3 text-sm text-leaf">{message}</p>}
      </Card>
      {user.farm && <Card className="mt-4">
        <h2 className="font-display text-lg font-extrabold">Saved record</h2>
        <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
          {[["Village", user.farm.village], ["Area", `${user.farm.area} acres`], ["Soil", user.farm.soil], ["Current crop", user.farm.crop], ["Previous crop", user.farm.previousCrop], ["Sowing date", user.farm.sownOn], ["Water source", user.farm.irrigation], ["Measured soil pH", user.farm.soilPh], ["Soil test date", user.farm.soilTestDate]].map(([label, value]) => <div key={label}><dt className="text-muted">{label}</dt><dd className="font-bold">{value === "" || value == null ? "Not provided" : value}</dd></div>)}
        </dl>
      </Card>}
      <div className="mt-4 flex gap-4 text-sm font-bold text-leaf"><Link to="/scan" className="underline">Request expert review</Link><Link to="/workspace" className="underline">My offers and requests</Link></div>
    </>}
  </div>;
}
