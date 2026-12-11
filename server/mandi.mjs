const source = "https://api.agmarknet.gov.in/v1";
const crops = ["Wheat", "Soyabean", "Onion", "Cotton", "Tomato", "Potato"];
let filtersCache;
let filtersPending;
const priceCache = new Map();

function istDate(date) {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(date);
  const part = (type) => parts.find((item) => item.type === type).value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}

async function api(path, options = {}) {
  const response = await fetch(`${source}/${path}`, {
    ...options,
    signal: AbortSignal.timeout(15_000),
    headers: { Accept: "application/json", "Content-Type": "application/json", "User-Agent": "Smart-Farmer-AI/1.0", ...options.headers },
  });
  if (!response.ok) throw Error(`Agmarknet HTTP ${response.status}`);
  const result = await response.json();
  if (!result.data) throw Error("Agmarknet returned no data");
  return result.data;
}

async function filters() {
  if (filtersCache && Date.now() - filtersCache.at < 86_400_000) return filtersCache.data;
  filtersPending ||= api("daily-price-arrival/filters");
  try {
    const data = await filtersPending;
    filtersCache = { at: Date.now(), data };
    return data;
  } finally { filtersPending = undefined; }
}

export async function getMandiPrices(crop, stateId, now = new Date()) {
  const master = await filters();
  const commodity = master.cmdt_data.find((item) => item.cmdt_name === crop && crops.includes(crop));
  const state = master.state_data.find((item) => item.state_id === stateId && item.state_id !== 100000);
  if (!commodity || !state) return null;
  const key = `${crop}:${stateId}`;
  const cached = priceCache.get(key);
  if (cached && Date.now() - cached.at < 1_800_000) return cached.data;

  for (let day = 0; day < 3; day++) {
    const date = istDate(new Date(now.getTime() - day * 86_400_000));
    const data = await api("dashboard-data/", {
      method: "POST",
      body: JSON.stringify({ dashboard: "market_details_sp", date, commodity: [commodity.cmdt_id], state: [stateId], limit: 500, page: 1, format: "json" }),
    });
    const records = (data.records || []).filter((item) => item.status === "Reported Markets" &&
      item.unit_name_price === "Rs./Quintal" && Number.isFinite(Number(item.modal_price_wt)) && Number(item.modal_price_wt) > 0)
      .map((item) => ({ market: String(item.mkt_name).trim(), district: String(item.district_name).trim(), price: Number(item.modal_price_wt) }));
    if (records.length) {
      const result = { crop, state: state.state_name, date, records };
      priceCache.set(key, { at: Date.now(), data: result });
      return result;
    }
  }
  return { crop, state: state.state_name, date: null, records: [] };
}

export async function mandiMiddleware(req, res, next) {
  if (!req.url?.startsWith("/api/mandi")) return next();
  if (req.method !== "GET") return res.writeHead(405).end();
  const url = new URL(req.url, "http://localhost");
  try {
    if (url.pathname === "/api/mandi/states") {
      const data = await filters();
      const states = data.state_data.filter((item) => item.state_id !== 100000)
        .map((item) => ({ id: item.state_id, name: item.state_name }));
      return res.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify(states));
    }
    if (url.pathname !== "/api/mandi/prices") return res.writeHead(404).end();
    const stateId = Number(url.searchParams.get("state"));
    const result = await getMandiPrices(url.searchParams.get("crop"), stateId);
    if (!result) return res.writeHead(400).end();
    return res.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify(result));
  } catch (error) {
    console.error("Mandi request failed:", error instanceof Error ? error.message : "Unknown error");
    return res.writeHead(502, { "Content-Type": "application/json" }).end(JSON.stringify({ error: "Mandi prices are unavailable. Please try again later." }));
  }
}
