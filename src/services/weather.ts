import { getJson } from "@/lib/http";

/**
 * Live weather from Open-Meteo (https://open-meteo.com).
 *
 * Chosen as the app's first real integration because it needs no API key, no
 * account and no billing, and it allows browser requests directly — so the
 * prototype can ship real data without a backend standing behind it.
 *
 * Everything the farmer sees here is measured or forecast, not invented: the
 * advisories at the bottom are derived from the numbers in the same response.
 */

/* ------------------------------------------------------------------ types */

export type SkyIcon = "sun" | "cloud" | "rain";

export type DailyForecast = {
  /** "Today", then short weekday names. */
  day: string;
  date: string;
  icon: SkyIcon;
  hi: number;
  lo: number;
  rain: number;
  /** Expected rain in millimetres. */
  rainMm: number;
  uv: number | null;
};

export type HourlyForecast = {
  /** "Now", then "1 PM" and so on. */
  t: string;
  temp: number;
  icon: SkyIcon;
  rain: number;
};

export type Advisory = {
  id: string;
  emoji: string;
  title: string;
  /** What the forecast says. */
  body: string;
  /** What to do about it. */
  action: string;
  tone: string;
};

export type WeatherReport = {
  timezone: string;
  temp: number;
  feels: number;
  condition: string;
  icon: SkyIcon;
  rainChance: number;
  humidity: number;
  wind: number;
  advice: string;
  guidance: Advisory[];
  hourly: HourlyForecast[];
  week: DailyForecast[];
  details: WeatherDetails;
  observedAt: Date;
};

/** Extra readings for the selected location. Null where Open-Meteo has no value. */
export type WeatherDetails = {
  windDirection: string | null;
  gusts: number | null;
  pressure: number | null;
  cloudCover: number | null;
  precipitationNow: number | null;
  rainTodayMm: number | null;
  uvToday: number | null;
  sunrise: string | null;
  sunset: string | null;
  soilMoisture: number | null;
  soilTemp: number | null;
};

/* ------------------------------------------------------- WMO code mapping */

/**
 * Open-Meteo reports conditions as WMO weather codes. The app only draws three
 * sky states, so each code maps to both a label and one of those three.
 * Reference: https://open-meteo.com/en/docs
 */
const WMO: Record<number, { label: string; icon: SkyIcon }> = {
  0: { label: "Clear sky", icon: "sun" },
  1: { label: "Mainly clear", icon: "sun" },
  2: { label: "Partly cloudy", icon: "cloud" },
  3: { label: "Overcast", icon: "cloud" },
  45: { label: "Fog", icon: "cloud" },
  48: { label: "Rime fog", icon: "cloud" },
  51: { label: "Light drizzle", icon: "rain" },
  53: { label: "Drizzle", icon: "rain" },
  55: { label: "Heavy drizzle", icon: "rain" },
  56: { label: "Freezing drizzle", icon: "rain" },
  57: { label: "Freezing drizzle", icon: "rain" },
  61: { label: "Light rain", icon: "rain" },
  63: { label: "Rain", icon: "rain" },
  65: { label: "Heavy rain", icon: "rain" },
  66: { label: "Freezing rain", icon: "rain" },
  67: { label: "Freezing rain", icon: "rain" },
  71: { label: "Light snow", icon: "cloud" },
  73: { label: "Snow", icon: "cloud" },
  75: { label: "Heavy snow", icon: "cloud" },
  77: { label: "Snow grains", icon: "cloud" },
  80: { label: "Light showers", icon: "rain" },
  81: { label: "Showers", icon: "rain" },
  82: { label: "Heavy showers", icon: "rain" },
  85: { label: "Snow showers", icon: "cloud" },
  86: { label: "Snow showers", icon: "cloud" },
  95: { label: "Thunderstorm", icon: "rain" },
  96: { label: "Thunderstorm, hail", icon: "rain" },
  99: { label: "Thunderstorm, hail", icon: "rain" },
};

function describe(code: number) {
  return WMO[code] ?? { label: "Unknown", icon: "cloud" as SkyIcon };
}

