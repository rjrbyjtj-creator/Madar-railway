import test from "node:test";
import assert from "node:assert/strict";
import { calculateQuadraticRoots, computeStatistics, convertLearningUnits } from "./education-mcp-tools.js";

test("quadratic roots support two real, repeated, and complex cases", () => {
  const real = calculateQuadraticRoots({ a: 1, b: -3, c: 2 });
  assert.equal(real.kind, "two-real");
  assert.deepEqual(real.roots, [1, 2]);
  const repeated = calculateQuadraticRoots({ a: 1, b: 2, c: 1 });
  assert.equal(repeated.kind, "repeated-real");
  assert.deepEqual(repeated.roots, [-1, -1]);
  const complex = calculateQuadraticRoots({ a: 1, b: 0, c: 1 });
  assert.equal(complex.kind, "complex-conjugates");
  assert.equal(complex.roots[0].imaginary, -1);
  assert.equal(complex.roots[1].imaginary, 1);
});

test("quadratic tool rejects invalid and unbounded coefficients", () => {
  assert.throws(() => calculateQuadraticRoots({ a: 0, b: 1, c: 1 }));
  assert.throws(() => calculateQuadraticRoots({ a: Infinity, b: 1, c: 1 }));
  assert.throws(() => calculateQuadraticRoots({ a: 1e30, b: 1, c: 1 }));
});

test("statistics returns correct mean, median, range and population spread", () => {
  const result = computeStatistics([1, 2, 3, 4, 5]);
  assert.equal(result.mean, 3);
  assert.equal(result.median, 3);
  assert.equal(result.min, 1);
  assert.equal(result.max, 5);
  assert.equal(result.populationVariance, 2);
  assert.equal(result.populationStandardDeviation, Math.sqrt(2));
});

test("statistics accepts an even-sized sample and rejects invalid values", () => {
  assert.equal(computeStatistics([2, 4, 6, 8]).median, 5);
  assert.throws(() => computeStatistics([]));
  assert.throws(() => computeStatistics(Array(1001).fill(1)));
  assert.throws(() => computeStatistics([1, NaN]));
});

test("unit conversion checks physical dimensions and supports common school units", () => {
  assert.equal(convertLearningUnits(72, "km/h", "m/s").result, 20);
  assert.equal(convertLearningUnits(250, "cm", "m").result, 2.5);
  assert.equal(convertLearningUnits(2, "kJ", "J").result, 2000);
  assert.throws(() => convertLearningUnits(1, "kg", "m"));
  assert.throws(() => convertLearningUnits(1, "kg", "unknown"));
});
