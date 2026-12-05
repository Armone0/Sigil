import type { Kamea, PlanetId } from '../types/sigil';

// ─────────────────────────────────────────────────────────────
//  The seven planetary kameas (Agrippa, De Occulta Philosophia II.22)
// ─────────────────────────────────────────────────────────────

export const KAMEAS: Record<PlanetId, Kamea> = {
  saturn: {
    id: 'saturn',
    name: 'Satürn',
    glyph: '♄\uFE0E',
    order: 3,
    metal: 'Kurşun',
    day: 'Cumartesi',
    defaultMapping: 'pythagorean',
    defaultReduction: 'modulo',
    lore: 'Lo Shu karesi. Yapı, zaman, sınırlar ve dayanıklılık.',
    grid: [
      [4, 9, 2],
      [3, 5, 7],
      [8, 1, 6],
    ],
  },
  jupiter: {
    id: 'jupiter',
    name: 'Jüpiter',
    glyph: '♃\uFE0E',
    order: 4,
    metal: 'Kalay',
    day: 'Perşembe',
    defaultMapping: 'ordinal',
    defaultReduction: 'modulo',
    lore: 'Genişleme, talih, bilgelik ve cömertlik.',
    grid: [
      [4, 14, 15, 1],
      [9, 7, 6, 12],
      [5, 11, 10, 8],
      [16, 2, 3, 13],
    ],
  },
  mars: {
    id: 'mars',
    name: 'Mars',
    glyph: '♂\uFE0E',
    order: 5,
    metal: 'Demir',
    day: 'Salı',
    defaultMapping: 'ordinal',
    defaultReduction: 'modulo',
    lore: 'İrade, cesaret, mücadele ve tutku.',
    grid: [
      [11, 24, 7, 20, 3],
      [4, 12, 25, 8, 16],
      [17, 5, 13, 21, 9],
      [10, 18, 1, 14, 22],
      [23, 6, 19, 2, 15],
    ],
  },
  sun: {
    id: 'sun',
    name: 'Güneş',
    glyph: '☉\uFE0E',
    order: 6,
    metal: 'Altın',
    day: 'Pazar',
    defaultMapping: 'ordinal',
    defaultReduction: 'modulo',
    lore: 'Işıltı, canlılık, kimlik ve başarı.',
    grid: [
      [6, 32, 3, 34, 35, 1],
      [7, 11, 27, 28, 8, 30],
      [19, 14, 16, 15, 23, 24],
      [18, 20, 22, 21, 17, 13],
      [25, 29, 10, 9, 26, 12],
      [36, 5, 33, 4, 2, 31],
    ],
  },
  venus: {
    id: 'venus',
    name: 'Venüs',
    glyph: '♀\uFE0E',
    order: 7,
    metal: 'Bakır',
    day: 'Cuma',
    defaultMapping: 'gematria',
    defaultReduction: 'decimal',
    lore: 'Aşk, güzellik, uyum ve çekim.',
    grid: [
      [22, 47, 16, 41, 10, 35, 4],
      [5, 23, 48, 17, 42, 11, 29],
      [30, 6, 24, 49, 18, 36, 12],
      [13, 31, 7, 25, 43, 19, 37],
      [38, 14, 32, 1, 26, 44, 20],
      [21, 39, 8, 33, 2, 27, 45],
      [46, 15, 40, 9, 34, 3, 28],
    ],
  },
  mercury: {
    id: 'mercury',
    name: 'Merkür',
    glyph: '☿\uFE0E',
    order: 8,
    metal: 'Cıva',
    day: 'Çarşamba',
    defaultMapping: 'gematria',
    defaultReduction: 'decimal',
    lore: 'Dil, akıl, yolculuk ve alışveriş.',
    grid: [
      [8, 58, 59, 5, 4, 62, 63, 1],
      [49, 15, 14, 52, 53, 11, 10, 56],
      [41, 23, 22, 44, 45, 19, 18, 48],
      [32, 34, 35, 29, 28, 38, 39, 25],
      [40, 26, 27, 37, 36, 30, 31, 33],
      [17, 47, 46, 20, 21, 43, 42, 24],
      [9, 55, 54, 12, 13, 51, 50, 16],
      [64, 2, 3, 61, 60, 6, 7, 57],
    ],
  },
  moon: {
    id: 'moon',
    name: 'Ay',
    glyph: '☽\uFE0E',
    order: 9,
    metal: 'Gümüş',
    day: 'Pazartesi',
    defaultMapping: 'gematria',
    defaultReduction: 'decimal',
    lore: 'Rüyalar, sezgi, döngüler ve gizli olan.',
    grid: [
      [37, 78, 29, 70, 21, 62, 13, 54, 5],
      [6, 38, 79, 30, 71, 22, 63, 14, 46],
      [47, 7, 39, 80, 31, 72, 23, 55, 15],
      [16, 48, 8, 40, 81, 32, 64, 24, 56],
      [57, 17, 49, 9, 41, 73, 33, 65, 25],
      [26, 58, 18, 50, 1, 42, 74, 34, 66],
      [67, 27, 59, 10, 51, 2, 43, 75, 35],
      [36, 68, 19, 60, 11, 52, 3, 44, 76],
      [77, 28, 69, 20, 61, 12, 53, 4, 45],
    ],
  },
};

export const PLANET_ORDER: PlanetId[] = ['saturn', 'jupiter', 'mars', 'sun', 'venus', 'mercury', 'moon'];
export const KAMEA_LIST: Kamea[] = PLANET_ORDER.map((id) => KAMEAS[id]);

export function magicConstant(order: number): number {
  return (order * (order * order + 1)) / 2;
}

export function maxValue(kamea: Kamea): number {
  return kamea.order * kamea.order;
}

export interface SquareCheck {
  valid: boolean;
  constant: number;
  rows: number[];
  cols: number[];
  diagonals: [number, number];
}

/** Verifies that every row, column and diagonal sums to the magic constant. */
export function validateMagicSquare(grid: number[][]): SquareCheck {
  const n = grid.length;
  const constant = magicConstant(n);
  const rows = grid.map((r) => r.reduce((a, b) => a + b, 0));
  const cols = grid[0].map((_, c) => grid.reduce((a, r) => a + r[c], 0));
  const d1 = grid.reduce((a, r, i) => a + r[i], 0);
  const d2 = grid.reduce((a, r, i) => a + r[n - 1 - i], 0);
  const values = new Set(grid.flat());
  const complete = values.size === n * n && [...values].every((v) => v >= 1 && v <= n * n);
  const valid =
    complete && rows.every((s) => s === constant) && cols.every((s) => s === constant) && d1 === constant && d2 === constant;
  return { valid, constant, rows, cols, diagonals: [d1, d2] };
}

const positionCache = new Map<PlanetId, Map<number, { row: number; col: number }>>();

/** Returns the row/col of a number inside a kamea. */
export function findPosition(kamea: Kamea, value: number): { row: number; col: number } {
  let lookup = positionCache.get(kamea.id);
  if (!lookup) {
    lookup = new Map();
    kamea.grid.forEach((r, row) => r.forEach((v, col) => lookup!.set(v, { row, col })));
    positionCache.set(kamea.id, lookup);
  }
  const pos = lookup.get(value);
  if (!pos) throw new Error(`${value} değeri ${kamea.name} karesinde yok`);
  return pos;
}
