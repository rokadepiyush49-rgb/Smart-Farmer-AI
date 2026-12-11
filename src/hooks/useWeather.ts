import { useCallback } from "react";
import { useAsync } from "./useAsync";
import { useFarmLocation } from "./useFarmLocation";
import { clearWeatherCache, getWeather, type WeatherReport } from "@/services/weather";

/**
 * Live forecast for the farm. Shared by the home screen and the weather screen;
 * the service caches briefly so moving between them costs one request.
 */
export function useWeather() {
  const { location, setLocation } = useFarmLocation();
  const lat = location?.lat ?? null;
  const lon = location?.lon ?? null;

  const task = useCallback(
    async (signal: AbortSignal) => {
      if (lat === null || lon === null) throw new Error("Choose a location for weather.");
      return { lat, lon, report: await getWeather(lat, lon, signal) };
    },
    [lat, lon],
  );

  const state = useAsync<{ lat: number; lon: number; report: WeatherReport }>(task, [lat, lon]);
  const current = state.data?.lat === lat && state.data.lon === lon;
  const { reload } = state;

  // A manual retry should skip the cache, otherwise it just replays the failure.
  const retry = useCallback(() => {
    clearWeatherCache();
    reload();
  }, [reload]);

  return { ...state, data: location && current ? state.data!.report : null, error: location ? state.error : null, loading: !!location && (state.loading || (!current && !state.error)), retry, location, setLocation };
}
