export type QuadraticInput = { a: unknown; b: unknown; c: unknown };

function finiteNumber(value: unknown, label: string, maxAbs = 1e12): number {
  if (typeof value !== "number" || !Number.isFinite(value) || Math.abs(value) > maxAbs) {
    throw new Error(label + " must be a finite number within the supported range.");
  }
  return value;
}

export function calculateQuadraticRoots(input: QuadraticInput) {
  const a = finiteNumber(input.a, "a");
  const b = finiteNumber(input.b, "b");
  const c = finiteNumber(input.c, "c");
  if (a === 0) throw new Error("Coefficient a cannot be zero for a quadratic equation.");
  const discriminant = b * b - 4 * a * c;
  const denominator = 2 * a;
  if (discriminant >= 0) {
    const root = Math.sqrt(discriminant);
    return {
      equation: `${a}x² + ${b}x + ${c} = 0`,
      discriminant,
      roots: [(-b - root) / denominator, (-b + root) / denominator],
      kind: discriminant === 0 ? "repeated-real" : "two-real",
    };
  }
  const imaginary = Math.sqrt(-discriminant) / Math.abs(denominator);
  return {
    equation: `${a}x² + ${b}x + ${c} = 0`,
    discriminant,
    roots: [{ real: -b / denominator, imaginary: -imaginary }, { real: -b / denominator, imaginary }],
    kind: "complex-conjugates",
  };
}

export function computeStatistics(value: unknown) {
  if (!Array.isArray(value) || value.length < 1 || value.length > 1000) {
    throw new Error("values must be an array containing 1 to 1000 finite numbers.");
  }
  const values = value.map((item, index) => finiteNumber(item, "values[" + index + "]", 1e15));
  const sorted = [...values].sort((x, y) => x - y);
  const count = sorted.length;
  const mean = sorted.reduce((total, current) => total + current, 0) / count;
  const middle = Math.floor(count / 2);
  const median = count % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
  const populationVariance = sorted.reduce((total, current) => total + (current - mean) ** 2, 0) / count;
  return {
    count,
    mean,
    median,
    min: sorted[0],
    max: sorted[count - 1],
    populationVariance,
    populationStandardDeviation: Math.sqrt(populationVariance),
  };
}

const UNITS: Record<string, { dimension: string; factor: number }> = {
  m: { dimension: "length", factor: 1 },
  cm: { dimension: "length", factor: 0.01 },
  mm: { dimension: "length", factor: 0.001 },
  km: { dimension: "length", factor: 1000 },
  kg: { dimension: "mass", factor: 1 },
  g: { dimension: "mass", factor: 0.001 },
  mg: { dimension: "mass", factor: 0.000001 },
  s: { dimension: "time", factor: 1 },
  min: { dimension: "time", factor: 60 },
  h: { dimension: "time", factor: 3600 },
  "m/s": { dimension: "speed", factor: 1 },
  "km/h": { dimension: "speed", factor: 1 / 3.6 },
  L: { dimension: "volume", factor: 1 },
  mL: { dimension: "volume", factor: 0.001 },
  J: { dimension: "energy", factor: 1 },
  kJ: { dimension: "energy", factor: 1000 },
  Pa: { dimension: "pressure", factor: 1 },
  kPa: { dimension: "pressure", factor: 1000 },
};

export function convertLearningUnits(value: unknown, from: unknown, to: unknown) {
  const number = finiteNumber(value, "value");
  if (typeof from !== "string" || typeof to !== "string" || !UNITS[from] || !UNITS[to]) {
    throw new Error("The requested units are not supported.");
  }
  if (UNITS[from].dimension !== UNITS[to].dimension) {
    throw new Error("Units must belong to the same physical dimension.");
  }
  const converted = number * UNITS[from].factor / UNITS[to].factor;
  return { value: number, from, to, result: converted, dimension: UNITS[from].dimension };
}
