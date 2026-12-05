import type { LetterMapping, LetterValue, MappingId, ReductionId } from '../types/sigil';

// ─────────────────────────────────────────────────────────────
//  Letter → number mappings (configurable registry)
//  Add a new mapping by adding an entry to MAPPINGS.
// ─────────────────────────────────────────────────────────────

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

function fromGroups(groups: Record<number, string>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [num, letters] of Object.entries(groups)) {
    for (const ch of letters) out[ch] = Number(num);
  }
  return out;
}

const PYTHAGOREAN = fromGroups({
  1: 'AJS',
  2: 'BKT',
  3: 'CLU',
  4: 'DMV',
  5: 'ENW',
  6: 'FOX',
  7: 'GPY',
  8: 'HQZ',
  9: 'IR',
});

const CHALDEAN = fromGroups({
  1: 'AIJQY',
  2: 'BKR',
  3: 'CGLS',
  4: 'DMT',
  5: 'EHNX',
  6: 'UVW',
  7: 'OZ',
  8: 'FP',
});

const ORDINAL: Record<string, number> = Object.fromEntries(
  [...ALPHABET].map((ch, i) => [ch, i + 1]),
);

/** Latin gematria in the Agrippan manner: units, tens, hundreds. */
const GEMATRIA: Record<string, number> = Object.fromEntries(
  [...ALPHABET].map((ch, i) => {
    const place = Math.floor(i / 9); // 0 units, 1 tens, 2 hundreds
    const digit = (i % 9) + 1;
    return [ch, digit * 10 ** place];
  }),
);

export const MAPPINGS: Record<MappingId, LetterMapping> = {
  pythagorean: {
    id: 'pythagorean',
    label: 'Pisagor',
    description: 'Batı 1–9 döngüsü: A=1 … I=9, J=1 … R=9, S=1 … Z=8.',
    values: PYTHAGOREAN,
  },
  chaldean: {
    id: 'chaldean',
    label: 'Keldani',
    description: 'Ses titreşimine dayalı Babil 1–8 sistemi; 9 kutsal sayılır ve kullanılmaz.',
    values: CHALDEAN,
  },
  ordinal: {
    id: 'ordinal',
    label: 'Sıra',
    description: 'Alfabedeki sıra: A=1 … Z=26.',
    values: ORDINAL,
  },
  gematria: {
    id: 'gematria',
    label: 'Latin Gematria',
    description: 'Agrippa basamak değerleri: A–I = 1–9, J–R = 10–90, S–Z = 100–800.',
    values: GEMATRIA,
  },
};

export const MAPPING_LIST = Object.values(MAPPINGS);

export const REDUCTIONS: Record<ReductionId, { label: string; description: string }> = {
  modulo: {
    label: 'Döngüsel',
    description: 'Kareden büyük değerler başa sarar: v → ((v − 1) mod n²) + 1.',
  },
  decimal: {
    label: 'Ondalık (Agrippa)',
    description: 'Değer sığana kadar sondaki sıfırlar atılır: 300 → 30 → 3. Klasik Rönesans yöntemi.',
  },
  'digital-root': {
    label: 'Rakam toplamı',
    description: 'Değer kareye sığana kadar rakamlar tekrar tekrar toplanır.',
  },
};

// ─────────────────────────────────────────────────────────────
//  Normalisation
// ─────────────────────────────────────────────────────────────

const SPECIAL: Record<string, string> = {
  ß: 'SS',
  ẞ: 'SS',
  Æ: 'AE',
  æ: 'AE',
  Œ: 'OE',
  œ: 'OE',
  Ø: 'O',
  ø: 'O',
  Ł: 'L',
  ł: 'L',
  Đ: 'D',
  đ: 'D',
  ı: 'I',
  İ: 'I',
  Þ: 'TH',
  þ: 'TH',
};

/**
 * Uppercase, transliterate accents (Ş→S, Ğ→G, Ü→U, É→E …) and remove
 * every character that is not A–Z.
 */
export function normalizeName(raw: string): string {
  const replaced = [...raw].map((ch) => SPECIAL[ch] ?? ch).join('');
  return replaced
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase()
    .replace(/[^A-Z]/g, '');
}

export type NameValidation =
  | { ok: true; normalized: string }
  | { ok: false; reason: string };

export const MAX_NAME_LETTERS = 32;

export function validateName(raw: string): NameValidation {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: false, reason: 'Başlamak için bir isim yaz.' };
  const normalized = normalizeName(trimmed);
  if (!normalized) return { ok: false, reason: 'Bu isimde karenin okuyabileceği bir harf yok.' };
  if (normalized.length > MAX_NAME_LETTERS)
    return { ok: false, reason: `En fazla ${MAX_NAME_LETTERS} harf olabilir.` };
  return { ok: true, normalized };
}

// ─────────────────────────────────────────────────────────────
//  Reduction into the square's range 1 … n²
// ─────────────────────────────────────────────────────────────

function digitSum(v: number): number {
  return String(v)
    .split('')
    .reduce((a, d) => a + Number(d), 0);
}

export function reduceValue(value: number, max: number, reduction: ReductionId): number {
  if (value >= 1 && value <= max) return value;
  let v = value;
  switch (reduction) {
    case 'decimal':
      while (v > max && v % 10 === 0) v /= 10;
      break;
    case 'digital-root':
      while (v > max && v >= 10) v = digitSum(v);
      break;
    case 'modulo':
      break;
  }
  if (v < 1 || v > max) v = ((((v - 1) % max) + max) % max) + 1;
  return v;
}

export function nameToLetters(
  normalized: string,
  mappingId: MappingId,
  maxValue: number,
  reduction: ReductionId,
): LetterValue[] {
  const mapping = MAPPINGS[mappingId];
  return [...normalized]
    .filter((ch) => mapping.values[ch] !== undefined)
    .map((char) => {
      const raw = mapping.values[char];
      return { char, raw, value: reduceValue(raw, maxValue, reduction) };
    });
}
