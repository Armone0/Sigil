import { motion } from 'framer-motion';
import { useContext, useId, useMemo, type ReactNode, type Ref } from 'react';
import { drawOrnament } from '../engine/ornaments';
import { meetings } from '../engine/pairKnots';
import { generateSigil } from '../engine/sigilGenerator';
import { textOnCircle } from '../engine/typography';
import { FontsContext } from '../hooks/useFonts';
import type { SigilResult, SigilStyle } from '../types/sigil';

export interface SigilRendererProps {
  result: SigilResult;
  style: SigilStyle;
  /** Animate the stroke being drawn when mounted / when `animationKey` changes. */
  animate?: boolean;
  duration?: number;
  delay?: number;
  /** Show only the first N segments (construction view). */
  visibleSegments?: number;
  /** Hide frame (border, rings, ornaments). */
  bare?: boolean;
  /** Draw a transparent background (for export) — otherwise also transparent. */
  className?: string;
  svgRef?: Ref<SVGSVGElement>;
  title?: string;
  /** Static ids for export (no React useId colons). */
  staticId?: string;
  /** Placement when nested inside another SVG. */
  x?: number;
  y?: number;
  width?: number;
  height?: number;
}

const r2 = (v: number) => Math.round(v * 100) / 100;

/**
 * Pure SVG sigil renderer. The same component is used on screen,
 * in thumbnails, and (via renderToStaticMarkup) for SVG/PNG export.
 */
