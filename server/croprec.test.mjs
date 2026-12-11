import assert from "node:assert/strict";
import { test } from "node:test";
import { loadModel, predictProbabilities, recommendCrops, validateInput } from "./croprec.mjs";

test("JS forest matches the probabilities scikit-learn exported", () => {
  const model = loadModel();
  const { inputs, probabilities } = model.parityCheck;
  inputs.forEach((row, r) => {
    const input = Object.fromEntries(model.features.map((name, i) => [name, row[i]]));
    predictProbabilities(input, model).forEach((p, i) => assert.ok(Math.abs(p - probabilities[r][i]) < 1e-3, `row ${r} class ${model.classes[i]}`));
  });
});

test("recommends rice for a typical rice row from the dataset", () => {
  const result = recommendCrops({ N: 90, P: 42, K: 43, temperature: 20.9, humidity: 82, ph: 6.5, rainfall: 203 });
  assert.equal(result.recommendations[0].crop, "rice");
  assert.equal(result.recommendations.length, 3);
  assert.deepEqual(result.outOfRange, []);
  assert.ok(result.model.metrics.heldOutAccuracy > 0.9);
});

test("flags inputs outside the training range", () => {
  const result = recommendCrops({ N: 300, P: 42, K: 43, temperature: 20.9, humidity: 82, ph: 6.5, rainfall: 203 });
  assert.equal(result.outOfRange[0].feature, "N");
});

test("rejects missing or impossible values", () => {
  assert.ok(validateInput({ N: 10 }).error);
  assert.ok(validateInput({ N: 10, P: 10, K: 10, temperature: 25, humidity: 140, ph: 7, rainfall: 100 }).error);
  assert.deepEqual(validateInput({ N: "10", P: 10, K: 10, temperature: 25, humidity: 60, ph: 7, rainfall: 100 }).input.N, 10);
});
