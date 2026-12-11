import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Card } from "@/components/ui";
import { Pressable } from "@/motion/Pressable";
import { useAccount } from "@/hooks/useAccount";
import { api } from "@/services/shared";
import { useLanguage } from "@/i18n/context";

type FarmDetails = { village: string; area: string; soil: string; crop: string; previousCrop: string; sownOn: string; irrigation: string; soilPh: string; soilTestDate: string; soilN: string; soilP: string; soilK: string };
const empty: FarmDetails = { village: "", area: "", soil: "", crop: "", previousCrop: "", sownOn: "", irrigation: "", soilPh: "", soilTestDate: "", soilN: "", soilP: "", soilK: "" };
const nutrients = [["soilN", "farm.soilN"], ["soilP", "farm.soilP"], ["soilK", "farm.soilK"]] as const;
const text = (value: number | null | undefined) => (value == null ? "" : String(value));

export default function Farm() {
  const { user, loading, error } = useAccount();
  const { t } = useLanguage();
  const [details, setDetails] = useState<FarmDetails>(empty);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const farm = user?.farm;
    queueMicrotask(() => setDetails(farm ? { ...empty, ...farm, area: String(farm.area), soilPh: text(farm.soilPh), soilN: text(farm.soilN), soilP: text(farm.soilP), soilK: text(farm.soilK) } : empty));
  }, [user]);

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const area = Number(details.area);
    if (!Number.isFinite(area) || area <= 0 || area > 100000) { setMessage("Enter a valid land area in acres."); return; }
    const soilPh = details.soilPh ? Number(details.soilPh) : null;
    if (soilPh !== null && (!Number.isFinite(soilPh) || soilPh < 0 || soilPh > 14)) { setMessage("Enter a soil pH between 0 and 14."); return; }
    const soil = Object.fromEntries(nutrients.map(([key]) => [key, details[key] ? Number(details[key]) : null]));
    if (Object.values(soil).some((value) => value !== null && (!Number.isFinite(value) || value < 0 || value > 2000))) { setMessage("Enter soil N, P and K as numbers from your soil test report."); return; }
    setBusy(true);
    try {
      await api("farm", { farm: { ...details, area, soilPh, ...soil } });
      setMessage(t("farm.saved"));
      window.dispatchEvent(new Event("smart-farmer-auth"));
    } catch (failure) { setMessage(failure instanceof Error ? failure.message : "Could not save farm details."); }
    finally { setBusy(false); }
  }

  return <div className="px-5 pt-6 pb-32 text-canopy">
    <h1 className="font-display text-[26px] font-extrabold">{t("farm.title")}</h1>
    {loading && <p className="mt-3 text-sm text-muted">{t("farm.loading")}</p>}
    {error && <p role="alert" className="mt-3 text-sm text-clay">{error}</p>}
    {!loading && !user && <Card className="mt-5"><p className="text-sm">{t("farm.signIn")}</p><Link to="/workspace" className="mt-3 inline-block font-bold text-leaf underline">{t("profile.signInLink")}</Link></Card>}
    {user && <>
      <p className="mt-1 text-sm text-muted">{user.name}{user.farm?.village ? ` · ${user.farm.village}` : ""}</p>
      <Card className="mt-5">
        <h2 className="font-display text-lg font-extrabold">{t("farm.details")}</h2>
        <p className="mt-1 text-sm text-muted">{t("farm.detailsNote")}</p>
        <form onSubmit={save} className="mt-4 grid grid-cols-1 gap-3">
          {([
            ["village", "farm.village", "text"], ["area", "farm.area", "number"],
            ["soil", "farm.soil", "text"], ["crop", "farm.crop", "text"],
            ["previousCrop", "farm.previousCrop", "text"], ["sownOn", "farm.sownOn", "date"],
          ] as const).map(([key, label, type]) => <label key={key} className="grid gap-1 text-sm font-bold">{t(label)}
            <input type={type} required min={type === "number" ? "0.01" : undefined} step={type === "number" ? "0.01" : undefined} maxLength={type === "text" ? 80 : undefined} value={details[key]} onChange={(event) => setDetails({ ...details, [key]: event.target.value })} className="w-full rounded-xl bg-cream p-3 font-normal" />
          </label>)}
          <label className="grid gap-1 text-sm font-bold">{t("farm.irrigation")}
            <input value={details.irrigation} maxLength={100} onChange={(event) => setDetails({ ...details, irrigation: event.target.value })} className="w-full rounded-xl bg-cream p-3 font-normal" />
          </label>
          <label className="grid gap-1 text-sm font-bold">{t("farm.soilPh")}
            <input type="number" min="0" max="14" step="0.1" value={details.soilPh} onChange={(event) => setDetails({ ...details, soilPh: event.target.value })} className="w-full rounded-xl bg-cream p-3 font-normal" />
          </label>
          <label className="grid gap-1 text-sm font-bold">{t("farm.soilTestDate")}
            <input type="date" max={new Date().toISOString().slice(0, 10)} value={details.soilTestDate} onChange={(event) => setDetails({ ...details, soilTestDate: event.target.value })} className="w-full rounded-xl bg-cream p-3 font-normal" />
          </label>
          {nutrients.map(([key, label]) => <label key={key} className="grid gap-1 text-sm font-bold">{t(label)}
            <input type="number" min="0" max="2000" step="any" value={details[key]} onChange={(event) => setDetails({ ...details, [key]: event.target.value })} className="w-full rounded-xl bg-cream p-3 font-normal" />
          </label>)}
          <p className="text-xs text-muted">Copy soil values exactly as printed on your Soil Health Card or lab report. They are used by the crop match on <Link to="/recommend" className="font-bold text-leaf underline">Plan next crop</Link>.</p>
          <Pressable type="submit" disabled={busy}>{busy ? t("farm.saving") : t("farm.save")}</Pressable>
        </form>
        {message && <p role="status" className="mt-3 text-sm text-leaf">{message}</p>}
      </Card>
      {user.farm && <Card className="mt-4">
        <h2 className="font-display text-lg font-extrabold">{t("farm.savedRecord")}</h2>
        <dl className="mt-3 grid grid-cols-2 gap-3 text-sm [&_dd]:break-words [&>div]:min-w-0">
          {[["Village", user.farm.village], ["Area", `${user.farm.area} acres`], ["Soil", user.farm.soil], ["Current crop", user.farm.crop], ["Previous crop", user.farm.previousCrop], ["Sowing date", user.farm.sownOn], ["Water source", user.farm.irrigation], ["Measured soil pH", user.farm.soilPh], ["Soil test date", user.farm.soilTestDate], ["Soil N", user.farm.soilN], ["Soil P", user.farm.soilP], ["Soil K", user.farm.soilK]].map(([label, value]) => <div key={label}><dt className="text-muted">{label}</dt><dd className="font-bold">{value === "" || value == null ? t("farm.notProvided") : value}</dd></div>)}
        </dl>
      </Card>}
      <div className="mt-4 flex gap-4 text-sm font-bold text-leaf"><Link to="/scan" className="underline">{t("farm.requestReview")}</Link><Link to="/workspace" className="underline">{t("farm.offersLink")}</Link></div>
    </>}
  </div>;
}
