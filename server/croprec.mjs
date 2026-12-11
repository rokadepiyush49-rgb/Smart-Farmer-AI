// Crop recommendation from a trained random forest (see ml/crop_recommendation/).
// The model is plain JSON exported by train.py, so no Python runs at request time.
import { readFileSync } from "node:fs";

const modelUrl = new URL("./models/crop-recommendation.json", import.meta.url);
let cached;

export function loadModel() {
  cached ||= JSON.parse(readFileSync(modelUrl, "utf8"));
  return cached;
}

export const cropNames = {
  rice: "Rice", maize: "Maize", chickpea: "Chickpea (chana)", kidneybeans: "Kidney beans (rajma)",
  pigeonpeas: "Pigeon pea (tur)", mothbeans: "Moth bean (matki)", mungbean: "Mung bean (moong)",
  blackgram: "Black gram (urad)", lentil: "Lentil (masoor)", pomegranate: "Pomegranate", banana: "Banana",
  mango: "Mango", grapes: "Grapes", watermelon: "Watermelon", muskmelon: "Muskmelon", apple: "Apple",
  orange: "Orange", papaya: "Papaya", coconut: "Coconut", cotton: "Cotton", jute: "Jute", coffee: "Coffee",
};

function treeProbabilities(nodes, x) {
  let node = nodes[0];
  while (!node.leaf) node = nodes[x[node.f] <= node.t ? node.l : node.r];
  return node.leaf;
}

export function predictProbabilities(input, model = loadModel()) {
  const x = model.features.map((name) => input[name]);
  const sum = model.classes.map(() => 0);
  for (const tree of model.trees) treeProbabilities(tree, x).forEach((p, i) => { sum[i] += p; });
  return sum.map((p) => p / model.trees.length);
}

const limits = { N: [0, 400], P: [0, 400], K: [0, 400], temperature: [-10, 55], humidity: [0, 100], ph: [0, 14], rainfall: [0, 5000] };

export function validateInput(body) {
  const input = {};
  for (const [name, [min, max]] of Object.entries(limits)) {
    const value = typeof body?.[name] === "string" && body[name].trim() !== "" ? Number(body[name]) : body?.[name];
    if (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max) return { error: `Enter a valid ${name} value between ${min} and ${max}.` };
    input[name] = value;
  }
  return { input };
}

export function recommendCrops(input, model = loadModel(), top = 3) {
  const probabilities = predictProbabilities(input, model);
  const outOfRange = model.features.filter((name) => {
    const [min, max] = model.featureRanges[name];
    return input[name] < min || input[name] > max;
  }).map((name) => ({ feature: name, value: input[name], trainedRange: model.featureRanges[name] }));
  const ranked = probabilities.map((probability, i) => ({ crop: model.classes[i], name: cropNames[model.classes[i]] || model.classes[i], probability: Math.round(probability * 1000) / 1000 }))
    .sort((a, b) => b.probability - a.probability).slice(0, top);
  return {
    recommendations: ranked,
    outOfRange,
    model: { name: model.name, trainedOn: model.trainedOn, rows: model.dataset.rows, crops: model.classes.length, metrics: model.metrics },
  };
}

function readJson(req, limit = 4_096) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on("data", (chunk) => { size += chunk.length; if (size > limit) { reject(Object.assign(Error("Request too large."), { status: 413 })); req.destroy(); } else chunks.push(chunk); });
    req.on("end", () => { try { resolve(JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}")); } catch { reject(Object.assign(Error("Invalid JSON."), { status: 400 })); } });
    req.on("error", reject);
  });
}

const send = (res, status, body) => res.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(body));

export async function cropRecommendationMiddleware(req, res, next) {
  if (!req.url?.startsWith("/api/recommend/crop")) return next();
  try {
    if (req.method === "GET") {
      const model = loadModel();
      return send(res, 200, { features: model.features, featureRanges: model.featureRanges, crops: model.classes.map((crop) => ({ crop, name: cropNames[crop] || crop })), metrics: model.metrics, trainedOn: model.trainedOn, rows: model.dataset.rows });
    }
    if (req.method !== "POST") return res.writeHead(405).end();
    const { input, error } = validateInput(await readJson(req));
    if (error) return send(res, 400, { error });
    return send(res, 200, recommendCrops(input));
  } catch (failure) {
    const status = failure?.status || 500;
    if (status === 500) console.error("Crop recommendation failed:", failure instanceof Error ? failure.message : "Unknown error");
    return send(res, status, { error: status === 500 ? "Crop recommendation is unavailable." : failure.message });
  }
}
