/** Shared input style for workflow forms. */
export const field = "w-full rounded-2xl border border-transparent bg-cream px-4 py-3.5 text-[15px] text-canopy outline-none transition placeholder:text-muted/80 focus:border-leaf/40 focus:bg-white focus:ring-4 focus:ring-sprout/15";

export function timeAgo(value?: string) {
  if (!value) return "";
  const minutes = Math.round((Date.now() - Date.parse(value)) / 60_000);
  if (Number.isNaN(minutes)) return "";
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;
  const days = Math.round(hours / 24);
  return days === 1 ? "yesterday" : `${days} days ago`;
}
