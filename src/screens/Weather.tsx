import { useState } from "react";
import { motion } from "motion/react";
import { Cloud, CloudOff, CloudRain, Droplets, Gauge, LocateFixed, MapPin, RefreshCw, Sparkles, Sprout, Sun, SunMedium, Sunrise, Sunset, Thermometer, Wind } from "lucide-react";
import { Card, Rise, RiseGroup, ScreenHeader, SectionTitle, Skeleton } from "@/components/ui";
import { WeatherIcon } from "@/components/WeatherIcon";
import { Pressable } from "@/motion/Pressable";
import { gentle } from "@/motion/springs";
import { useWeather } from "@/hooks/useWeather";
import type { WeatherReport } from "@/services/weather";
import { cn } from "@/lib/cn";
import { nameForPosition, searchPlaces } from "@/services/location";
import type { FarmLocation } from "@/services/location";

export default function Weather() {
  const { data, error, loading, refreshing, retry, location, setLocation } = useWeather();
  const [query, setQuery] = useState("");
  const [places, setPlaces] = useState<(FarmLocation & { id: number })[]>([]);
  const [locationError, setLocationError] = useState("");
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);

  async function findPlaces(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSearching(true);
    setLocationError("");
    setPlaces([]);
    try {
      const matches = await searchPlaces(query);
      setPlaces(matches);
      if (!matches.length) setLocationError("No matching places found. Try a nearby city or district.");
    } catch {
      setLocationError("Could not search places. Check your connection and try again.");
    } finally { setSearching(false); }
  }

  function useCurrentLocation() {
    if (!navigator.geolocation) {
      setLocationError("This browser cannot provide your location. Search for your city instead.");
      return;
    }
    setLocationError("");
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        const { latitude: lat, longitude: lon } = coords;
        setPlaces([]);
        let label: string | null = null;
        try { label = await nameForPosition(lat, lon); } catch { /* fall back to coordinates below */ }
        setLocation({ lat, lon, label: label || `Current location (${lat.toFixed(2)}, ${lon.toFixed(2)})` });
        if (!label) setLocationError("Found your position but could not look up the place name. The forecast is still for where you are.");
        setLocating(false);
      },
      () => { setLocating(false); setLocationError("Location was unavailable or permission was denied. Search for your city instead."); },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 10 * 60_000 },
    );
  }

  return (
    <div className="min-h-dvh">
      <ScreenHeader
        title="Weather advisory"
        subtitle={location?.label || "Choose a location"}
        right={
          <Pressable
            variant="ghost"
            size="sm"
            ripple={false}
            aria-label="Refresh forecast"
            onClick={retry}
            disabled={!location || loading || refreshing}
            className="h-11 w-11 shrink-0 bg-surface px-0 shadow-soft"
          >
            <RefreshCw className={cn("h-4.5 w-4.5", refreshing && "animate-spin")} />
          </Pressable>
        }
      />

      <div className="px-5 pb-32">
        <Card className="mb-5">
          <h2 className="font-display text-base font-extrabold text-canopy">Weather location</h2>
          {location ? <div className="mt-3 flex items-start gap-3 rounded-2xl bg-wash p-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white text-leaf"><MapPin className="h-5 w-5" /></span>
            <div className="min-w-0 flex-1"><p className="break-words font-bold text-canopy">{location.label}</p><p className="text-[12px] text-muted">{location.lat.toFixed(3)}°, {location.lon.toFixed(3)}°</p></div>
            <button type="button" onClick={() => setLocation(null)} className="shrink-0 text-[13px] font-bold text-muted underline">Clear</button>
          </div> : <p className="mt-1 text-sm text-muted">Search for your city or use your current location to see real weather.</p>}
          <Pressable type="button" variant="tonal" size="md" block className="mt-3" disabled={locating} onClick={useCurrentLocation}>
            <LocateFixed className={cn("h-5 w-5", locating && "animate-pulse")} />{locating ? "Finding your location…" : "Use my current location"}
          </Pressable>
          <form onSubmit={findPlaces} className="mt-3 flex gap-2">
            <input value={query} onChange={(event) => setQuery(event.target.value)} required minLength={2} maxLength={80}
              aria-label="Search city or district" placeholder="Or search city or district" className="min-w-0 flex-1 rounded-xl bg-cream p-3 text-sm" />
            <Pressable type="submit" size="sm" disabled={searching}>{searching ? "Searching" : "Search"}</Pressable>
          </form>
          {places.length > 0 && <div className="mt-2 grid gap-1" aria-label="Location search results">
            {places.map((place) => <button key={place.id} type="button" onClick={() => { setLocation(place); setPlaces([]); setQuery(""); }}
              className="rounded-xl px-3 py-2 text-left text-sm font-semibold text-leaf hover:bg-wash">{place.label}</button>)}
          </div>}
          {locationError && <p role="status" className="mt-2 text-sm text-clay">{locationError}</p>}
          <p className="mt-2 text-[11.5px] text-muted">Current location is named with BigDataCloud's free reverse geocoding; the forecast comes from Open-Meteo.</p>
        </Card>
        {loading && <LoadingState />}
        {!loading && error && <ErrorState onRetry={retry} message={error.message} />}
        {!loading && !error && data && <Forecast report={data} place={location?.label || ""} />}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- states */

function LoadingState() {
  return (
    <div>
      <Skeleton className="h-[186px] rounded-[28px]" />
      <div className="mt-6">
        <SectionTitle title="Next 24 hours" />
        <Skeleton className="h-[108px]" />
      </div>
      <div className="mt-6">
        <SectionTitle title="Next 7 days" />
        <Skeleton className="h-[270px]" />
      </div>
    </div>
  );
}

function ErrorState({ onRetry, message }: { onRetry: () => void; message: string }) {
  return (
    <Card className="mt-2 flex flex-col items-center px-6 py-9 text-center">
      <span className="grid h-16 w-16 place-items-center rounded-full bg-sky-wash">
        <CloudOff className="h-7 w-7 text-sky" />
      </span>
      <h2 className="mt-5 font-display text-[19px] font-extrabold text-canopy">
        Forecast unavailable
      </h2>
      <p className="mt-2 max-w-[17rem] text-[13.5px] leading-relaxed text-muted">{message}</p>
      <Pressable size="md" className="mt-6 px-8" onClick={onRetry}>
        <RefreshCw className="h-4 w-4" />
        Try again
      </Pressable>
    </Card>
  );
}

/* -------------------------------------------------------------- forecast */

function Forecast({ report, place }: { report: WeatherReport; place: string }) {
  const spread = Math.max(...report.week.map((d) => d.hi)) - Math.min(...report.week.map((d) => d.lo));
  const floor = Math.min(...report.week.map((d) => d.lo));

  return (
    <>
      {/* hero */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={gentle}
        className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-canopy to-[#17604A] px-5 py-6 text-white"
      >
        <motion.span
          className="absolute -right-6 -top-6 h-32 w-32 rounded-full bg-sun/25 blur-2xl"
          animate={{ scale: [1, 1.15, 1] }}
          transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
        />
        {place && <p className="relative mb-4 flex items-center gap-1.5 text-[13px] font-semibold text-white/80"><MapPin className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{place}</span></p>}
        <div className="relative flex items-center gap-4">
          <WeatherIcon icon={report.icon} className="h-16 w-16" animate />
          <div>
            <p className="font-display text-[52px] font-extrabold leading-none">{report.temp}°</p>
            <p className="mt-1 text-[15px] font-semibold text-white/80">{report.condition}</p>
            <p className="text-[13px] text-white/60">Feels like {report.feels}°</p>
          </div>
        </div>

        <div className="relative mt-5 grid grid-cols-3 gap-2">
          {[
            { icon: Droplets, label: "Rain", value: `${report.rainChance}%` },
            { icon: Sun, label: "Humidity", value: `${report.humidity}%` },
            { icon: Wind, label: "Wind", value: `${report.wind} km/h${report.details.windDirection ? ` ${report.details.windDirection}` : ""}` },
          ].map((m) => (
            <div key={m.label} className="rounded-2xl bg-white/12 px-2 py-3 text-center">
              <m.icon className="mx-auto h-4 w-4 text-white/70" />
              <p className="mt-1 font-display text-[15px] font-extrabold">{m.value}</p>
              <p className="text-[11px] text-white/60">{m.label}</p>
            </div>
          ))}
        </div>
      </motion.div>

      <DetailGrid report={report} />

      {/* hourly */}
      <div className="mt-6">
        <SectionTitle title="Next 24 hours" />
        <Card className="px-3 py-4">
          <div className="no-scrollbar flex gap-2 overflow-x-auto">
            {report.hourly.map((h, i) => (
              <motion.div
                key={h.t}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
                className={cn(
                  "flex w-[62px] shrink-0 flex-col items-center gap-2 rounded-2xl py-3",
                  i === 0 ? "bg-wash" : "bg-cream",
                )}
              >
                <span className="text-[11.5px] font-bold text-muted">{h.t}</span>
                <WeatherIcon icon={h.icon} className="h-5 w-5" />
                <span className="font-display text-[15px] font-extrabold text-canopy">
                  {h.temp}°
                </span>
                <span className="text-[11px] font-semibold text-sky">{h.rain}%</span>
              </motion.div>
            ))}
          </div>
        </Card>
      </div>

      {/* 7-day */}
      <div className="mt-6">
        <SectionTitle title="Next 7 days" />
        <Card className="py-2">
          {report.week.map((d, i) => (
            <motion.div
              key={d.date}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.05 }}
              className="flex items-center gap-3 border-b border-hair py-3 last:border-0"
            >
              <span className="w-14 text-[14px] font-bold text-canopy">{d.day}</span>
              <WeatherIcon icon={d.icon} className="h-5 w-5" />
              <span className="w-[52px] shrink-0 text-[12px] font-semibold leading-tight text-sky">{d.rain}%<span className="block text-[11px] font-normal text-muted">{d.rainMm} mm</span></span>
              {/* temperature range drawn as a bar so the week reads at a glance */}
              <div className="relative h-2 flex-1 overflow-hidden rounded-full bg-hair">
                <motion.div
                  className="absolute h-full rounded-full bg-gradient-to-r from-sky to-sun"
                  initial={{ width: 0 }}
                  animate={{
                    width: `${spread ? ((d.hi - d.lo) / spread) * 100 : 100}%`,
                    left: `${spread ? ((d.lo - floor) / spread) * 100 : 0}%`,
                  }}
                  transition={{ delay: 0.2 + i * 0.05, duration: 0.6 }}
                />
              </div>
              <span className="w-14 text-right text-[13.5px] font-extrabold text-canopy">
                {d.hi}° <span className="font-semibold text-muted">{d.lo}°</span>
              </span>
            </motion.div>
          ))}
        </Card>
      </div>

      {/* advice — derived from the numbers above, not written in advance */}
      <div className="mt-6">
        <SectionTitle title="Weather rule guidance" />
        <RiseGroup className="flex flex-col gap-3">
          {report.guidance.map((g) => (
            <Rise key={g.id}>
              <Card className="p-4">
                <div className="flex gap-3">
                  <span
                    className={cn(
                      "grid h-11 w-11 shrink-0 place-items-center rounded-2xl text-lg",
                      g.tone,
                    )}
                  >
                    {g.emoji}
                  </span>
                  <div className="min-w-0">
                    <p className="font-display text-[15.5px] font-extrabold text-canopy">
                      {g.title}
                    </p>
                    <p className="mt-1 text-[13.5px] leading-snug text-muted">{g.body}</p>
                    <p className="mt-2 rounded-xl bg-cream px-3 py-2 text-[13px] font-semibold leading-snug text-leaf-dark">
                      {g.action}
                    </p>
                  </div>
                </div>
              </Card>
            </Rise>
          ))}
        </RiseGroup>
      </div>

      <div className="mt-5 flex gap-2.5 rounded-2xl bg-wash px-4 py-3.5">
        <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-leaf" />
        <p className="text-[13px] leading-snug text-canopy-70">{report.advice}</p>
      </div>

      <p className="mt-4 text-center text-[11.5px] text-muted">
        Open-Meteo forecast · updated{" "}
        {report.observedAt.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", timeZone: report.timezone })} local time
      </p>
      <p className="mt-1 text-center text-[11.5px] text-muted">Forecasts are model estimates for the selected coordinates; field conditions may differ.</p>
    </>
  );
}

function DetailGrid({ report }: { report: WeatherReport }) {
  const d = report.details;
  const items = [
    { icon: Thermometer, label: "Feels like", value: `${report.feels}°C` },
    { icon: Wind, label: "Wind gusts", value: d.gusts == null ? null : `${d.gusts} km/h` },
    { icon: CloudRain, label: "Rain today", value: d.rainTodayMm == null ? null : `${d.rainTodayMm} mm` },
    { icon: Cloud, label: "Cloud cover", value: d.cloudCover == null ? null : `${d.cloudCover}%` },
    { icon: Gauge, label: "Pressure", value: d.pressure == null ? null : `${d.pressure} hPa` },
    { icon: SunMedium, label: "UV index (max)", value: d.uvToday == null ? null : String(d.uvToday) },
    { icon: Sunrise, label: "Sunrise", value: d.sunrise },
    { icon: Sunset, label: "Sunset", value: d.sunset },
    { icon: Sprout, label: "Soil moisture (top 1 cm)", value: d.soilMoisture == null ? null : `${d.soilMoisture}%` },
    { icon: Thermometer, label: "Soil surface temp", value: d.soilTemp == null ? null : `${d.soilTemp}°C` },
  ].filter((item) => item.value != null);
  return <div className="mt-6">
    <SectionTitle title="Weather details" />
    <div className="grid grid-cols-2 gap-3">
      {items.map(({ icon: Icon, label, value }) => <div key={label} className="flex min-w-0 items-center gap-3 rounded-[20px] bg-surface p-3.5 shadow-soft">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-sky-wash text-sky"><Icon className="h-5 w-5" /></span>
        <div className="min-w-0"><p className="font-display text-[16px] font-extrabold leading-tight text-canopy">{value}</p><p className="text-[11.5px] leading-tight text-muted">{label}</p></div>
      </div>)}
    </div>
  </div>;
}
