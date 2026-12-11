import { Link } from "react-router-dom";
import { ChevronRight, CloudSun, Inbox, Languages, MapPin, Sprout } from "lucide-react";
import { Card, SectionTitle, Tag } from "@/components/ui";
import { useAccount } from "@/hooks/useAccount";
import { useLanguage } from "@/i18n/context";
import { languages } from "@/i18n/strings";
import { cn } from "@/lib/cn";

export default function Profile() {
  const { user, loading, error } = useAccount();
  const { language, setLanguage, t } = useLanguage();
  const farm = user?.farm;
  const rows = [
    { to: "/farm", icon: Sprout, tint: "bg-wash text-leaf-dark", title: farm ? t("profile.editFarm") : t("profile.addFarm"), detail: farm ? `${farm.crop} · ${t("home.acres", { area: farm.area })} · ${farm.soil}` : t("profile.noFarm") },
    { to: "/workspace", icon: Inbox, tint: "bg-sun-wash text-[#9a6608]", title: t("profile.workspace").replace(/\s*→$/, ""), detail: "" },
    { to: "/weather", icon: CloudSun, tint: "bg-sky-wash text-sky", title: t("profile.weather").replace(/\s*→$/, ""), detail: "" },
  ];

  return <div className="px-5 pt-6 pb-32 text-canopy">
    {user ? <div className="flex items-center gap-4 rounded-[28px] bg-gradient-to-br from-canopy to-[#175943] p-5 text-white shadow-soft">
      <span className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-white/15 font-display text-[26px] font-extrabold">{user.name.trim()[0]?.toUpperCase() || "?"}</span>
      <div className="min-w-0">
        <h1 className="break-words font-display text-[22px] font-extrabold leading-tight">{user.name}</h1>
        {farm?.village ? <p className="mt-1 flex items-center gap-1 text-[13px] text-white/75"><MapPin className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{farm.village}</span></p> : <p className="mt-1 break-all text-[13px] text-white/75">{user.email}</p>}
        <Tag tone="canopy" className="mt-2 bg-white/15 capitalize text-white">{user.role}</Tag>
      </div>
    </div> : <h1 className="font-display text-[26px] font-extrabold">{t("profile.title")}</h1>}

    {loading && <p className="mt-3 text-sm text-muted">{t("profile.loading")}</p>}
    {error && <p role="alert" className="mt-3 rounded-2xl bg-clay-wash p-3 text-sm text-clay">{error}</p>}
    {!loading && !user && <Card className="mt-5"><p>{t("profile.signIn")}</p><Link to="/workspace" className="mt-3 inline-block font-bold text-leaf underline">{t("profile.signInLink")}</Link></Card>}

    <div className="mt-6"><SectionTitle title={t("profile.language")} /></div>
    <Card>
      <p className="mb-3 flex items-center gap-2 text-sm font-bold"><Languages className="h-4.5 w-4.5 text-leaf" />{t("profile.appLanguage")}</p>
      <div role="radiogroup" aria-label={t("profile.language")} className="grid grid-cols-3 gap-2">{languages.map((item) => <button key={item.code} type="button" role="radio" aria-checked={language === item.code} onClick={() => setLanguage(item.code)} className={cn("h-12 rounded-2xl font-bold transition-colors", language === item.code ? "bg-leaf text-white shadow-[0_10px_24px_-10px_rgba(27,122,69,0.65)]" : "bg-cream text-canopy hover:bg-wash")}>{item.label}</button>)}</div>
      {language !== "en" && <p className="mt-3 text-xs text-muted">{t("profile.languageNote")}</p>}
    </Card>

    {user && <>
      <div className="mt-6"><SectionTitle title={t("profile.account")} /></div>
      <Card className="p-2">
        {rows.map(({ to, icon: Icon, tint, title, detail }, index) => <Link key={to} to={to} className={cn("flex items-center gap-3 rounded-2xl p-3 transition-colors hover:bg-cream", index > 0 && "border-t border-hair")}>
          <span className={cn("grid h-11 w-11 shrink-0 place-items-center rounded-2xl", tint)}><Icon className="h-5 w-5" /></span>
          <span className="min-w-0 flex-1"><span className="block font-bold">{title}</span>{detail && <span className="block truncate text-[12.5px] text-muted">{detail}</span>}</span>
          <ChevronRight className="h-5 w-5 shrink-0 text-muted" />
        </Link>)}
      </Card>
    </>}
  </div>;
}
