// ─────────────────────────────────────────────────────────────
//  Core domain types for SIGIL FORGE
// ─────────────────────────────────────────────────────────────

export type PlanetId = 'saturn' | 'jupiter' | 'mars' | 'sun' | 'venus' | 'mercury' | 'moon';

export type MappingId = 'pythagorean' | 'chaldean' | 'ordinal' | 'gematria';

/** How a letter value that is larger than the square is brought inside it. */
export type ReductionId = 'modulo' | 'decimal' | 'digital-root';

/** Which construction method turns a number sequence into points. */
export type MethodId = 'kamea-trace' | 'kamea-wheel';

export type LineStyle = 'straight' | 'curved' | 'arc';

export type BorderStyle = 'none' | 'single' | 'double' | 'runic' | 'zodiac';

export type MarkerStyle = 'classic' | 'circle-arrow' | 'minimal' | 'none';

export type OrnamentShape =
  | 'circle'
  | 'triangle'
  | 'square'
  | 'pentagram'
  | 'hexagram'
  | 'heptagram'
  | 'octagram'
  | 'dots'
  | 'cross';

export interface LetterMapping {
  id: MappingId;
  label: string;
  description: string;
  /** Raw (unreduced) value for each supported letter. */
  values: Record<string, number>;
}

export interface Kamea {
  id: PlanetId;
  name: string;
  glyph: string;
  order: number; // n of the n×n square
  grid: number[][];
  metal: string;
  day: string;
  /** Default numerology preset that suits this square best. */
  defaultMapping: MappingId;
  defaultReduction: ReductionId;
  lore: string;
}

export interface LetterValue {
  char: string;
  raw: number; // value from the mapping
  value: number; // value after reduction into 1..n²
}

/** Everything that changes WHICH sigil is generated (the algorithm inputs). */
export interface SigilSettings {
  planet: PlanetId;
  method: MethodId;
  mapping: MappingId;
  reduction: ReductionId;
  lineStyle: LineStyle;
  /** Variant seed — REGENERATE increments it; deterministic per value. */
  variant: number;
}

export interface Ornament {
  id: string;
  shape: OrnamentShape;
  /** Radius as a fraction of the outer circle (0.05 – 1). */
  radius: number;
  rotation: number; // degrees
  strokeWidth: number;
  opacity: number; // 0 – 1
  dashed: boolean;
}

export type InscriptionPlacement = 'outer' | 'inner' | 'none';

/** A sentence written around the seal in a chosen font (rendered as paths). */
export interface Inscription {
  text: string;
  fontKey: string;
  placement: InscriptionPlacement;
  size: number;
  spacing: number;
  rotation: number; // degrees; where the middle of the text sits (0 = top)
}

/** Everything that changes how the sigil LOOKS (editor-controlled). */
export interface SigilStyle {
  strokeWidth: number;
  color: string;
  glow: number; // 0 – 1
  showGrid: boolean;
  showNumbers: boolean;
  borderStyle: BorderStyle;
  ringCount: number; // extra inner rings 0 – 3
  markerStyle: MarkerStyle;
  rotation: number; // degrees
  lineCap: 'round' | 'square';
  ornaments: Ornament[];
  inscription: Inscription;
  /** Çift mühür: a second name traced on the same square, in its own colour. */
  partner?: Partner;
}

export interface SigilPoint {
  x: number;
  y: number;
  row: number;
  col: number;
  value: number;
  /** Index in the original sequence. */
  index: number;
}

export interface SigilSegment {
  from: SigilPoint;
  to: SigilPoint;
  /** Path data for this segment alone, beginning with an M command. */
  d: string;
  /** Unit tangent vector at the segment end (for the end marker). */
  endTangent: { x: number; y: number };
}

export interface SigilLoop {
  x: number;
  y: number;
  r: number;
  count: number;
  value: number;
}

export interface GridCell {
  row: number;
  col: number;
  x: number;
  y: number;
  value: number;
  size: number;
}

export interface SigilGeometry {
  size: number; // viewBox size (square)
  center: number;
  radius: number; // outer circle radius
  points: SigilPoint[]; // one per sequence entry
  segments: SigilSegment[];
  loops: SigilLoop[];
  pathD: string;
  start: SigilPoint;
  end: SigilPoint;
  endTangent: { x: number; y: number };
  /** Grid layout (for kamea-trace) or wheel layout (for kamea-wheel). */
  cells: GridCell[];
  layout: 'grid' | 'wheel';
  gridBox?: { x: number; y: number; size: number };
}

export interface SigilResult {
  originalName: string;
  normalized: string;
  letters: LetterValue[];
  sequence: number[];
  settings: SigilSettings;
  kamea: Kamea;
  geometry: SigilGeometry;
}

export interface Partner {
  name: string;
  color: string;
  /** Mark where the two traces cross. */
  knots: boolean;
}

/** One page of the Digital Grimoire. */
export interface GrimoireEntry {
  id: string;
  title: string;
  name: string;
  description: string;
  tags: string[];
  favorite: boolean;
  createdAt: number;
  updatedAt: number;
  settings: SigilSettings;
  style: SigilStyle;
  sequence: number[];
}

/** The sigil the user is currently working on. */
export interface Session {
  name: string;
  settings: SigilSettings;
  style: SigilStyle;
  /** When editing a grimoire entry, its id. */
  entryId: string | null;
}
