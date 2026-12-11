import { Link } from "react-router-dom";
import { MapPin, UserRound } from "lucide-react";
import { Card } from "@/components/ui";
import { useAccount } from "@/hooks/useAccount";
import { useLanguage } from "@/i18n/context";
import { languages } from "@/i18n/strings";

export default function Profile() {
  const { user, loading, error } = useAccount();
  const { language, setLanguage, t } = useLanguage();
  return <div className="px-5 pt-6 pb-32 text-canopy">
    <h1 className="font-display text-[26px] font-extrabold">{t("profile.title")}</h1>
    <Card className="mt-4"><h2 className="font-display text-lg font-extrabold">{t("profile.language")}</h2><div role="radiogroup" aria-label={t("profile.language")} className="mt-3 grid grid-cols-3 gap-2">{languages.map((item) => <button key={item.code} type="button" role="radio" aria-checked={language === item.code} onClick={() => setLanguage(item.code)} className={language === item.code ? "rounded-xl bg-leaf p-3 font-bold text-white" : "rounded-xl bg-cream p-3 font-bold text-canopy"}>{item.label}</button>)}</div>{language !== "en" && <p className="mt-2 text-xs text-muted">{t("profile.languageNote")}</p>}</Card>
    {loading && <p className="mt-3 text-sm text-muted">{t("profile.loading")}</p>}
    {error && <p role="alert" className="mt-3 text-sm text-clay">{error}</p>}
    {!loading && !user && <Card className="mt-5"><p>{t("profile.signIn")}</p><Link to="/workspace" className="mt-3 inline-block font-bold text-leaf underline">{t("profile.signInLink")}</Link></Card>}
    {user && <>
      <div className="mt-5 flex items-center gap-4 rounded-[28px] bg-canopy p-5 text-white"><span className="grid h-14 w-14 place-items-center rounded-2xl bg-white/15"><UserRound /></span><div className="min-w-0"><p className="font-display text-xl font-extrabold">{user.name}</p><p className="break-all text-sm text-white/75">{user.email}</p><p className="mt-1 text-xs uppercase text-white/65">{user.role}</p></div></div>
      <Card className="mt-5"><h2 className="font-display text-lg font-extrabold">{t("profile.myFarm")}</h2>{user.farm ? <><p className="mt-2 flex items-center gap-1 text-sm"><MapPin className="h-4 w-4" />{user.farm.village}</p><p className="mt-2 text-sm">{user.farm.crop} · {t("home.acres", { area: user.farm.area })} · {user.farm.soil}</p></> : <p className="mt-2 text-sm text-muted">{t("profile.noFarm")}</p>}<Link to="/farm" className="mt-3 inline-block font-bold text-leaf underline">{user.farm ? t("profile.editFarm") : t("profile.addFarm")}</Link></Card>
      <div className="mt-5 grid gap-3"><Link to="/workspace" className="rounded-2xl bg-wash p-4 font-bold text-leaf">{t("profile.workspace")}</Link><Link to="/weather" className="rounded-2xl bg-wash p-4 font-bold text-leaf">{t("profile.weather")}</Link></div>
    </>}
  </div>;
}
