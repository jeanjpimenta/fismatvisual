export type PresetId =
  | 'gaussianWave'
  | 'gaussianHill'
  | 'paraboloid'
  | 'saddle'
  | 'sinusoidal'
  | 'mexicanHat'
  | 'rosenbrock'
  | 'himmelblau'
  | 'ripple'
  | 'parametricWave';

export interface FunctionPreset {
  id: PresetId;
  expr: string;
  formulaDisplay: string;
  domain: [number, number, number, number]; // [xMin, xMax, yMin, yMax]
  defaultParams?: { a?: number; b?: number; c?: number };
}

export const FUNCTION_PRESETS: FunctionPreset[] = [
  {
    id: 'gaussianWave',
    expr: '1.2 * exp(-(x^2 + y^2)) + 0.3 * sen(1.5 * y)',
    formulaDisplay: 'f(x, y) = 1.2 e^{-(x² + y²)} + 0.3 sen(1.5y)',
    domain: [-2.5, 2.5, -2.5, 2.5],
  },
  {
    id: 'gaussianHill',
    expr: '1.5 * exp(-(x^2 + y^2))',
    formulaDisplay: 'f(x, y) = 1.5 e^{-(x² + y²)}',
    domain: [-2.5, 2.5, -2.5, 2.5],
  },
  {
    id: 'paraboloid',
    expr: '0.25 * (x^2 + y^2)',
    formulaDisplay: 'f(x, y) = 0.25 (x² + y²)',
    domain: [-2.5, 2.5, -2.5, 2.5],
  },
  {
    id: 'saddle',
    expr: '0.35 * (x^2 - y^2)',
    formulaDisplay: 'f(x, y) = 0.35 (x² − y²)',
    domain: [-2.5, 2.5, -2.5, 2.5],
  },
  {
    id: 'sinusoidal',
    expr: 'sen(x) * cos(y)',
    formulaDisplay: 'f(x, y) = sen(x) · cos(y)',
    domain: [-3.5, 3.5, -3.5, 3.5],
  },
  {
    id: 'mexicanHat',
    expr: '1.6 * sen(sqrt(x^2 + y^2) + 0.0001) / (sqrt(x^2 + y^2) + 0.0001)',
    formulaDisplay: 'f(x, y) = 1.6 sen(r) / r,  r = √(x² + y²)',
    domain: [-6, 6, -6, 6],
  },
  {
    id: 'rosenbrock',
    expr: '0.02 * ((1 - x)^2 + 10 * (y - x^2)^2)',
    formulaDisplay: 'f(x, y) = 0.02 [(1 − x)² + 10(y − x²)²]',
    domain: [-2, 2, -1, 3],
  },
  {
    id: 'himmelblau',
    expr: '0.015 * ((x^2 + y - 11)^2 + (x + y^2 - 7)^2)',
    formulaDisplay: 'f(x, y) = 0.015 [(x² + y − 11)² + (x + y² − 7)²]',
    domain: [-4.5, 4.5, -4.5, 4.5],
  },
  {
    id: 'ripple',
    expr: '0.8 * cos(2 * sqrt(x^2 + y^2)) * exp(-0.18 * (x^2 + y^2))',
    formulaDisplay: 'f(x, y) = 0.8 cos(2r) · e^{-0.18 r²}',
    domain: [-4, 4, -4, 4],
  },
  {
    id: 'parametricWave',
    expr: 'a * sen(b * x) * cos(c * y)',
    formulaDisplay: 'f(x, y) = a · sen(bx) · cos(cy)',
    domain: [-3.5, 3.5, -3.5, 3.5],
    defaultParams: { a: 1.0, b: 1.2, c: 1.2 },
  },
];