/* --------------------------------------------------------- raw API shapes */

type OpenMeteoResponse = {
  timezone: string;
  /** Seconds to add to UTC to get the farm's local time. */
  utc_offset_seconds: number;
  current: {
    time: string;
    temperature_2m: number;
    relative_humidity_2m: number;
    apparent_temperature: number;
    weather_code: number;
    wind_speed_10m: number;
    wind_direction_10m?: number | null;
    wind_gusts_10m?: number | null;
    surface_pressure?: number | null;
    cloud_cover?: number | null;
    precipitation?: number | null;
  };
  hourly: {
    time: string[];
    temperature_2m: number[];
    weather_code: number[];
    precipitation_probability: (number | null)[];
    soil_moisture_0_to_1cm?: (number | null)[];
    soil_temperature_0cm?: (number | null)[];
  };
  daily: {
    time: string[];
    weather_code: number[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    precipitation_probability_max: (number | null)[];
    precipitation_sum?: (number | null)[];
    uv_index_max?: (number | null)[];
    sunrise?: string[];
    sunset?: string[];
  };
};

const ENDPOINT = "https://api.open-meteo.com/v1/forecast";

function buildUrl(lat: number, lon: number) {
  const params = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lon),
    current: "temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,wind_direction_10m,wind_gusts_10m,surface_pressure,cloud_cover,precipitation",
    hourly: "temperature_2m,weather_code,precipitation_probability,soil_moisture_0_to_1cm,soil_temperature_0cm",
    daily: "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,uv_index_max,sunrise,sunset",
    timezone: "auto",
    forecast_days: "7",
  });
  return `${ENDPOINT}?${params}`;
}

/* ------------------------------------------------------------- transforms */

const pct = (v: number | null | undefined) => Math.round(v ?? 0);
const round1 = (v: number | null | undefined) => (v == null || !Number.isFinite(v) ? null : Math.round(v * 10) / 10);
const COMPASS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"] as const;
const compass = (deg: number | null | undefined) => (deg == null || !Number.isFinite(deg) ? null : COMPASS[Math.round(((deg % 360) + 360) % 360 / 45) % 8]);
/** "06:42" from Open-Meteo's local "2026-12-11T06:42". */
const clock = (localIso: string | undefined) => {
  if (!localIso) return null;
  const hour = Number(localIso.slice(11, 13));
  return `${hour % 12 === 0 ? 12 : hour % 12}:${localIso.slice(14, 16)} ${hour < 12 ? "AM" : "PM"}`;
};

/**
 * Open-Meteo returns timestamps in the *farm's* local time with no zone suffix
 * ("2026-09-17T13:00"), which `new Date()` would read as the browser's local
 * time instead. Reading it as UTC and backing out the farm's offset gives the
 * true instant, so the forecast stays correct from any timezone.
 */
function toEpoch(localIso: string, offsetSeconds: number): number {
  return new Date(`${localIso}Z`).getTime() - offsetSeconds * 1000;
}

/** Index of the first hourly slot at or after now, so "Now" is really now. */
function currentHourIndex(times: string[], offsetSeconds: number): number {
  const now = Date.now();
  const i = times.findIndex((t) => toEpoch(t, offsetSeconds) >= now - 30 * 60_000);
  return i === -1 ? 0 : i;
}