export function SigilRenderer({
  result,
  style,
  animate = false,
  duration,
  delay = 0,
  visibleSegments,
  bare = false,
  className,
  svgRef,
  title,
  staticId,
  x,
  y,
  width,
  height,
}: SigilRendererProps) {
  const reactId = useId();
  const uid = staticId ?? `sf${reactId.replace(/[^a-zA-Z0-9]/g, '')}`;
  const g = result.geometry;
  const { center: c, radius: R, size } = g;
  const sw = style.strokeWidth;
  const color = style.color;
  const drawTime = duration ?? Math.min(1.2 + g.segments.length * 0.35, 5);
  const segmentsToShow = visibleSegments === undefined ? g.segments.length : Math.max(0, visibleSegments);
  const isPartial = visibleSegments !== undefined;
  const showEnd = !isPartial || segmentsToShow >= g.segments.length;
  const visited = new Set(result.sequence);
  const fonts = useContext(FontsContext);
  const ins = style.inscription;

  // ── Inscription (sentence around the seal, as glyph outlines) ──
  const inscriptionD = useMemo(() => {
    if (bare || !ins || ins.placement === 'none' || !ins.text.trim()) return '';
    const stack = fonts.stack(ins.fontKey);
    if (!stack) return '';
    const outerEdge = style.borderStyle === 'none' ? R : R + 26;
    const r = ins.placement === 'outer' ? outerEdge + 16 : R - 16 - ins.size * 0.72;
    return textOnCircle(ins.text, stack, { cx: c, cy: c, r, size: ins.size, spacing: ins.spacing, centerDeg: -90 + ins.rotation });
  }, [bare, ins, fonts, style.borderStyle, R, c]);

  // ── Border ─────────────────────────────────────────────────
  const border = (() => {
    if (bare || style.borderStyle === 'none') return null;
    const outer = R + 26;
    const inner = R + 12;
    const items: ReactNode[] = [];
    if (style.borderStyle === 'single') {
      items.push(<circle key="o" cx={c} cy={c} r={outer} fill="none" stroke={color} strokeWidth={1.6} opacity={0.75} />);
    } else {
      items.push(<circle key="o" cx={c} cy={c} r={outer} fill="none" stroke={color} strokeWidth={1.6} opacity={0.8} />);
      items.push(<circle key="i" cx={c} cy={c} r={inner} fill="none" stroke={color} strokeWidth={0.9} opacity={0.6} />);
    }
    if (style.borderStyle === 'runic') {
      for (let i = 0; i < 72; i++) {
        const a = (i / 72) * Math.PI * 2 - Math.PI / 2;
        const long = i % 6 === 0;
        const r1 = inner + (long ? 0 : 4);
        const r2v = outer - (long ? 0 : 4);
        items.push(
          <line
            key={`t${i}`}
            x1={r2(c + r1 * Math.cos(a))}
            y1={r2(c + r1 * Math.sin(a))}
            x2={r2(c + r2v * Math.cos(a))}
            y2={r2(c + r2v * Math.sin(a))}
            stroke={color}
            strokeWidth={long ? 1.4 : 0.7}
            opacity={long ? 0.85 : 0.45}
          />,
        );
      }
    }
    if (style.borderStyle === 'zodiac') {
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
        items.push(
          <line
            key={`z${i}`}
            x1={r2(c + inner * Math.cos(a))}
            y1={r2(c + inner * Math.sin(a))}
            x2={r2(c + outer * Math.cos(a))}
            y2={r2(c + outer * Math.sin(a))}
            stroke={color}
            strokeWidth={1.1}
            opacity={0.8}
          />,
        );
        const mid = a + Math.PI / 12;
        const mr = (inner + outer) / 2;
        items.push(
          <rect
            key={`zd${i}`}
            x={r2(c + mr * Math.cos(mid) - 2.6)}
            y={r2(c + mr * Math.sin(mid) - 2.6)}
            width={5.2}
            height={5.2}
            fill={color}
            opacity={0.7}
            transform={`rotate(45 ${r2(c + mr * Math.cos(mid))} ${r2(c + mr * Math.sin(mid))})`}
          />,
        );
      }
    }
    return <g>{items}</g>;
  })();

  // ── Inner rings ────────────────────────────────────────────
  const rings = bare
    ? null
    : Array.from({ length: style.ringCount }, (_, i) => (
        <circle
          key={`ring${i}`}
          cx={c}
          cy={c}
          r={R - i * 16}
          fill="none"
          stroke={color}
          strokeWidth={i === 0 ? 1.2 : 0.7}
          opacity={0.5 - i * 0.1}
          strokeDasharray={i === 2 ? '2 8' : undefined}
        />
      ));

  // ── Ornaments ──────────────────────────────────────────────
  const ornaments = bare
    ? null
    : style.ornaments.map((o) => {
        const d = drawOrnament(o, c, c, R);
        const common = {
          fill: 'none',
          stroke: color,
          strokeWidth: o.strokeWidth,
          opacity: o.opacity,
          strokeDasharray: o.dashed ? '6 7' : undefined,
          strokeLinejoin: 'round' as const,
        };
        if (d.kind === 'circle') return <circle key={o.id} cx={c} cy={c} r={d.r} {...common} />;
        if (d.kind === 'dots')
          return (
            <g key={o.id} opacity={o.opacity}>
              {d.dots!.map((p, i) => (
                <circle key={i} cx={r2(p.x)} cy={r2(p.y)} r={p.r} fill={color} />
              ))}
            </g>
          );
        return <path key={o.id} d={d.d} {...common} />;
      });

  // ── Grid / wheel ───────────────────────────────────────────
  const grid = (() => {
    if (!style.showGrid && !style.showNumbers) return null;
    const items: ReactNode[] = [];
    if (g.layout === 'grid' && g.gridBox) {
      const { x, y, size: s } = g.gridBox;
      const n = result.kamea.order;
      if (style.showGrid) {
        items.push(
          <rect key="box" x={r2(x)} y={r2(y)} width={r2(s)} height={r2(s)} fill="none" stroke={color} strokeWidth={1} opacity={0.32} />,
        );
        for (let i = 1; i < n; i++) {
          const p = r2(x + (s / n) * i);
          items.push(<line key={`v${i}`} x1={p} y1={r2(y)} x2={p} y2={r2(y + s)} stroke={color} strokeWidth={0.7} opacity={0.2} />);
          const q = r2(y + (s / n) * i);
          items.push(<line key={`h${i}`} x1={r2(x)} y1={q} x2={r2(x + s)} y2={q} stroke={color} strokeWidth={0.7} opacity={0.2} />);
        }
      }
    } else if (style.showGrid) {
      items.push(<circle key="wheel" cx={c} cy={c} r={R * 0.74} fill="none" stroke={color} strokeWidth={0.8} opacity={0.3} />);
      items.push(<circle key="wheel2" cx={c} cy={c} r={R * 0.84} fill="none" stroke={color} strokeWidth={0.6} opacity={0.2} />);
    }
    if (style.showNumbers) {
      const fontSize = g.layout === 'grid' ? Math.max(13, g.cells[0].size * 0.24) : Math.max(11, Math.min(26, g.cells[0].size * 0.32));
      g.cells.forEach((cell) => {
        let tx = cell.x;
        let ty = cell.y;
        if (g.layout === 'grid') {
          tx = cell.x - cell.size * 0.3;
          ty = cell.y - cell.size * 0.22;
        } else {
          const a = Math.atan2(cell.y - c, cell.x - c);
          tx = c + R * 0.84 * Math.cos(a) * 1.07;
          ty = c + R * 0.84 * Math.sin(a) * 1.07;
        }
        items.push(
          <text
            key={`n${cell.value}`}
            x={r2(tx)}
            y={r2(ty)}
            fill={visited.has(cell.value) ? color : '#77736B'}
            opacity={visited.has(cell.value) ? 0.85 : 0.45}
            fontSize={r2(fontSize)}
            fontFamily="Cinzel, Georgia, serif"
            textAnchor="middle"
            dominantBaseline="central"
          >
            {cell.value}
          </text>,
        );
      });
    }
    return <g>{items}</g>;
  })();

  // ── Nodes (visited points) ─────────────────────────────────
  const nodes = [...new Map(g.points.map((p) => [p.value, p])).values()].map((p) => (
    <circle key={`node${p.value}`} cx={r2(p.x)} cy={r2(p.y)} r={sw * 0.55 + 1.5} fill={color} opacity={0.55} />
  ));

  // ── Path ───────────────────────────────────────────────────
  const pathProps = {
    fill: 'none',
    stroke: color,
    strokeWidth: sw,
    strokeLinecap: style.lineCap,
    strokeLinejoin: 'round' as const,
  };

  const segmentPaths = isPartial
    ? g.segments.slice(0, segmentsToShow).map((s, i) =>
        animate && i === segmentsToShow - 1 ? (
          <motion.path
            key={`seg${i}`}
            d={s.d}
            {...pathProps}
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.7, ease: 'easeInOut' }}
          />
        ) : (
          <path key={`seg${i}`} d={s.d} {...pathProps} />
        ),
      )
    : null;

  const mainPath = isPartial ? null : animate ? (
    <motion.path
      d={g.pathD}
      {...pathProps}
      initial={{ pathLength: 0, opacity: 0.2 }}
      animate={{ pathLength: 1, opacity: 1 }}
      transition={{ duration: drawTime, delay, ease: [0.65, 0, 0.35, 1] }}
    />
  ) : (
    <path d={g.pathD} {...pathProps} />
  );

  // ── Loops (repeated numbers) ───────────────────────────────
  const loops = g.loops
    .filter((l) => !isPartial || g.points.findIndex((p) => p.value === l.value) <= segmentsToShow)
    .map((l, i) => (
      <circle key={`loop${i}`} cx={r2(l.x)} cy={r2(l.y - l.r)} r={r2(l.r)} fill="none" stroke={color} strokeWidth={sw * 0.8} />
    ));

  // ── Markers ────────────────────────────────────────────────
  const markers = (() => {
    if (style.markerStyle === 'none') return null;
    const s = g.start;
    const e = g.end;
    const t = g.endTangent;
    const nrm = { x: -t.y, y: t.x };
    const out: ReactNode[] = [];
    if (style.markerStyle === 'classic') {
      out.push(<circle key="ms" cx={r2(s.x)} cy={r2(s.y)} r={r2(8 + sw * 1.2)} fill="none" stroke={color} strokeWidth={sw * 0.8} />);
      if (showEnd) {
        const half = 16 + sw * 1.6;
        out.push(
          <line
            key="me"
            x1={r2(e.x + nrm.x * half)}
            y1={r2(e.y + nrm.y * half)}
            x2={r2(e.x - nrm.x * half)}
            y2={r2(e.y - nrm.y * half)}
            stroke={color}
            strokeWidth={sw}
            strokeLinecap={style.lineCap}
          />,
        );
      }
    } else if (style.markerStyle === 'circle-arrow') {
      out.push(<circle key="ms" cx={r2(s.x)} cy={r2(s.y)} r={r2(6 + sw)} fill={color} />);
      if (showEnd) {
        const L = 18 + sw * 2;
        const W = 9 + sw;
        const tip = { x: e.x + t.x * L * 0.45, y: e.y + t.y * L * 0.45 };
        const base = { x: tip.x - t.x * L, y: tip.y - t.y * L };
        out.push(
          <path
            key="me"
            d={`M ${r2(tip.x)} ${r2(tip.y)} L ${r2(base.x + nrm.x * W)} ${r2(base.y + nrm.y * W)} L ${r2(base.x - nrm.x * W)} ${r2(base.y - nrm.y * W)} Z`}
            fill={color}
          />,
        );
      }
    } else {
      out.push(<circle key="ms" cx={r2(s.x)} cy={r2(s.y)} r={r2(4 + sw * 0.8)} fill={color} />);
      if (showEnd) out.push(<circle key="me" cx={r2(e.x)} cy={r2(e.y)} r={r2(2.5 + sw * 0.5)} fill={color} />);
    }
    return animate && !isPartial ? (
      <motion.g initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: delay + drawTime * 0.9, duration: 0.6 }}>
        {out}
      </motion.g>
    ) : (
      <g>{out}</g>
    );
  })();

  const glowId = `${uid}-glow`;

  // ── Partner (çift mühür): a second name on the same square ──
  const partnerName = style.partner?.name.trim() ?? '';
  const partner = useMemo(() => (bare || !partnerName ? null : generateSigil(partnerName, result.settings)), [bare, partnerName, result.settings]);
  const knots = useMemo(() => (partner && style.partner?.knots ? meetings(result, partner) : []), [partner, result, style.partner?.knots]);
  const partnerLayer = (() => {
    if (!partner || isPartial || !style.partner) return null;
    const pc = style.partner.color;
    const pg = partner.geometry;
    const props = { fill: 'none', stroke: pc, strokeWidth: sw, strokeLinecap: style.lineCap, strokeLinejoin: 'round' as const };
    const pDelay = delay + drawTime * 0.45;
    const knotSize = sw * 0.7 + 5;
    return (
      <g>
        {style.glow > 0 && (
          <g filter={`url(#${glowId})`} opacity={style.glow * 0.8}>
            <path d={pg.pathD} {...props} strokeWidth={sw * 1.6} />
          </g>
        )}
        {animate ? (
          <motion.path d={pg.pathD} {...props} initial={{ pathLength: 0, opacity: 0.2 }} animate={{ pathLength: 1, opacity: 1 }} transition={{ duration: drawTime, delay: pDelay, ease: [0.65, 0, 0.35, 1] }} />
        ) : (
          <path d={pg.pathD} {...props} />
        )}
        {pg.loops.map((l, i) => (
          <circle key={`pl${i}`} cx={r2(l.x)} cy={r2(l.y - l.r)} r={r2(l.r)} fill="none" stroke={pc} strokeWidth={sw * 0.8} />
        ))}
        {style.markerStyle !== 'none' && (
          <>
            <circle cx={r2(pg.start.x)} cy={r2(pg.start.y)} r={r2(4 + sw * 0.8)} fill="none" stroke={pc} strokeWidth={sw * 0.6} />
            <circle cx={r2(pg.end.x)} cy={r2(pg.end.y)} r={r2(2.5 + sw * 0.5)} fill={pc} />
          </>
        )}
        {knots.map((k, i) => {
          const node = (
            <rect
              x={r2(k.x - knotSize / 2)}
              y={r2(k.y - knotSize / 2)}
              width={r2(knotSize)}
              height={r2(knotSize)}
              fill="#f3e6c4"
              stroke="#0a0907"
              strokeWidth={1.5}
              transform={`rotate(45 ${r2(k.x)} ${r2(k.y)})`}
            />
          );
          return animate ? (
            <motion.g key={`k${i}`} initial={{ opacity: 0, scale: 0.4 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: pDelay + drawTime + i * 0.12, duration: 0.4 }} style={{ transformOrigin: `${r2(k.x)}px ${r2(k.y)}px` }}>
              {node}
            </motion.g>
          ) : (
            <g key={`k${i}`}>{node}</g>
          );
        })}
      </g>
    );
  })();

  const pad = 40;

  return (
    <svg
      ref={svgRef}
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`${-pad} ${-pad} ${size + pad * 2} ${size + pad * 2}`}
      className={className}
      x={x}
      y={y}
      width={width}
      height={height}
      role="img"
      aria-label={title ?? `${result.originalName} mührü`}
    >
      {title && <title>{title}</title>}
      <defs>
        <filter id={glowId} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation={4 + style.glow * 10} />
        </filter>
      </defs>
      <g transform={style.rotation ? `rotate(${style.rotation} ${c} ${c})` : undefined}>
        {border}
        {rings}
        {ornaments}
        {grid}
        {nodes}
        {style.glow > 0 && (
          <g filter={`url(#${glowId})`} opacity={style.glow * 0.9}>
            {isPartial ? (
              g.segments.slice(0, segmentsToShow).map((s, i) => <path key={`gs${i}`} d={s.d} {...pathProps} strokeWidth={sw * 1.6} />)
            ) : animate ? (
              <motion.path
                d={g.pathD}
                {...pathProps}
                strokeWidth={sw * 1.6}
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: drawTime, delay, ease: [0.65, 0, 0.35, 1] }}
              />
            ) : (
              <path d={g.pathD} {...pathProps} strokeWidth={sw * 1.6} />
            )}
          </g>
        )}
        {segmentPaths}
        {mainPath}
        {loops}
        {markers}
        {partnerLayer}
        {inscriptionD &&
          (animate ? (
            <motion.path d={inscriptionD} fill={color} initial={{ opacity: 0 }} animate={{ opacity: 0.92 }} transition={{ delay: delay + 0.4, duration: 1.4 }} />
          ) : (
            <path d={inscriptionD} fill={color} opacity={0.92} />
          ))}
      </g>
    </svg>
  );
}
