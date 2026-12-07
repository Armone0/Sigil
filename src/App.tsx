import { AnimatePresence, motion } from 'framer-motion';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Atmosphere } from './components/Atmosphere';
import { GenerationAnimation } from './components/GenerationAnimation';
import { Navbar } from './components/Navbar';
import { SaveModal, type SaveMeta } from './components/SaveModal';
import { Toast } from './components/Toast';
import { DEFAULT_STYLE } from './engine/ornaments';
import { defaultSettings, generateSigil } from './engine/sigilGenerator';
import { reviveEntry, useGrimoire } from './hooks/useGrimoire';
import { useHashRoute, type Route } from './hooks/useHashRoute';
import { useLocalStorage } from './hooks/useLocalStorage';
import { useFonts } from './hooks/useFonts';
import { Script } from './pages/Script';
import { Letter } from './pages/Letter';
import { ForgeHub, WriteHub } from './pages/Hubs';
import { Collection } from './pages/Collection';
import { Construction } from './pages/Construction';
import { Editor } from './pages/Editor';
import { Generator } from './pages/Generator';
import { Home } from './pages/Home';
import { Results } from './pages/Results';
import type { GrimoireEntry, PlanetId, Session, SigilResult, SigilSettings, SigilStyle } from './types/sigil';

const SESSION_KEY = 'sigil-forge:session:v1';

function reviveSession(raw: unknown): Session | null {
  const e = reviveEntry(raw);
  if (!e) return null;
  const r = raw as { entryId?: unknown };
  return { name: e.name, settings: e.settings, style: e.style, entryId: typeof r.entryId === 'string' ? r.entryId : null };
}

