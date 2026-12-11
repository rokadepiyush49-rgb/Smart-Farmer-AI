import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion, useReducedMotion } from "motion/react";
import { Camera, ChevronRight, Leaf, MapPin, MessageCircle, ScanLine, Sparkles, Sprout, Stethoscope, Store, TrendingUp, UserRound } from "lucide-react";
import { useLanguage } from "@/i18n/context";
import type { Key } from "@/i18n/strings";
import { Card, Rise, RiseGroup, SectionTitle, Tag } from "@/components/ui";
import { CropGlyph } from "@/components/CropGlyph";
import { WeatherIcon } from "@/components/WeatherIcon";
import { Pressable, PressableCard } from "@/motion/Pressable";
import { press } from "@/motion/springs";
import { useAccount } from "@/hooks/useAccount";
import { useWeather } from "@/hooks/useWeather";
import { api } from "@/services/shared";
import type { Consultation, Listing } from "@/services/shared";
import { cropIdFor, daysSince, greetingKey } from "@/lib/crops";
import { cn } from "@/lib/cn";

const actions: { to: string; label: Key; detail: Key; icon: typeof Camera; tint: string }[] = [
  { to: "/recommend", label: "action.plan", detail: "action.planDetail", icon: Sprout, tint: "bg-wash text-leaf-dark" },
  { to: "/scan", label: "action.expert", detail: "action.expertDetail", icon: ScanLine, tint: "bg-clay-wash text-clay" },
  { to: "/market", label: "action.mandi", detail: "action.mandiDetail", icon: TrendingUp, tint: "bg-sun-wash text-[#9a6608]" },
  { to: "/workspace", label: "action.offers", detail: "action.offersDetail", icon: Store, tint: "bg-soil-wash text-soil" },
  { to: "/assistant", label: "action.ai", detail: "action.aiDetail", icon: MessageCircle, tint: "bg-sky-wash text-sky" },
];

