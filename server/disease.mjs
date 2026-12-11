// Leaf disease classifier (see ml/disease_classifier/). A MobileNetV2 transfer learning model trained on
// PlantVillage plus rice, wheat, cotton, sugarcane and black gram datasets, exported to ONNX and run with onnxruntime-node.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { userFromRequest } from "./workflow.mjs";
import { lookAtLeafPhoto } from "./assistant.mjs";

const SIZE = 160;
export const PIXEL_BYTES = SIZE * SIZE * 3;
export const LOW_CONFIDENCE = 0.6;
const modelUrl = new URL("./models/leaf-disease.onnx", import.meta.url);
const metaUrl = new URL("./models/leaf-disease.json", import.meta.url);
let meta;
let sessionPromise;

export function loadMeta() {
  meta ||= JSON.parse(readFileSync(metaUrl, "utf8"));
  return meta;
}

async function session() {
  sessionPromise ||= import("onnxruntime-node").then(({ InferenceSession }) => InferenceSession.create(fileURLToPath(modelUrl)))
    .catch((error) => { sessionPromise = undefined; throw error; });
  return sessionPromise;
}

const tidy = (text) => text.replaceAll("_", " ").replace(/\s+/g, " ").trim();

/** "Tomato___Late_blight" -> { crop: "Tomato", condition: "Late blight", healthy: false } */
export function describeLabel(label) {
  const [crop, condition = ""] = label.split("___");
  const healthy = condition === "healthy";
  return { label, crop: tidy(crop).replace(/,$/, ""), condition: healthy ? "Healthy" : tidy(condition), healthy };
}

/** Decode base64 RGB bytes (160 x 160 x 3, row-major) into a Uint8Array, or null if invalid. */
export function decodePixels(value) {
  if (typeof value !== "string" || value.length > 120_000 || !/^[A-Za-z0-9+/]+=*$/.test(value)) return null;
  const bytes = Buffer.from(value, "base64");
  return bytes.length === PIXEL_BYTES ? new Uint8Array(bytes) : null;
}

export async function classifyPixels(pixels) {
  const { Tensor } = await import("onnxruntime-node");
  const model = loadMeta();
  const runner = await session();
  const input = new Tensor("float32", Float32Array.from(pixels), [1, SIZE, SIZE, 3]);
  const output = await runner.run({ [runner.inputNames[0]]: input });
  const probabilities = Array.from(output[runner.outputNames[0]].data);
  const ranked = probabilities.map((p, i) => ({ ...describeLabel(model.classes[i]), probability: Math.round(p * 1000) / 1000 }))
    .sort((a, b) => b.probability - a.probability).slice(0, 3);
  return {
    top: ranked,
    lowConfidence: ranked[0].probability < LOW_CONFIDENCE,
    model: { name: model.name, trainedOn: model.trainedOn, heldOutAccuracy: model.metrics.heldOutAccuracy, heldOutTop3: model.metrics.heldOutTop3, topCropAccuracy: model.metrics.perCropAccuracy?.[ranked[0].crop]?.accuracy ?? null },
    probabilities,
  };
}

/** Short record stored with a consultation so the expert sees what the model said. */
export async function modelCheckFor(pixelsBase64) {
  const pixels = decodePixels(pixelsBase64);
  if (!pixels) return null;
  const { top, lowConfidence, model } = await classifyPixels(pixels);
  return { top: top.map(({ label, crop, condition, healthy, probability }) => ({ label, crop, condition, healthy, probability })), lowConfidence, model: model.name, trainedOn: model.trainedOn };
}

export function supportedCrops() {
  return [...new Set(loadMeta().classes.map((label) => describeLabel(label).crop))];
}

/** Crops whose training data has no healthy class: the model always names a disease for them. */
export function cropsWithoutHealthy() {
  const labels = loadMeta().classes.map(describeLabel);
  return supportedCrops().filter((crop) => !labels.some((item) => item.crop === crop && item.healthy));
}

const lookRequests = new Map();

function readJson(req, limit = 160_000) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on("data", (chunk) => { size += chunk.length; if (size > limit) { reject(Object.assign(Error("Request too large."), { status: 413 })); req.destroy(); } else chunks.push(chunk); });
    req.on("end", () => { try { resolve(JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}")); } catch { reject(Object.assign(Error("Invalid JSON."), { status: 400 })); } });
    req.on("error", reject);
  });
}

const send = (res, status, body) => res.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store" }).end(JSON.stringify(body));

export async function diseaseMiddleware(req, res, next) {
  if (!req.url?.startsWith("/api/disease")) return next();
  try {
    const path = new URL(req.url, "http://localhost").pathname;
    if (req.method === "GET" && path === "/api/disease/info") {
      const model = loadMeta();
      return send(res, 200, { crops: supportedCrops(), cropsWithoutHealthy: cropsWithoutHealthy(), classes: model.classes.length, metrics: { heldOutAccuracy: model.metrics.heldOutAccuracy, heldOutTop3: model.metrics.heldOutTop3, perCropAccuracy: model.metrics.perCropAccuracy || {} }, trainedOn: model.trainedOn, imagesUsed: model.dataset.imagesUsed, inputSize: SIZE });
    }
    if (path === "/api/disease/ai-look") {
      if (req.method !== "POST") return res.writeHead(405).end();
      const user = await userFromRequest(req);
      if (!user) return send(res, 401, { error: "Sign in to ask for an AI look." });
      const now = Date.now();
      const recent = (lookRequests.get(user.id) || []).filter((time) => now - time < 60_000);
      if (recent.length >= 5) return send(res, 429, { error: "Please wait a minute before asking again." });
      lookRequests.set(user.id, [...recent, now]);
      const { crop, photo } = await readJson(req, 1_100_000);
      if (typeof crop !== "string" || !crop.trim() || crop.length > 60) return send(res, 400, { error: "Enter the crop name first." });
      if (typeof photo !== "string") return send(res, 400, { error: "Choose a leaf photo first." });
      try {
        const observations = await lookAtLeafPhoto(crop.trim(), photo);
        if (!observations) return send(res, 503, { error: "The AI look is not available right now. You can still ask an expert." });
        return send(res, 200, { observations, source: "Gemini (general AI model, not trained on your crop's disease photos)" });
      } catch (failure) {
        if (failure?.status === 400) throw failure;
        console.error("AI leaf look failed:", failure instanceof Error ? failure.message : "Unknown error");
        return send(res, failure?.upstreamStatus === 429 ? 429 : 502, { error: failure?.upstreamStatus === 429 ? "AI usage limit reached. Please try again later." : "The AI look is unavailable. Please try again or ask an expert." });
      }
    }
    if (path !== "/api/disease/classify") return send(res, 404, { error: "Not found." });
    if (req.method !== "POST") return res.writeHead(405).end();
    if (!(await userFromRequest(req))) return send(res, 401, { error: "Sign in to check a leaf photo." });
    const pixels = decodePixels((await readJson(req)).pixels);
    if (!pixels) return send(res, 400, { error: "Send a 160 x 160 RGB image." });
    const { top, lowConfidence, model } = await classifyPixels(pixels);
    return send(res, 200, { top, lowConfidence, model, supportedCrops: supportedCrops(), cropsWithoutHealthy: cropsWithoutHealthy() });
  } catch (failure) {
    const status = failure?.status || 500;
    if (status === 500) console.error("Leaf disease check failed:", failure instanceof Error ? failure.message : "Unknown error");
    return send(res, status, { error: status === 500 ? "The leaf disease check is unavailable." : failure.message });
  }
}
