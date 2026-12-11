import type { CropId } from "@/components/CropGlyph";

const known: Record<string, CropId> = {
  wheat: "wheat", rice: "rice", paddy: "rice", maize: "maize", corn: "maize", tomato: "tomato", potato: "potato",
  soybean: "soybean", soyabean: "soybean", cotton: "cotton", onion: "onion", sugarcane: "sugarcane",
};

/** Matches a crop name the farmer typed to one of the drawn crop icons, if any. */
export function cropIdFor(name: string | null | undefined): CropId | null {
  const word = (name || "").trim().toLowerCase().split(/[\s,(]/)[0];
  return known[word] ?? null;
}

/** Whole days since an ISO date, or null when the date is missing or in the future. */
export function daysSince(date: string | null | undefined): number | null {
  if (!date) return null;
  const start = Date.parse(date);
  if (Number.isNaN(start)) return null;
  const days = Math.floor((Date.now() - start) / 86_400_000);
  return days >= 0 ? days + 1 : null;
}

export function greetingKey(hour = new Date().getHours()): "greet.morning" | "greet.afternoon" | "greet.evening" {
  return hour < 12 ? "greet.morning" : hour < 17 ? "greet.afternoon" : "greet.evening";
}