export default function Home() {
  const { user, loading, error } = useAccount();
  const { t } = useLanguage();
  const navigate = useNavigate();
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
  const farm = user?.farm;
  const cropId = cropIdFor(farm?.crop);
  const day = daysSince(farm?.sownOn);
  const latest = visibleRecords?.consultations[0];

  return <div className="px-5 pt-5 pb-32 text-canopy">
    <header className="mb-5 flex items-start gap-3">
      <div className="min-w-0 flex-1">
        <motion.h1 initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} className="break-words font-display text-[24px] font-extrabold leading-tight">
          {user ? <>{t(greetingKey(), { name: user.name })} 👋</> : "Smart Farmer AI"}
        </motion.h1>
        <p className="mt-0.5 text-[14px] text-muted">{loading ? t("home.loading") : farm?.crop ? t("home.yourCrop", { crop: farm.crop }) : user ? t("home.addFarmStart") : t("home.signInPrompt")}</p>
        {(farm?.village || location?.label) && <p className="mt-2 flex items-center gap-1.5 text-[13px] font-semibold text-leaf-dark"><MapPin className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{farm?.village || location?.label}</span></p>}
      </div>
      <PressableCard onClick={() => navigate("/profile")} aria-label="Profile" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-canopy text-white shadow-soft"><UserRound className="h-5 w-5" /></PressableCard>
    </header>

    {error && <p role="alert" className="mb-4 rounded-2xl bg-clay-wash p-3 text-sm text-clay">{error}</p>}
    {!loading && !user && <Pressable size="lg" block className="mb-5" onClick={() => navigate("/workspace")}>{t("home.signInButton")}</Pressable>}

    <PressableCard onClick={() => navigate("/weather")} className="mb-5 w-full">
      <div className="flex items-center gap-3 rounded-[20px] bg-gradient-to-r from-canopy to-[#175943] px-4 py-3.5 text-white shadow-soft">
        <WeatherIcon icon={weather?.icon ?? "sun"} className="h-9 w-9 shrink-0" animate={!!weather} />
        <div className="min-w-0 flex-1 text-left">
          <p className="font-display text-[18px] font-extrabold leading-tight">{location ? weather ? `${weather.temp}°C · ${weather.condition}` : weatherLoading ? t("home.loadingForecast") : weatherError ? t("home.weatherUnavailable") : t("home.forecastUnavailable") : t("home.chooseWeather")}</p>
          <p className="mt-1 truncate text-[12.5px] text-white/70">{weather ? t("home.rainHumidity", { rain: weather.rainChance, humidity: weather.humidity }) : location?.label || t("home.noLocation")}</p>
        </div>
        <ChevronRight className="h-5 w-5 shrink-0 text-white/60" />
      </div>
    </PressableCard>

    {farm ? <Card className="mb-5">
      <div className="flex items-center gap-4">
        <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-wash">{cropId ? <CropGlyph crop={cropId} className="h-8 w-8" /> : <Sprout className="h-7 w-7 text-leaf" />}</span>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-bold uppercase tracking-wide text-muted">{t("home.myFarm")}</p>
          <p className="break-words font-display text-[19px] font-extrabold leading-tight">{farm.crop || t("home.cropMissing")}</p>
          <p className="mt-0.5 break-words text-[13px] text-muted">{farm.village || t("home.locationMissing")} · {t("home.acres", { area: farm.area })}</p>
        </div>
        <Link to="/farm" className="shrink-0 self-start text-sm font-bold text-leaf">{t("home.edit")}</Link>
      </div>
      {(day || farm.sownOn) && <div className="mt-3 flex flex-wrap gap-2">{day && <Tag tone="wash"><Leaf className="h-3.5 w-3.5" />{t("home.daysSince", { days: day })}</Tag>}{farm.sownOn && <Tag tone="soil">{t("home.sown", { date: farm.sownOn })}</Tag>}</div>}
    </Card> : user && <PressableCard onClick={() => navigate("/farm")} className="mb-5 w-full">
      <div className="flex items-center gap-3 rounded-[24px] border-2 border-dashed border-wash-deep bg-wash/60 p-4 text-left">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-white text-leaf"><Sprout className="h-6 w-6" /></span>
        <p className="flex-1 font-display font-extrabold text-leaf-dark">{t("home.addFarm")}</p>
      </div>
    </PressableCard>}

    {user && <div className="mb-6 grid grid-cols-2 gap-3">
      <Stat icon={Stethoscope} tint="bg-sky-wash text-sky" label={t("home.expertRequests")} value={visibleRecords?.consultations.length} />
      <Stat icon={Store} tint="bg-sun-wash text-[#9a6608]" label={t("home.harvestOffers")} value={visibleRecords?.listings.length} />
    </div>}

    <SectionTitle title={t("home.whatNeed")} />
    <RiseGroup className="grid grid-cols-2 gap-3">
      {actions.map(({ to, label, detail, icon: Icon, tint }) => <Rise key={to} className="min-w-0 last:odd:col-span-2">
        <PressableCard onClick={() => navigate(to)} className="h-full w-full rounded-[24px] bg-surface p-4 text-left shadow-soft">
          <span className={cn("mb-3 grid h-12 w-12 place-items-center rounded-2xl", tint)}><Icon className="h-6 w-6" /></span>
          <p className="font-display text-[15.5px] font-extrabold leading-tight">{t(label)}</p>
          <p className="mt-1 text-[12.5px] leading-snug text-muted">{t(detail)}</p>
        </PressableCard>
      </Rise>)}
    </RiseGroup>

    <CheckCropCard onStart={() => navigate("/scan")} />

    {latest && <div className="mt-7"><SectionTitle title={t("home.latestRequest")} />
      <PressableCard onClick={() => navigate("/workspace")} className="w-full rounded-[24px] bg-surface p-4 text-left shadow-soft">
        <div className="flex items-center gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-wash">{cropIdFor(latest.crop) ? <CropGlyph crop={cropIdFor(latest.crop)!} className="h-6 w-6" /> : <Leaf className="h-5 w-5 text-leaf" />}</span>
          <div className="min-w-0 flex-1"><p className="truncate font-bold">{latest.crop}</p><p className="truncate text-[13px] text-muted">{latest.issue}</p></div>
          <Tag tone={latest.status === "answered" ? "wash" : "sun"}>{latest.status === "answered" ? t("home.expertReplied") : t("home.waitingReply")}</Tag>
        </div>
      </PressableCard>
    </div>}
  </div>;
}

