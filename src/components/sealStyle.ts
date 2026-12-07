import type { Letter } from '../engine/letterCodec';
import { normalizeName } from '../engine/numerology';
import { DEFAULT_STYLE } from '../engine/ornaments';
import type { SigilStyle } from '../types/sigil';

/** Which name the seal is made from: the sender, or sender + addressee when the name is too short. */
export function sealName(letter: Pick<Letter, 'from' | 'to'>): string {
  const from = letter.from.trim();
  if (normalizeName(from).length >= 3) return from;
  const both = `${from}${letter.to.trim()}`;
  return normalizeName(both).length >= 3 ? both : 'Sigil';
}

export function plainSealStyle(color: string, strokeWidth = 10): SigilStyle {
  return {
    ...DEFAULT_STYLE,
    color,
    strokeWidth,
    glow: 0.35,
    showGrid: false,
    showNumbers: false,
    borderStyle: 'none',
    ringCount: 0,
    ornaments: [],
    markerStyle: 'classic',
    inscription: { ...DEFAULT_STYLE.inscription, placement: 'none', text: '' },
  };
}

