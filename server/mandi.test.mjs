import assert from "node:assert/strict";
import { test } from "node:test";
import { getMandiPrices } from "./mandi.mjs";

test("returns only dated, valid reported mandi prices", async () => {
  const originalFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, options) => {
    calls.push({ url, options });
    const data = calls.length === 1
      ? { cmdt_data: [{ cmdt_id: 1, cmdt_name: "Wheat" }], state_data: [{ state_id: 20, state_name: "Maharashtra" }] }
      : { records: [
        { status: "Reported Markets", unit_name_price: "Rs./Quintal", modal_price_wt: "2500.00", mkt_name: "APMC Wardha ", district_name: "Wardha" },
        { status: "Non-reported Markets", unit_name_price: "Rs./Quintal", modal_price_wt: "9999", mkt_name: "Other", district_name: "Wardha" },
        { status: "Reported Markets", unit_name_price: "Rs./Quintal", modal_price_wt: "0", mkt_name: "Invalid", district_name: "Wardha" },
      ] };
    return { ok: true, json: async () => ({ data }) };
  };
  try {
    const report = await getMandiPrices("Wheat", 20, new Date("2026-12-11T08:00:00Z"));
    assert.deepEqual(report, { crop: "Wheat", state: "Maharashtra", date: "2026-12-11", records: [{ market: "APMC Wardha", district: "Wardha", price: 2500 }] });
    assert.equal(JSON.parse(calls[1].options.body).date, "2026-12-11");
    assert.equal(await getMandiPrices("Unknown", 20), null);
  } finally { globalThis.fetch = originalFetch; }
});
