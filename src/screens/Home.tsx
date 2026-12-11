import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Camera, CloudSun, MapPin, MessageCircle, Sprout, Store, UserRound } from "lucide-react";
import { useLanguage } from "@/i18n/context";
import type { Key } from "@/i18n/strings";
import { Card, SectionTitle } from "@/components/ui";
import { useAccount } from "@/hooks/useAccount";
import { useWeather } from "@/hooks/useWeather";
import { api } from "@/services/shared";
import type { Consultation, Listing } from "@/services/shared";

const actions: { to: string; label: Key; detail: Key; icon: typeof Camera }[] = [
  { to: "/scan", label: "action.expert", detail: "action.expertDetail", icon: Camera },
  { to: "/recommend", label: "action.plan", detail: "action.planDetail", icon: Sprout },
  { to: "/workspace", label: "action.offers", detail: "action.offersDetail", icon: Store },
  { to: "/market", label: "action.mandi", detail: "action.mandiDetail", icon: Store },
  { to: "/assistant", label: "action.ai", detail: "action.aiDetail", icon: MessageCircle },
];

export default function Home() {
  const { user, loading, error } = useAccount();
  const { t } = useLanguage();
  const { data: weather, location, loading: weatherLoading, error: weatherError } = useWeather();
  const [records, setRecords] = useState<{ userId: string; consultations: Consultation[]; listings: Listing[] } | null>(null);
  useEffect(() => {
    if (!user) return;
    let active = true;
    const refresh = () => void api<{ consultations: Consultation[]; listings: Listing[] }>("records").then((value) => { if (active) setRecords({ ...value, userId: user.id }); }).catch(() => { if (active) setRecords(null); });
    refresh();
    window.addEventListener("focus", refresh);
    return () => { active = false; window.removeEventListener("focus", refresh); };
  }, [user]);
  const visibleRecords = records?.userId === user?.id ? records : null;

  return <div className="px-5 pt-5 pb-32 text-canopy">
    <header className="mb-5 flex items-start justify-between gap-3">
      <div><h1 className="font-display text-[24px] font-extrabold">{user ? t("home.hello", { name: user.name }) : "Smart Farmer AI"}</h1>
        <p className="mt-1 text-sm text-muted">{loading ? t("home.loading") : user?.farm?.crop ? t("home.yourCrop", { crop: user.farm.crop }) : user ? t("home.addFarmStart") : t("home.signInPrompt")}</p>
      </div>
      <Link to="/profile" aria-label="Profile" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-canopy text-white"><UserRound className="h-5 w-5" /></Link>
    </header>
    {error && <p role="alert" className="mb-4 text-sm text-clay">{error}</p>}
    {!loading && !user && <Link to="/workspace" className="mb-5 block rounded-2xl bg-leaf p-4 text-center font-bold text-white">{t("home.signInButton")}</Link>}
    {user?.farm ? <Card className="mb-5">
      <div className="flex items-start justify-between gap-3"><div><p className="text-xs font-bold uppercase text-muted">{t("home.myFarm")}</p><h2 className="mt-1 font-display text-xl font-extrabold">{user.farm.crop || t("home.cropMissing")}</h2></div><Link to="/farm" className="text-sm font-bold text-leaf underline">{t("home.edit")}</Link></div>
      <p className="mt-2 text-sm">{user.farm.village || t("home.locationMissing")} · {t("home.acres", { area: user.farm.area })}</p>
      {user.farm.sownOn && <p className="mt-1 text-sm text-muted">{t("home.sown", { date: user.farm.sownOn })}</p>}
    </Card> : user && <Link to="/farm" className="mb-5 block rounded-2xl bg-wash p-4 font-bold text-leaf">{t("home.addFarm")}</Link>}
    <Link to="/weather" className="mb-6 block rounded-[20px] bg-gradient-to-r from-canopy to-[#175943] p-4 text-white">
      <div className="flex items-center gap-3"><CloudSun className="h-8 w-8" /><div>
        <p className="font-bold">{location ? weather ? `${weather.temp}°C · ${weather.condition}` : weatherLoading ? t("home.loadingForecast") : weatherError ? t("home.weatherUnavailable") : t("home.forecastUnavailable") : t("home.chooseWeather")}</p>
        <p className="mt-1 flex items-center gap-1 text-xs text-white/75"><MapPin className="h-3 w-3" />{location?.label || t("home.noLocation")}</p>
      </div></div>
    </Link>
    {user && <div className="mb-6 grid grid-cols-2 gap-3">
      <Card><p className="text-sm text-muted">{t("home.expertRequests")}</p><p className="font-display text-2xl font-extrabold">{visibleRecords ? visibleRecords.consultations.length : "—"}</p></Card>
      <Card><p className="text-sm text-muted">{t("home.harvestOffers")}</p><p className="font-display text-2xl font-extrabold">{visibleRecords ? visibleRecords.listings.length : "—"}</p></Card>
    </div>}
    <SectionTitle title={t("home.whatNeed")} />
    <div className="grid grid-cols-2 gap-3">{actions.map(({ to, label, detail, icon: Icon }) => <Link key={to} to={to} className="min-w-0 rounded-[24px] bg-surface p-4 shadow-soft last:odd:col-span-2"><span className="mb-3 grid h-11 w-11 place-items-center rounded-2xl bg-wash text-leaf"><Icon className="h-5 w-5" /></span><p className="font-display font-extrabold">{t(label)}</p><p className="mt-1 text-xs text-muted">{t(detail)}</p></Link>)}</div>
    {visibleRecords && visibleRecords.consultations.length > 0 && <div className="mt-6"><SectionTitle title={t("home.latestRequest")} /><Link to="/workspace" className="block rounded-2xl bg-surface p-4 shadow-soft"><p className="font-bold">{visibleRecords.consultations[0].crop}</p><p className="mt-1 text-sm text-muted">{visibleRecords.consultations[0].status === "answered" ? t("home.expertReplied") : t("home.waitingReply")}</p></Link></div>}
  </div>;
}