function Stat({ icon: Icon, tint, label, value }: { icon: typeof Camera; tint: string; label: string; value: number | undefined }) {
  return <Card className="p-4">
    <span className={cn("grid h-10 w-10 place-items-center rounded-2xl", tint)}><Icon className="h-5 w-5" /></span>
    <p className="mt-3 font-display text-[26px] font-extrabold leading-none">{value ?? "—"}</p>
    <p className="mt-1 text-[12.5px] text-muted">{label}</p>
  </Card>;
}

function CheckCropCard({ onStart }: { onStart: () => void }) {
  const { t } = useLanguage();
  const reduce = useReducedMotion();
  const steps = [{ icon: Camera, label: t("home.stepPhoto") }, { icon: Sparkles, label: t("home.stepModel") }, { icon: Stethoscope, label: t("home.stepExpert") }];
  return <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15, type: "spring", stiffness: 240, damping: 26 }}
    className="mt-7 overflow-hidden rounded-[28px] bg-gradient-to-br from-leaf to-[#0F5C34] p-5 text-white shadow-[0_20px_40px_-18px_rgba(15,92,52,0.9)]">
    <div className="flex items-start gap-3">
      <div className="min-w-0 flex-1">
        <Tag tone="canopy" className="mb-2.5 bg-white/15 text-white"><Sparkles className="h-3.5 w-3.5" />{t("home.leafModel")}</Tag>
        <h3 className="font-display text-[23px] font-extrabold leading-tight">{t("home.checkTitle")}</h3>
        <p className="mt-1 text-[13.5px] leading-snug text-white/80">{t("home.checkText")}</p>
      </div>
      <ScanningLeaf />
    </div>
    <div className="mt-4 flex items-center gap-1.5">
      {steps.map(({ icon: Icon, label }, index) => <div key={label} className="flex min-w-0 flex-1 items-center gap-1.5">
        <motion.div initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.3 + index * 0.12, ...press }} className="flex min-w-0 flex-1 flex-col items-center gap-1 rounded-2xl bg-white/12 px-1 py-2.5">
          <Icon className="h-4 w-4" /><span className="text-center text-[10.5px] font-bold leading-tight">{label}</span>
        </motion.div>
        {index < steps.length - 1 && <motion.span className="h-1 w-1 shrink-0 rounded-full bg-white/50" animate={reduce ? {} : { opacity: [0.3, 1, 0.3] }} transition={{ duration: 1.6, repeat: Infinity, delay: index * 0.3 }} />}
      </div>)}
    </div>
    <Pressable variant="light" size="lg" block className="mt-4" onClick={onStart}><Camera className="h-5 w-5" />{t("home.checkButton")}</Pressable>
  </motion.div>;
}

function ScanningLeaf() {
  const reduce = useReducedMotion();
  return <div className="relative h-[86px] w-[86px] shrink-0 overflow-hidden rounded-[22px] bg-white/12" aria-hidden="true">
    <svg viewBox="0 0 100 100" className="h-full w-full">
      <path d="M50 84c-17-6-28-21-28-39 0-12 7-23 18-29 5 12 15 17 24 23 10 7 14 15 12 25-2 11-12 18-26 20z" fill="rgba(255,255,255,0.9)" />
      <path d="M50 84c-3-16-2-32 6-48" stroke="#1B7A45" strokeWidth="2.5" fill="none" strokeLinecap="round" />
    </svg>
    {!reduce && <motion.div className="absolute inset-x-0 h-[3px] bg-sprout shadow-[0_0_16px_4px_rgba(52,199,123,0.9)]" animate={{ top: ["6%", "88%", "6%"] }} transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }} />}
  </div>;
}
