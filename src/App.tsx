import { useMemo, useState } from 'react';
import AnalysisResult from './components/AnalysisResult';
import { parseDecklist, totalCards } from './lib/parser';
import { resolveCards } from './lib/scryfall';
import { analyzeBracket, type BracketResult } from './lib/bracket';
import type { CardInfo, ParsedDeck } from './lib/types';

const SAMPLE_DECK = `Commander
1 Ezio Auditore da Firenze

Mainboard
1 Sol Ring
1 Arcane Signet
1 Farewell
1 Crop Rotation
1 Cultivate
1 Kodama's Reach
1 Swords to Plowshares
1 Counterspell
1 Assassin's Trophy
1 Lightning Greaves
1 Swiftfoot Boots
1 Command Tower
1 Exotic Orchard
10 Forest
10 Plains
10 Island
10 Swamp
10 Mountain`;

const COLOR_HEX: Record<string, string> = {
  W: '#d8cfa3',
  U: '#3d6ea5',
  B: '#5b4a6e',
  R: '#b04a38',
  G: '#3f7a52',
};

interface Analysis {
  parsed: ParsedDeck;
  result: BracketResult;
  candidates: CardInfo[];
  notFound: string[];
}

export default function App() {
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [commanderName, setCommanderName] = useState<string | null>(null);

  const commander = useMemo(() => {
    if (!analysis) return null;
    return (
      analysis.candidates.find((c) => c.name === commanderName) ??
      analysis.candidates[0] ??
      null
    );
  }, [analysis, commanderName]);

  const background = useMemo(() => {
    const colors = (commander?.colorIdentity ?? [])
      .map((c) => COLOR_HEX[c])
      .filter(Boolean);
    if (colors.length === 0) return undefined;
    const stops = colors
      .map(
        (hex, i) =>
          `color-mix(in srgb, ${hex} 32%, #12121a) ${(i / Math.max(colors.length - 1, 1)) * 100}%`,
      )
      .join(', ');
    return `linear-gradient(165deg, ${stops}, #12121a 85%)`;
  }, [commander]);

  async function handleAnalyze() {
    setLoading(true);
    setError(null);
    try {
      const parsed = parseDecklist(text);
      const names = [
        ...parsed.commanders.map((e) => e.name),
        ...parsed.mainboard.map((e) => e.name),
      ];
      if (names.length === 0) {
        throw new Error('Pega primero una lista de cartas.');
      }
      const { found, notFound } = await resolveCards(names);
      const cards = [...new Map([...found.values()].map((c) => [c.name, c])).values()];
      const result = analyzeBracket({ cards });

      const markedNames = new Set(
        parsed.commanders.map((e) => e.name.toLowerCase()),
      );
      const marked = cards.filter((c) => markedNames.has(c.name.toLowerCase()));
      const legendaries = cards.filter((c) =>
        c.typeLine.includes('Legendary'),
      );
      const candidates = marked.length > 0 ? marked : legendaries;

      setAnalysis({ parsed, result, candidates, notFound });
      setCommanderName(candidates[0]?.name ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error inesperado.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="app" style={{ background }}>
      <main className="container">
        <header className="hero">
          <h1>Analizador de mazos Commander</h1>
          <p className="muted">
            Pega tu lista y mira su bracket mínimo compatible, Game Changers,
            turnos extra y mass land denial. Gratis, sin cuentas; el análisis
            se hace en tu dispositivo.
          </p>
        </header>

        <section className="panel input-panel">
          <label htmlFor="decklist">Lista del mazo</label>
          <textarea
            id="decklist"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={
              'Commander\n1 Ezio Auditore da Firenze\n\nMainboard\n1 Sol Ring\n1 Farewell\n…'
            }
            rows={12}
            spellCheck={false}
          />
          <div className="actions">
            <button onClick={handleAnalyze} disabled={loading}>
              {loading ? 'Analizando…' : 'Analizar mazo'}
            </button>
            <button
              className="secondary"
              onClick={() => setText(SAMPLE_DECK)}
              disabled={loading}
            >
              Cargar ejemplo
            </button>
          </div>
          <p className="muted small">
            Formatos: «1 Sol Ring», «1x Sol Ring», «1 Sol Ring (C21) 263»,
            secciones Commander/Mainboard/Sideboard y marcador *CMDR*. El
            sideboard se ignora. Si no marcas comandante, podrás elegirlo
            entre las legendarias.
          </p>
          {error && <p className="error">{error}</p>}
        </section>

        {analysis && (
          <AnalysisResult
            result={analysis.result}
            commander={commander}
            commanderCandidates={analysis.candidates}
            onSelectCommander={setCommanderName}
            totalCards={totalCards(analysis.parsed)}
            notFound={analysis.notFound}
            ignoredCount={analysis.parsed.ignoredCount}
            unparsedLines={analysis.parsed.unparsedLines}
          />
        )}

        <footer className="muted small">
          Datos e imágenes de{' '}
          <a href="https://scryfall.com" target="_blank" rel="noreferrer">
            Scryfall
          </a>
          . Contenido de fan no oficial, no aprobado ni respaldado por Wizards
          of the Coast.
        </footer>
      </main>
    </div>
  );
}
