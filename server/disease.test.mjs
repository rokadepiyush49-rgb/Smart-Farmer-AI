import assert from "node:assert/strict";
import { test } from "node:test";
import { classifyPixels, decodePixels, describeLabel, loadMeta, PIXEL_BYTES } from "./disease.mjs";

test("ONNX model in Node matches the probabilities TensorFlow exported", async () => {
  const { parityCheck, classes } = loadMeta();
  const pixels = decodePixels(parityCheck.inputBase64);
  assert.equal(pixels.length, PIXEL_BYTES);
  const { probabilities } = await classifyPixels(pixels);
  assert.equal(probabilities.length, classes.length);
  probabilities.forEach((p, i) => assert.ok(Math.abs(p - parityCheck.probabilities[i]) < 1e-3, classes[i]));
});

test("rejects pixel data of the wrong size or format", () => {
  assert.equal(decodePixels(Buffer.alloc(10).toString("base64")), null);
  assert.equal(decodePixels("not base64!"), null);
  assert.equal(decodePixels(42), null);
});

test("turns dataset labels into readable crop and condition", () => {
  assert.deepEqual(describeLabel("Tomato___Late_blight"), { label: "Tomato___Late_blight", crop: "Tomato", condition: "Late blight", healthy: false });
  assert.equal(describeLabel("Pepper,_bell___healthy").crop, "Pepper, bell");
  assert.equal(describeLabel("Potato___healthy").healthy, true);
});
