/**
 * ضجيج محدَّد لتشكيل الكثبان — بلا مكتبات، ونفس البذرة تعطي نفس الرمل.
 * 🅰️ الوكيل ١
 */

function hash2(x: number, y: number, seed: number): number {
  let h = seed ^ Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function smooth(t: number): number {
  return t * t * (3 - 2 * t);
}

/** ضجيج قيمي ثنائي — نتيجته بين 0 و1. */
export function valueNoise(x: number, y: number, seed: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = smooth(x - xi);
  const yf = smooth(y - yi);

  const a = hash2(xi, yi, seed);
  const b = hash2(xi + 1, yi, seed);
  const c = hash2(xi, yi + 1, seed);
  const d = hash2(xi + 1, yi + 1, seed);

  const top = a + (b - a) * xf;
  const bot = c + (d - c) * xf;
  return top + (bot - top) * yf;
}

/** ضجيج مركَّب من طبقات — كثبان كبيرة فوقها تموّجات صغيرة. */
export function fbm(x: number, y: number, seed: number, octaves = 4): number {
  let sum = 0;
  let amp = 1;
  let norm = 0;
  let fx = x;
  let fy = y;
  for (let i = 0; i < octaves; i++) {
    sum += valueNoise(fx, fy, seed + i * 1013) * amp;
    norm += amp;
    amp *= 0.5;
    fx *= 2.03;
    fy *= 1.97;
  }
  return norm > 0 ? sum / norm : 0;
}

/**
 * تموّج الكثبان: حوافّ حادّة في اتّجاه واحد كما تفعل الريح الحقيقية.
 * القيمة بين 0 و1.
 */
export function duneField(x: number, z: number, seed: number): number {
  const broad = fbm(x * 0.0065, z * 0.0065, seed, 3);
  const ridge = Math.abs(fbm(x * 0.021 + 3.1, z * 0.019 - 1.7, seed + 77, 3) * 2 - 1);
  const ripple = fbm(x * 0.16, z * 0.055, seed + 991, 2);
  return broad * 0.72 + (1 - ridge) * 0.2 + ripple * 0.08;
}