export default function App() {
  const { route, navigate } = useHashRoute();
  const grimoire = useGrimoire();
  const fonts = useFonts();
  const [session, setSession] = useLocalStorage<Session | null>(SESSION_KEY, null, reviveSession);
  const [pending, setPending] = useState<SigilResult | null>(null);
  const [saveOpen, setSaveOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const completing = useRef(false);

  const result = useMemo(() => (session ? generateSigil(session.name, session.settings) : null), [session]);
  const style = session?.style ?? DEFAULT_STYLE;
  const entry = session?.entryId ? (grimoire.entries.find((e) => e.id === session.entryId) ?? null) : null;

  const notify = useCallback((msg: string) => setToast(msg), []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  // ── Forge flow ────────────────────────────────────────────
  const forge = (name: string, settings: SigilSettings) => {
    const next: Session = { name: name.trim(), settings, style: session?.style ?? DEFAULT_STYLE, entryId: null };
    const r = generateSigil(next.name, settings);
    if (!r) return notify('Bu isim okunamıyor');
    setSession(next);
    completing.current = false;
    setPending(r);
  };

  const finishGeneration = useCallback(() => {
    if (completing.current) return;
    completing.current = true;
    setPending(null);
    navigate('seal');
  }, [navigate]);

  const patchSession = useCallback(
    (settings: SigilSettings, nextStyle: SigilStyle) => setSession((s) => (s ? { ...s, settings, style: nextStyle } : s)),
    [setSession],
  );

  const regenerate = () => {
    if (!session) return;
    const variant = session.settings.variant + 1;
    patchSession({ ...session.settings, variant }, style);
    notify(session.settings.lineStyle === 'straight' ? `Varyant ${variant} · hafif kıvrımlar` : `Varyant ${variant}`);
  };

  const switchPlanet = (p: PlanetId) => {
    if (!session) return;
    patchSession({ ...defaultSettings(p), method: session.settings.method, lineStyle: session.settings.lineStyle }, style);
  };

  // ── Exports ───────────────────────────────────────────────
  const exportPng = async (r: SigilResult | null, s: SigilStyle) => {
    if (!r) return;
    try {
      const { downloadPng } = await import('./engine/svgExporter');
      await downloadPng(r, s, fonts);
      notify('PNG indirildi · 2048 px');
    } catch {
      notify('PNG oluşturulamadı — SVG dene');
    }
  };
  const exportWallpaper = async (r: SigilResult | null, s: SigilStyle, paper: 'leather' | 'parchment') => {
    if (!r) return;
    try {
      const { downloadWallpaperPng } = await import('./engine/svgExporter');
      await downloadWallpaperPng(r, s, paper, fonts);
      notify('Duvar kâğıdı indirildi · 1170 × 2532');
    } catch {
      notify('Duvar kâğıdı oluşturulamadı');
    }
  };
  const exportSvg = async (r: SigilResult | null, s: SigilStyle) => {
    if (!r) return;
    const { downloadSvg } = await import('./engine/svgExporter');
    downloadSvg(r, s, fonts);
    notify('SVG indirildi');
  };
  const exportGrimoire = async () => {
    const { downloadJson } = await import('./engine/download');
    downloadJson({ app: 'sigil-forge', version: 1, exportedAt: new Date().toISOString(), entries: grimoire.entries }, 'sigil-forge-grimoire.json');
    notify('Grimoire dışa aktarıldı');
  };

  // ── Grimoire ──────────────────────────────────────────────
  const saveNew = (meta: SaveMeta) => {
    if (!session || !result) return;
    const e = grimoire.add({
      ...meta,
      name: session.name,
      favorite: false,
      settings: session.settings,
      style: session.style,
      sequence: result.sequence,
    });
    setSession({ ...session, entryId: e.id });
    setSaveOpen(false);
    notify("Grimoire'a kaydedildi");
  };

  const updateEntry = () => {
    if (!session || !result || !entry) return;
    grimoire.update(entry.id, { settings: session.settings, style: session.style, sequence: result.sequence });
    setSaveOpen(false);
    notify(`“${entry.title}” güncellendi`);
  };

  const loadEntry = (e: GrimoireEntry, to: Route) => {
    setSession({ name: e.name, settings: e.settings, style: e.style, entryId: e.id });
    navigate(to);
  };

  /** Pair / birth seals hand their sigil to the editor as the current session. */
  const openInEditor = (name: string, settings: SigilSettings, nextStyle: SigilStyle) => {
    if (!generateSigil(name, settings)) return notify('Bu isim okunamıyor');
    setSession({ name: name.trim(), settings, style: nextStyle, entryId: null });
    navigate('editor');
  };

  /** Seal → sticker maker, prefilled with this seal. */
  const makeSticker = (r: SigilResult) => {
    const key = 'sigil-forge:sticker:v1';
    let prev: Record<string, unknown> = {};
    try {
      prev = JSON.parse(localStorage.getItem(key) ?? '{}') as Record<string, unknown>;
    } catch {
      /* ignore */
    }
    try {
      localStorage.setItem(key, JSON.stringify({ ...prev, kind: 'seal', name: r.originalName, planet: r.settings.planet }));
    } catch {
      /* ignore */
    }
    window.location.hash = '#script?tab=sticker';
    window.scrollTo({ top: 0 });
  };

  const needsSeal = route === 'seal' || route === 'construction' || route === 'editor';

  return (
    <div className="relative min-h-screen overflow-x-clip">
      <Atmosphere />
      <Navbar route={route} navigate={navigate} grimoireCount={grimoire.entries.length} />

      <AnimatePresence mode="wait">
        <motion.main
          className="pb-20 sm:pb-0"
          key={route}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        >
          {route === 'home' && <Home onStart={() => navigate('forge')} onGrimoire={() => navigate('grimoire')} />}
          {route === 'forge' && (
            <ForgeHub
              single={<Generator initialName={session?.name ?? ''} initialSettings={session?.settings ?? null} onForge={forge} />}
              notify={notify}
              onOpen={openInEditor}
              lastName={result ? session?.name ?? null : null}
              onShowLast={() => navigate('seal')}
              onEditLast={() => navigate('editor')}
            />
          )}
          {needsSeal && !result && (
            <div className="mx-auto flex max-w-md flex-col items-center px-6 pt-24 text-center">
              <p className="font-serif text-xl italic text-mute">Henüz bir mühür oluşturulmadı.</p>
              <button className="btn btn-primary mt-6" onClick={() => navigate('forge')}>
                Mührünü oluştur
              </button>
            </div>
          )}
          {route === 'seal' && result && (
            <Results
              result={result}
              style={style}
              onRegenerate={regenerate}
              onSwitchPlanet={switchPlanet}
              onSave={() => setSaveOpen(true)}
              onConstruction={() => navigate('construction')}
              onEditor={() => navigate('editor')}
              onPng={() => exportPng(result, style)}
              onSvg={() => void exportSvg(result, style)}
              onWallpaper={(paper) => exportWallpaper(result, style, paper)}
              onSticker={() => makeSticker(result)}
            />
          )}
          {route === 'construction' && result && <Construction result={result} style={style} onBack={() => navigate('seal')} />}
          {route === 'editor' && result && (
            <Editor
              key={session?.entryId ?? session?.name}
              result={result}
              style={style}
              entryTitle={entry?.title ?? null}
              onApply={patchSession}
              onSave={() => setSaveOpen(true)}
              onPng={() => exportPng(result, style)}
              onSvg={() => void exportSvg(result, style)}
              onConstruction={() => navigate('construction')}
            />
          )}
          {route === 'letter' && <Letter notify={notify} />}
          {route === 'script' && (
            <WriteHub
              notify={notify}
              workshop={
            <Script
              notify={notify}
              hasSeal={!!result}
              onInscribe={(text, fontKey) => {
                if (!session) return;
                patchSession(session.settings, {
                  ...style,
                  inscription: { ...DEFAULT_STYLE.inscription, ...style.inscription, text, fontKey, placement: style.inscription?.placement === 'none' ? 'outer' : (style.inscription?.placement ?? 'outer') },
                });
                navigate('editor');
                notify('Yazıt mühre eklendi');
              }}
            />
              }
            />
          )}
          {route === 'grimoire' && (
            <Collection
              entries={grimoire.entries}
              onUpdate={(id, patch) => {
                grimoire.update(id, patch);
                if (patch.title || patch.description !== undefined) notify('Sayfa güncellendi');
              }}
              onDelete={(id) => {
                grimoire.remove(id);
                if (session?.entryId === id) setSession({ ...session, entryId: null });
              }}
              onOpen={(e) => loadEntry(e, 'seal')}
              onEdit={(e) => loadEntry(e, 'editor')}
              onPng={(e) => exportPng(generateSigil(e.name, e.settings), e.style)}
              onSvg={(e) => void exportSvg(generateSigil(e.name, e.settings), e.style)}
              onExport={() => void exportGrimoire()}
              onImport={grimoire.importMany}
              onForge={() => navigate('forge')}
              notify={notify}
            />
          )}
        </motion.main>
      </AnimatePresence>

      <AnimatePresence>{pending && <GenerationAnimation key="gen" result={pending} style={style} onComplete={finishGeneration} />}</AnimatePresence>

      {result && (
        <SaveModal
          open={saveOpen}
          onClose={() => setSaveOpen(false)}
          defaultTitle={`${result.originalName} Mührü`}
          existingTitle={entry?.title ?? null}
          onSaveNew={saveNew}
          onUpdate={entry ? updateEntry : undefined}
        />
      )}
      <Toast message={toast} />
    </div>
  );
}
