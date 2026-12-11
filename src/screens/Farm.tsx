import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CalendarDays, Droplets, FlaskConical, Layers, Leaf, MapPin, Ruler, ScanLine, Sprout, Store, Wheat } from "lucide-react";
import { Card, Tag } from "@/components/ui";
import { CropGlyph } from "@/components/CropGlyph";
import { cropIdFor, daysSince } from "@/lib/crops";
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
  const [editing, setEditing] = useState(false);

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
      setEditing(false);
      window.dispatchEvent(new Event("smart-farmer-auth"));
    } catch (failure) { setMessage(failure instanceof Error ? failure.message : "Could not save farm details."); }
    finally { setBusy(false); }
  }

  const farm = user?.farm;
  const cropId = cropIdFor(farm?.crop);
  const day = daysSince(farm?.sownOn);
  const formOpen = editing || !farm;
  const facts: { icon: typeof Ruler; label: string; value: string | number | null | undefined; tint: string }[] = farm ? [
    { icon: Ruler, label: "Land area", value: t("home.acres", { area: farm.area }), tint: "bg-wash text-leaf-dark" },
    { icon: Layers, label: "Soil type", value: farm.soil, tint: "bg-soil-wash text-soil" },
    { icon: Wheat, label: "Previous crop", value: farm.previousCrop, tint: "bg-sun-wash text-[#9a6608]" },
    { icon: Droplets, label: "Water source", value: farm.irrigation, tint: "bg-sky-wash text-sky" },
    { icon: FlaskConical, label: "Soil pH", value: farm.soilPh, tint: "bg-clay-wash text-clay" },
    { icon: CalendarDays, label: "Soil test date", value: farm.soilTestDate, tint: "bg-wash text-leaf-dark" },
  ] : [];

  return <div className="px-5 pt-6 pb-32 text-canopy">
    <h1 className="font-display text-[26px] font-extrabold">{t("farm.title")}</h1>
    {farm?.village ? <p className="mt-1 flex items-center gap-1.5 text-[13px] font-semibold text-leaf-dark"><MapPin className="h-3.5 w-3.5 shrink-0" /><span className="break-words">{farm.village}</span></p> : user && <p className="mt-1 text-sm text-muted">{user.name}</p>}
    {loading && <p className="mt-3 text-sm text-muted">{t("farm.loading")}</p>}
    {error && <p role="alert" className="mt-3 rounded-2xl bg-clay-wash p-3 text-sm text-clay">{error}</p>}
    {!loading && !user && <Card className="mt-5"><p className="text-sm">{t("farm.signIn")}</p><Link to="/workspace" className="mt-3 inline-block font-bold text-leaf underline">{t("profile.signInLink")}</Link></Card>}
    {user && <>
      {farm && <div className="mt-5 overflow-hidden rounded-[28px] bg-gradient-to-br from-canopy to-[#175943] p-5 text-white shadow-soft">
        <div className="flex items-center gap-4">
          <span className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-white/12">{cropId ? <CropGlyph crop={cropId} className="h-10 w-10" /> : <Sprout className="h-8 w-8" />}</span>
          <div className="min-w-0 flex-1">
            <Tag tone="canopy" className="mb-1.5 bg-white/15 text-white">{t("farm.currentCrop")}</Tag>
            <p className="break-words font-display text-[24px] font-extrabold leading-tight">{farm.crop || t("home.cropMissing")}</p>
            {farm.sownOn && <p className="mt-0.5 text-[13px] text-white/70">{t("home.sown", { date: farm.sownOn })}</p>}
          </div>
        </div>
        {day && <div className="mt-4 flex items-center gap-2 rounded-2xl bg-white/10 px-3.5 py-2.5 text-[13px] font-semibold"><Leaf className="h-4 w-4 text-sprout" />{t("home.daysSince", { days: day })}</div>}
      </div>}

      {farm && <>
        <div className="mt-6 flex items-end justify-between px-1"><h2 className="font-display text-[19px] font-extrabold">{t("farm.savedRecord")}</h2><button type="button" onClick={() => setEditing(!editing)} className="text-sm font-semibold text-leaf">{editing ? t("farm.hideForm") : t("farm.edit")}</button></div>
        <div className="mt-3 grid grid-cols-2 gap-3">
          {facts.map(({ icon: Icon, label, value, tint }) => <div key={label} className="min-w-0 rounded-[22px] bg-surface p-4 shadow-soft">
            <span className={`grid h-9 w-9 place-items-center rounded-xl ${tint}`}><Icon className="h-4.5 w-4.5" /></span>
            <p className="mt-2.5 text-[11px] font-bold uppercase tracking-wide text-muted">{label}</p>
            <p className="mt-0.5 break-words font-display text-[15px] font-extrabold leading-tight">{value === "" || value == null ? <span className="font-sans text-[13px] font-normal text-muted">{t("farm.notProvided")}</span> : value}</p>
          </div>)}
        </div>
        <div className="mt-3 rounded-[22px] bg-surface p-4 shadow-soft">
          <p className="text-[11px] font-bold uppercase tracking-wide text-muted">Soil nutrients (N · P · K)</p>
          <div className="mt-2 grid grid-cols-3 gap-2">{nutrients.map(([key, label]) => <div key={key} className="min-w-0 rounded-2xl bg-cream p-3 text-center"><p className="font-display text-[18px] font-extrabold">{farm[key] ?? "—"}</p><p className="mt-0.5 truncate text-[11px] text-muted">{t(label)}</p></div>)}</div>
        </div>
      </>}

      {formOpen && <Card className="mt-5">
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
      </Card>}
      {message && <p role="status" className="mt-3 rounded-2xl bg-wash p-3 text-sm text-leaf-dark">{message}</p>}
      <div className="mt-5 grid grid-cols-2 gap-3">
        <Link to="/scan" className="flex items-center gap-2 rounded-2xl bg-wash p-4 text-sm font-bold text-leaf-dark"><ScanLine className="h-4.5 w-4.5 shrink-0" />{t("farm.requestReview")}</Link>
        <Link to="/workspace" className="flex items-center gap-2 rounded-2xl bg-sun-wash p-4 text-sm font-bold text-[#9a6608]"><Store className="h-4.5 w-4.5 shrink-0" />{t("farm.offersLink")}</Link>
      </div>
    </>}
  </div>;
}
