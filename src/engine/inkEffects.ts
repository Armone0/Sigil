// ─────────────────────────────────────────────────────────────
//  Ink & gold-leaf looks, as plain SVG <defs> markup.
//  The same string is used on screen (React) and in exported files.
// ─────────────────────────────────────────────────────────────

export type InkLook = 'gold' | 'ink' | 'flat';

function hex(c: string): [number, number, number] {
  const m = c.replace('#', '');
  const v = m.length === 3 ? m.split('').map((x) => x + x).join('') : m.padEnd(6, '0');
  return [parseInt(v.slice(0, 2), 16), parseInt(v.slice(2, 4), 16), parseInt(v.slice(4, 6), 16)];
}

/** Mix colour a toward b by t (0…1). */
export function mix(a: string, b: string, t: number): string {
  const A = hex(a);
  const B = hex(b);
  return `#${A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('')}`;
}

export interface InkIds {
  fill: string;
  filter: string;
}

export function inkIds(id: string): InkIds {
  return { fill: `${id}-fill`, filter: `${id}-fx` };
}

/**
 * `period` = distance between baselines, so every line gets the same
 * gold sweep (light at the top of the letters, deep at the foot).
 */
export function inkDefs(id: string, look: InkLook, color: string, period: number, firstBaseline: number): string {
  const { fill, filter } = inkIds(id);
  if (look === 'flat') return `<linearGradient id="${fill}"><stop offset="0" stop-color="${color}"/></linearGradient>`;

  if (look === 'gold') {
    const top = firstBaseline - period * 0.62;
    return `
<linearGradient id="${fill}" gradientUnits="userSpaceOnUse" x1="0" y1="${top.toFixed(1)}" x2="0" y2="${(top + period).toFixed(1)}" spreadMethod="repeat">
  <stop offset="0" stop-color="${mix(color, '#fff7dc', 0.55)}"/>
  <stop offset="0.38" stop-color="${mix(color, '#fff2c8', 0.15)}"/>
  <stop offset="0.62" stop-color="${color}"/>
  <stop offset="0.9" stop-color="${mix(color, '#2a1a05', 0.38)}"/>
  <stop offset="1" stop-color="${mix(color, '#fff7dc', 0.4)}"/>
</linearGradient>
<filter id="${filter}" x="-4%" y="-8%" width="108%" height="116%" color-interpolation-filters="sRGB">
  <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="4" result="grain"/>
  <feDisplacementMap in="SourceGraphic" in2="grain" scale="1.4" xChannelSelector="R" yChannelSelector="G" result="rough"/>
  <feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves="3" seed="11" result="clouds"/>
  <feColorMatrix in="clouds" type="saturate" values="0" result="cloudsG"/>
  <feComponentTransfer in="cloudsG" result="mottle">
    <feFuncR type="linear" slope="0.5" intercept="0.72"/><feFuncG type="linear" slope="0.5" intercept="0.72"/><feFuncB type="linear" slope="0.5" intercept="0.72"/>
  </feComponentTransfer>
  <feBlend in="rough" in2="mottle" mode="multiply" result="mottled"/>
  <feComposite in="mottled" in2="rough" operator="in" result="leaf"/>
  <feGaussianBlur in="rough" stdDeviation="1.1" result="bump"/>
  <feSpecularLighting in="bump" surfaceScale="2.6" specularConstant="0.85" specularExponent="24" lighting-color="#fff5d6" result="spec">
    <feDistantLight azimuth="240" elevation="50"/>
  </feSpecularLighting>
  <feComposite in="spec" in2="rough" operator="in" result="shine"/>
  <feMerge><feMergeNode in="leaf"/><feMergeNode in="shine"/></feMerge>
</filter>`;
  }

  // Iron-gall ink on paper: darker pools, slightly feathered edges, a faint bleed.
  return `
<linearGradient id="${fill}"><stop offset="0" stop-color="${color}"/></linearGradient>
<filter id="${filter}" x="-4%" y="-8%" width="108%" height="116%" color-interpolation-filters="sRGB">
  <feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves="2" seed="7" result="grain"/>
  <feDisplacementMap in="SourceGraphic" in2="grain" scale="1.8" xChannelSelector="R" yChannelSelector="G" result="rough"/>
  <feGaussianBlur in="rough" stdDeviation="0.9" result="bleedBlur"/>
  <feColorMatrix in="bleedBlur" type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 0.35 0" result="bleed"/>
  <feTurbulence type="fractalNoise" baseFrequency="0.06" numOctaves="3" seed="2" result="clouds"/>
  <feColorMatrix in="clouds" type="saturate" values="0" result="cloudsG"/>
  <feComponentTransfer in="cloudsG" result="pool">
    <feFuncR type="linear" slope="0.9" intercept="0.45"/><feFuncG type="linear" slope="0.9" intercept="0.45"/><feFuncB type="linear" slope="0.9" intercept="0.45"/>
  </feComponentTransfer>
  <feBlend in="rough" in2="pool" mode="multiply" result="pooled"/>
  <feComposite in="pooled" in2="rough" operator="in" result="ink"/>
  <feMerge><feMergeNode in="bleed"/><feMergeNode in="ink"/></feMerge>
</filter>`;
}
