import { LocateFixed, Moon } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { KAMEAS } from '../engine/magicSquare';
import { moonInfo, planetHours } from '../engine/planetHours';
import { useLocalStorage } from '../hooks/useLocalStorage';
import type { PlanetId } from '../types/sigil';

interface Loc {
  lat: number;
  lon: number;
  label: string;
}

const DEFAULT_LOC: Loc = { lat: 41.0082, lon: 28.9784, label: 'İstanbul' };

const hm = (d: Date) => d.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });

function left(ms: number): string {
  const m = Math.max(0, Math.round(ms / 60000));
  return m >= 60 ? `${Math.floor(m / 60)} sa ${m % 60} dk` : `${m} dk`;
}

function dayLabel(d: Date, now: Date): string {
  const a = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const b = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const diff = Math.round((a - b) / 86400000);
  return diff === 0 ? 'bugün' : diff === 1 ? 'yarın' : d.toLocaleDateString('tr-TR', { weekday: 'long' });
}

/** Moon disc with the lit part drawn from the phase (0 new → 0.5 full → 1 new). */
function MoonDisc({ phase, size = 34 }: { phase: number; size?: number }) {
  const r = size / 2 - 1;
  const c = size / 2;
  const waxing = phase < 0.5;
  const k = Math.cos(2 * Math.PI * phase); // 1 new · −1 full
  const rx = Math.abs(k) * r;
  const crescent = k > 0;
  const sweep = crescent ? (waxing ? 0 : 1) : waxing ? 1 : 0;
  const d = `M ${c} ${c - r} A ${r} ${r} 0 0 ${waxing ? 1 : 0} ${c} ${c + r} A ${rx} ${r} 0 0 ${sweep} ${c} ${c - r} Z`;
  return (
    <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} aria-hidden>
      <circle cx={c} cy={c} r={r} fill="#1a1712" stroke="#C6A45C" strokeOpacity={0.35} />
      {phase > 0.02 && phase < 0.98 && <path d={d} fill="#E8D7A8" />}
    </svg>
  );
}

/** Current planetary hour, moon phase, and when the chosen planet's next hour begins. */
export function PlanetHours({ planet, onPick }: { planet: PlanetId; onPick: (p: PlanetId) => void }) {
  const [loc, setLoc] = useLocalStorage<Loc>('sigil-forge:location:v1', DEFAULT_LOC);
  const [now, setNow] = useState(() => new Date());
  const [locating, setLocating] = useState(false);
  const [locError, setLocError] = useState<string | null>(null);

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(id);
  }, []);

  const minute = Math.floor(now.getTime() / 60000);
  const hours = useMemo(() => planetHours(new Date(minute * 60000), loc.lat, loc.lon), [minute, loc.lat, loc.lon]);
  const moon = useMemo(() => moonInfo(new Date(minute * 60000)), [minute]);
  const current = hours.find((h) => h.start.getTime() <= now.getTime());
  const nextOfPlanet = hours.find((h) => h.planet === planet && h.start.getTime() > now.getTime());
  const isNow = current?.planet === planet;

  const locate = () => {
    if (!navigator.geolocation) return setLocError('Tarayıcın konum vermiyor');
    setLocating(true);
    setLocError(null);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setLoc({ lat: p.coords.latitude, lon: p.coords.longitude, label: 'Konumun' });
        setLocating(false);
      },
      () => {
        setLocError('Konum alınamadı');
        setLocating(false);
      },
      { timeout: 10000, maximumAge: 3600000 },
    );
  };

  if (!current) {
    return <p className="panel mt-6 p-4 text-center font-serif text-sm italic text-mute">Bu konumda bugün güneş doğmuyor ya da batmıyor; gezegen saatleri hesaplanamıyor.</p>;
  }

  const cur = KAMEAS[current.planet];
  const sel = KAMEAS[planet];

  return (
    <section className="panel mx-auto mt-6 w-full max-w-xl p-4">
      <div className="flex items-center gap-4">
        <MoonDisc phase={moon.phase} />
        <div className="min-w-0 flex-1">
          <p className="label flex items-center gap-1.5">
            <Moon size={11} /> {moon.name} · %{Math.round(moon.fraction * 100)}
          </p>
          <p className="mt-1 font-serif text-base text-ivory/90">
            Şu an <span className="text-gold">{cur.glyph} {cur.name}</span> saati · {left(current.end.getTime() - now.getTime())} kaldı
          </p>
        </div>
        {current.planet !== planet && (
          <button className="chip shrink-0" onClick={() => onPick(current.planet)} title={`${cur.name} karesini seç`}>
            {cur.glyph} Seç
          </button>
        )}
      </div>

      <div className="mt-3 border-t border-gold/15 pt-3 font-serif text-sm text-mute">
        {isNow ? (
          <p>
            <span className="text-gold">{sel.glyph} {sel.name}</span> mührü için tam zamanı: {sel.name} saati {hm(current.end)}'e kadar sürüyor.
          </p>
        ) : nextOfPlanet ? (
          <p>
            Sıradaki <span className="text-gold">{sel.glyph} {sel.name}</span> saati: {dayLabel(nextOfPlanet.start, now)} {hm(nextOfPlanet.start)} – {hm(nextOfPlanet.end)}
            {` · ${left(nextOfPlanet.start.getTime() - now.getTime())} sonra`}
          </p>
        ) : null}
        <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs italic">
          <span>{loc.label} için hesaplandı</span>
          <button className="flex items-center gap-1 not-italic text-gold/80 hover:text-gold" onClick={locate} disabled={locating}>
            <LocateFixed size={11} /> {locating ? 'Bulunuyor…' : 'Konumumu kullan'}
          </button>
          {locError && <span className="text-[#d9907a]">{locError}</span>}
        </p>
      </div>
    </section>
  );
}