/** Hour label in the farm's own clock, not the viewer's. */
function hourLabel(localIso: string): string {
  const hour = Number(localIso.slice(11, 13));
  const suffix = hour < 12 ? "AM" : "PM";
  const twelve = hour % 12 === 0 ? 12 : hour % 12;
  return `${twelve} ${suffix}`;
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

/** Weekday from a plain "YYYY-MM-DD", read as a calendar date rather than an instant. */
function weekdayLabel(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  return WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
}

function buildHourly(
  raw: OpenMeteoResponse["hourly"],
  from: number,
): HourlyForecast[] {
  return raw.time.slice(from, from + 24).map((time, offset) => {
    const i = from + offset;
    return {
      t: offset === 0 ? "Now" : hourLabel(time),
      temp: Math.round(raw.temperature_2m[i]),
      icon: describe(raw.weather_code[i]).icon,
      rain: pct(raw.precipitation_probability[i]),
    };
  });
}

function buildWeek(raw: OpenMeteoResponse["daily"]): DailyForecast[] {
  return raw.time.map((date, i) => ({
    day: i === 0 ? "Today" : weekdayLabel(date),
    date,
    icon: describe(raw.weather_code[i]).icon,
    hi: Math.round(raw.temperature_2m_max[i]),
    lo: Math.round(raw.temperature_2m_min[i]),
    rain: pct(raw.precipitation_probability_max[i]),
    rainMm: round1(raw.precipitation_sum?.[i]) ?? 0,
    uv: round1(raw.uv_index_max?.[i]),
  }));
}

/* ----------------------------------------------------- advisory reasoning */

/**
 * Turns the forecast into farm actions.
 *
 * These are deliberately simple, auditable rules rather than a model: spraying
 * needs low wind and a dry window, irrigation depends on whether rain is coming,
 * and field work should finish before the next wet day. Each one quotes the
 * number it acted on so the farmer can judge it.
 */
function deriveGuidance(
  wind: number,
  humidity: number,
  week: DailyForecast[],
): { advice: string; guidance: Advisory[] } {
  const today = week[0];
  const ahead = week.slice(1, 4);
  const nextWet = week.findIndex((d, i) => i > 0 && d.rain >= 60);
  const wetDay = nextWet === -1 ? null : week[nextWet];
  const rainComing = ahead.some((d) => d.rain >= 60);

  /* spraying — wind carries spray off target, rain washes it off.
   * One verdict drives both this card and the summary line, so the two can
   * never disagree with each other on the same screen. */
  const windy = wind >= 15;
  const wetToday = today.rain >= 50;
  const showery = !wetToday && today.rain >= 30;
  const verdict: "hold" | "caution" | "go" = windy || wetToday ? "hold" : showery ? "caution" : "go";

  const sprayBody = windy
    ? `Wind is ${wind} km/h today, strong enough to carry spray off target.`
    : wetToday
      ? `There is a ${today.rain}% chance of rain today, which would wash spray off the leaf.`
      : showery
        ? `Wind is ${wind} km/h, but rain chance is ${today.rain}% — a shower could still wash spray off.`
        : `Wind is ${wind} km/h and rain chance is only ${today.rain}%. Calm and dry.`;

  const sprayAction = windy
    ? "Hold off spraying until the wind drops below 15 km/h."
    : wetToday
      ? "Postpone spraying until the rain has passed."
      : showery
        ? "A shower is possible; check conditions and the product label before any spray."
        : "Weather appears calm and dry. Check the product label and a local expert before any spray.";

  const spraying: Advisory = {
    id: "spray",
    emoji: "🚿",
    title: "Spraying window",
    body: sprayBody,
    action: sprayAction,
    tone: verdict === "hold" ? "bg-clay-wash" : verdict === "caution" ? "bg-sun-wash" : "bg-wash",
  };

  /* irrigation — do not water ahead of rain */
  const peak = Math.max(...week.map((d) => d.hi));
  const irrigation: Advisory = {
    id: "irrigation",
    emoji: "💧",
    title: "Irrigation",
    body: wetDay
      ? `${wetDay.day} carries a ${wetDay.rain}% chance of rain.`
      : `No meaningful rain forecast in the next 7 days. Humidity is ${humidity}% and the week peaks at ${peak}°.`,
    action: wetDay
      ? `Rain is forecast for ${wetDay.day}; check soil moisture and crop needs before watering.`
      : "No meaningful rain is forecast; check soil moisture and crop needs before watering.",
    tone: "bg-sky-wash",
  };

  /* field work — get it done before the weather turns */
  const fieldWork: Advisory = {
    id: "field",
    emoji: "🌾",
    title: "Field work",
    body: wetDay
      ? `Conditions stay workable until ${wetDay.day}.`
      : `Steady all week — highs around ${today.hi}° and no heavy rain.`,
    action: wetDay
      ? `Rain is forecast for ${wetDay.day}; plan outdoor work around local conditions.`
      : "Weather appears suitable for outdoor work; check field conditions first.",
    tone: "bg-sun-wash",
  };

  /* The summary reads off the same verdict the spraying card used. */
  const advice =
    verdict === "hold"
      ? windy
        ? `Wind is ${wind} km/h today, too strong for even spray coverage. Irrigation and ground work are fine.`
        : `Rain is likely today at ${today.rain}%. Hold off on spraying, and keep anything that needs dry ground for later in the week.`
      : rainComing && wetDay
        ? `Today is workable, but rain arrives ${wetDay.day} at ${wetDay.rain}%. Bring forward anything that needs dry ground.`
        : verdict === "caution"
          ? `Mostly good for field work today, though there is a ${today.rain}% chance of a shower. Wind is ${wind} km/h.`
          : `Good weather for field activities today. ${today.rain}% chance of rain and ${wind} km/h wind.`;

  return { advice, guidance: [spraying, irrigation, fieldWork] };
}

/* ------------------------------------------------------------ the request */

export async function fetchWeather(
  lat: number,
  lon: number,
  signal?: AbortSignal,
): Promise<WeatherReport> {
  const raw = await getJson<OpenMeteoResponse>(buildUrl(lat, lon), { signal });

  const hourIndex = currentHourIndex(raw.hourly.time, raw.utc_offset_seconds);
  const week = buildWeek(raw.daily);
  const wind = Math.round(raw.current.wind_speed_10m);
  const humidity = Math.round(raw.current.relative_humidity_2m);

  // Open-Meteo does not report precipitation probability on the current block,
  // so take it from the hour we are actually in.
  const rainChance = pct(raw.hourly.precipitation_probability[hourIndex]);

  const sky = describe(raw.current.weather_code);
  const { advice, guidance } = deriveGuidance(wind, humidity, week);

  return {
    timezone: raw.timezone,
    temp: Math.round(raw.current.temperature_2m),
    feels: Math.round(raw.current.apparent_temperature),
    condition: sky.label,
    icon: sky.icon,
    rainChance,
    humidity,
    wind,
    advice,
    guidance,
    hourly: buildHourly(raw.hourly, hourIndex),
    week,
    details: {
      windDirection: compass(raw.current.wind_direction_10m),
      gusts: raw.current.wind_gusts_10m == null ? null : Math.round(raw.current.wind_gusts_10m),
      pressure: raw.current.surface_pressure == null ? null : Math.round(raw.current.surface_pressure),
      cloudCover: raw.current.cloud_cover == null ? null : Math.round(raw.current.cloud_cover),
      precipitationNow: round1(raw.current.precipitation),
      rainTodayMm: round1(raw.daily.precipitation_sum?.[0]),
      uvToday: round1(raw.daily.uv_index_max?.[0]),
      sunrise: clock(raw.daily.sunrise?.[0]),
      sunset: clock(raw.daily.sunset?.[0]),
      soilMoisture: raw.hourly.soil_moisture_0_to_1cm?.[hourIndex] == null ? null : Math.round(raw.hourly.soil_moisture_0_to_1cm[hourIndex]! * 100),
      soilTemp: round1(raw.hourly.soil_temperature_0cm?.[hourIndex]),
    },
    observedAt: new Date(toEpoch(raw.current.time, raw.utc_offset_seconds)),
  };
}

/* ----------------------------------------------------------------- cache */

const TTL_MS = 10 * 60_000;
const cache = new Map<string, { at: number; report: WeatherReport }>();

/**
 * Home and the weather screen both want the same forecast. Cache briefly so
 * moving between them does not fire a second request.
 */
export async function getWeather(
  lat: number,
  lon: number,
  signal?: AbortSignal,
): Promise<WeatherReport> {
  const key = `${lat},${lon}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.report;

  const report = await fetchWeather(lat, lon, signal);
  cache.set(key, { at: Date.now(), report });
  return report;
}

export function clearWeatherCache() {
  cache.clear();
}
