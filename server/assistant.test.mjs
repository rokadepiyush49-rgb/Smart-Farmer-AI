import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { test } from "node:test";

process.env.GEMINI_API_KEY = "test-key";
const { assistantMiddleware, reviewCropPhoto, lookAtLeafPhoto } = await import("./assistant.mjs");

function ask(fetchImpl, question = "Hello") {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = fetchImpl;
  const req = new EventEmitter();
  req.url = "/api/assistant";
  req.method = "POST";
  req.headers = { host: "localhost:5175", "content-type": "application/json" };
  req.socket = { remoteAddress: `test-${Math.random()}` };

  return new Promise((resolve, reject) => {
    const res = {
      writeHead(status) { this.status = status; return this; },
      end(body) { globalThis.fetch = originalFetch; resolve({ status: this.status, body: JSON.parse(body) }); },
    };
    try {
      assistantMiddleware(req, res, reject);
      req.emit("data", JSON.stringify({ question }));
      req.emit("end");
    } catch (error) {
      globalThis.fetch = originalFetch;
      reject(error);
    }
  });
}

test("retries one overloaded Gemini response and returns the answer", async () => {
  let calls = 0;
  const response = await ask(async (url) => {
    assert.match(url, /gemini-flash-lite-latest/);
    calls++;
    return calls === 1
      ? { status: 503, ok: false }
      : { status: 200, ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text: "Hello farmer" }] } }] }) };
  });
  assert.equal(calls, 2);
  assert.deepEqual(response, { status: 200, body: { answer: "Hello farmer" } });
});

test("reports a persistent overload without inventing an answer", async () => {
  const response = await ask(async () => ({ status: 503, ok: false }));
  assert.equal(response.status, 503);
  assert.match(response.body.error, /busy/i);
});

test("rejects oversized requests before calling Gemini", async () => {
  const response = await ask(() => { throw Error("Gemini should not be called"); }, "x".repeat(10_001));
  assert.equal(response.status, 413);
  assert.match(response.body.error, /too large/i);
});

test("sends an explicitly supplied crop photo as inline Gemini image data", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (_url, options) => {
    const payload = JSON.parse(options.body);
    assert.deepEqual(payload.contents[0].parts[1].inlineData, { mimeType: "image/png", data: "aGVsbG8=" });
    assert.match(payload.systemInstruction.parts[0].text, /cannot confirm a disease/);
    return { ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text: "Brown spots are visible." }] } }] }) };
  };
  try {
    assert.equal(await reviewCropPhoto("Rice", "Brown spots", "data:image/png;base64,aGVsbG8="), "Brown spots are visible.");
    await assert.rejects(reviewCropPhoto("Rice", "Spots", "data:text/plain;base64,aGVsbG8="), /Invalid crop photo/);
  } finally { globalThis.fetch = originalFetch; }
});

test("AI leaf look sends the crop and photo, words results as possibilities, and rejects other files", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (_url, options) => {
    const payload = JSON.parse(options.body);
    assert.match(payload.contents[0].parts[0].text, /Chilli/);
    assert.deepEqual(payload.contents[0].parts[1].inlineData, { mimeType: "image/jpeg", data: "aGVsbG8=" });
    assert.match(payload.systemInstruction.parts[0].text, /never as a diagnosis/);
    assert.match(payload.systemInstruction.parts[0].text, /Do not name pesticides/);
    return { ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text: "Seen: curled leaves." }] } }] }) };
  };
  try {
    assert.equal(await lookAtLeafPhoto("Chilli", "data:image/jpeg;base64,aGVsbG8="), "Seen: curled leaves.");
    await assert.rejects(lookAtLeafPhoto("Chilli", "data:text/plain;base64,aGVsbG8="), /JPEG, PNG or WebP/);
  } finally { globalThis.fetch = originalFetch; }
});
