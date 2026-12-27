import { useEffect, useMemo, useRef, useState } from 'react';
import AnalysisResult from './components/AnalysisResult';
import ManaPips from './components/ManaPips';
import { parseDecklist, totalCards } from './lib/parser';
import { resolveCards } from './lib/scryfall';
import { analyzeBracket, type BracketResult } from './lib/bracket';
import { fetchCombos, type CombosResult } from './lib/combos';
import { analyzeArchetypes, type DeckCard } from './lib/archetype';
import { analyzeWinPlan } from './lib/winplan';
import {
  deckToText,
  importDeckById,
  importDeckFromUrl,
} from './lib/importers';
import { fetchArchidektProfile, type ProfileDeck } from './lib/profile';
import {
  deleteFromLibrary,
  loadLibrary,
  saveToLibrary,
  type LibraryEntry,
  type LibrarySource,
} from './lib/library';
import {
  buildShareUrl,
  decodeSharePayload,
  encodeSharePayload,
  type SharePayload,
} from './lib/share';
import {
  clampPage,
  pageSlice,
  pageWindow,
  totalPages,
} from './lib/pagination';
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

const PLATE_HEX: Record<string, [string, string]> = {
  W: ['#f3ead2', '#d9c99a'],
  U: ['#bcd6ee', '#84a9cf'],
  B: ['#cfc4d6', '#9a8aa8'],
  R: ['#f2c4ae', '#d68f6f'],
  G: ['#c2dfba', '#8fbf7f'],
};
/** Degradado de placa de marco según identidad: un color tiñe la
 *  placa; varios o ninguno, pergamino dorado neutro. */
function plateBackground(colors: string[]): string {
  const present = ['W', 'U', 'B', 'R', 'G'].filter((c) => colors.includes(c));
  const [from, to] =
    present.length === 1 ? PLATE_HEX[present[0]] : ['#e8dcc0', '#c9b384'];
  return `linear-gradient(90deg, ${from}, ${to})`;
}

interface DeckOrigin {
  source: LibrarySource;
  sourceId?: string;
  sourceUrl?: string;
}

interface Analysis {
  parsed: ParsedDeck;
  result: BracketResult;
  candidates: CardInfo[];
  notFound: string[];
  combos: CombosResult;
  deckName?: string;
  deckCards: DeckCard[];
  markedCommanders: CardInfo[];
}

export default function App() {
  const [text, setText] = useState('');
  const [link, setLink] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [commanderName, setCommanderName] = useState<string | null>(null);
  const [origin, setOrigin] = useState<DeckOrigin>({ source: 'pegado' });
  const [username, setUsername] = useState(
    () => localStorage.getItem('mtg-analyzer-archidekt-username') ?? '',
  );
  const [profileDecks, setProfileDecks] = useState<ProfileDeck[] | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileFilter, setProfileFilter] = useState('');
  const [profilePage, setProfilePage] = useState(1);
  const [library, setLibrary] = useState<LibraryEntry[]>([]);
  const [libraryMsg, setLibraryMsg] = useState<string | null>(null);
  const [shareMsg, setShareMsg] = useState<string | null>(null);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const sharedLoadedRef = useRef(false);

  useEffect(() => {
    loadLibrary().then(setLibrary).catch(() => setLibrary([]));
  }, []);

  const commander = useMemo(() => {
    if (!analysis) return null;
    return (
      analysis.candidates.find((c) => c.name === commanderName) ??
      analysis.candidates[0] ??
      null
    );
  }, [analysis, commanderName]);

  const background = useMemo(() => {
    const vignette =
      'radial-gradient(120% 55% at 50% 0%, rgba(255, 190, 90, 0.14), transparent 60%)';
    const colors = (commander?.colorIdentity ?? [])
      .map((c) => COLOR_HEX[c])
      .filter(Boolean);
    if (colors.length === 0) {
      return `${vignette}, linear-gradient(170deg, #2a1e12, #17100a 55%, #100b07)`;
    }
    const stops = colors
      .map(
        (hex, i) =>
          `color-mix(in srgb, ${hex} 30%, #17100a) ${(i / Math.max(colors.length - 1, 1)) * 100}%`,
      )
      .join(', ');
    return `${vignette}, linear-gradient(165deg, ${stops}, #100b07 88%)`;
  }, [commander]);

  const profile = useMemo(() => {
    if (!analysis) return null;
    const commanders =
      analysis.markedCommanders.length > 0
        ? analysis.markedCommanders
        : commander
          ? [commander]
          : [];
    const input = {
      cards: analysis.deckCards,
      commanders,
      combos: analysis.combos.ok
        ? {
            twoCard: analysis.combos.combos.twoCard.length,
            threePlus: analysis.combos.combos.threePlus.length,
            total: analysis.combos.combos.total,
          }
        : null,
    };
    const archetypes = analyzeArchetypes(input);
    return { archetypes, winPlan: analyzeWinPlan(input, archetypes.archetypes) };
  }, [analysis, commander]);

  async function analyzeDeck(parsed: ParsedDeck, deckName?: string) {
    const names = [
      ...parsed.commanders.map((e) => e.name),
      ...parsed.mainboard.map((e) => e.name),
    ];
    if (names.length === 0) {
      throw new Error('Pega primero una lista de cartas o importa un enlace.');
    }
    // Scryfall y Commander Spellbook en paralelo; si los combos fallan,
    // el análisis sigue y la UI avisa de la limitación.
    const [{ found, notFound }, combos] = await Promise.all([
      resolveCards(names),
      fetchCombos(parsed),
    ]);
    const cards = [...new Map([...found.values()].map((c) => [c.name, c])).values()];
    const result = analyzeBracket({
      cards,
      twoCardCombos: combos.ok ? combos.combos.twoCard.length : undefined,
    });

    const markedNames = new Set(
      parsed.commanders.map((e) => e.name.toLowerCase()),
    );
    const marked = cards.filter((c) => markedNames.has(c.name.toLowerCase()));
    const legendaries = cards.filter((c) =>
      c.typeLine.includes('Legendary'),
    );
    const candidates = marked.length > 0 ? marked : legendaries;

    const quantityByName = new Map<string, number>();
    for (const entry of [...parsed.commanders, ...parsed.mainboard]) {
      const key = entry.name.toLowerCase();
      quantityByName.set(key, (quantityByName.get(key) ?? 0) + entry.quantity);
    }
    const deckCards: DeckCard[] = cards.map((c) => ({
      ...c,
      quantity:
        quantityByName.get(c.name.toLowerCase()) ??
        quantityByName.get(c.name.split(' // ')[0].toLowerCase()) ??
        1,
    }));

    setAnalysis({
      parsed,
      result,
      candidates,
      notFound,
      combos,
      deckName,
      deckCards,
      markedCommanders: marked,
    });
    setCommanderName(candidates[0]?.name ?? null);
  }

  async function handleAnalyze() {
    setLoading(true);
    setError(null);
    setLibraryMsg(null);
    setShareMsg(null);
    setShareUrl(null);
    try {
      setOrigin({ source: 'pegado' });
      await analyzeDeck(parseDecklist(text));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error inesperado.');
    } finally {
      setLoading(false);
    }
  }

  async function handleImport() {
    setLoading(true);
    setError(null);
    setLibraryMsg(null);
    setShareMsg(null);
    setShareUrl(null);
    try {
      const imported = await importDeckFromUrl(link);
      setText(deckToText(imported.deck));
      setOrigin({
        source: imported.source,
        sourceId: imported.id,
        sourceUrl: link.trim(),
      });
      await analyzeDeck(imported.deck, imported.name);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error inesperado.');
    } finally {
      setLoading(false);
    }
  }

  async function handleProfile() {
    setProfileLoading(true);
    setProfileError(null);
    try {
      const decks = await fetchArchidektProfile(username);
      localStorage.setItem('mtg-analyzer-archidekt-username', username.trim());
      setProfileDecks(decks);
      setProfileFilter('');
      setProfilePage(1);
    } catch (err) {
      setProfileDecks(null);
      setProfileError(err instanceof Error ? err.message : 'Error inesperado.');
    } finally {
      setProfileLoading(false);
    }
  }

  async function handleProfileDeck(deck: ProfileDeck) {
    setLoading(true);
    setError(null);
    setLibraryMsg(null);
    setShareMsg(null);
    setShareUrl(null);
    try {
      const imported = await importDeckById({
        source: 'archidekt',
        id: String(deck.id),
      });
      setText(deckToText(imported.deck));
      setLink(`https://archidekt.com/decks/${deck.id}`);
      setOrigin({
        source: 'archidekt',
        sourceId: String(deck.id),
        sourceUrl: `https://archidekt.com/decks/${deck.id}`,
      });
      await analyzeDeck(imported.deck, imported.name);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error inesperado.');
    } finally {
      setLoading(false);
    }
  }

  async function handleSaveToLibrary() {
    if (!analysis) return;
    const { entries, created } = await saveToLibrary({
      name: analysis.deckName ?? commander?.name ?? 'Mazo sin nombre',
      source: origin.source,
      sourceId: origin.sourceId,
      sourceUrl: origin.sourceUrl,
      text: deckToText(analysis.parsed),
      commander: commander?.name,
    });
    setLibrary(entries);
    setLibraryMsg(
      created
        ? 'Guardado en tu biblioteca (solo en este dispositivo).'
        : 'Ya estaba en tu biblioteca: actualizado con la lista actual.',
    );
  }

  async function handleOpenLibrary(entry: LibraryEntry) {
    setLoading(true);
    setError(null);
    setLibraryMsg(null);
    setShareMsg(null);
    setShareUrl(null);
    try {
      setText(entry.text);
      setOrigin({
        source: entry.source,
        sourceId: entry.sourceId,
        sourceUrl: entry.sourceUrl,
      });
      await analyzeDeck(parseDecklist(entry.text), entry.name);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error inesperado.');
    } finally {
      setLoading(false);
    }
  }

  async function handleShare() {
    if (!analysis) return;
    const payload = encodeSharePayload({
      source: origin.source,
      sourceId: origin.sourceId,
      text: deckToText(analysis.parsed),
    });
    const url = buildShareUrl(
      `${window.location.origin}${window.location.pathname}`,
      payload,
    );
    setShareMsg(null);
    setShareUrl(null);
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Análisis de mazo Commander',
          text: analysis.deckName ?? commander?.name ?? 'Mazo Commander',
          url,
        });
        return;
      } catch (err) {
        // Cancelar el diálogo de compartir no es un error que mostrar.
        if (err instanceof DOMException && err.name === 'AbortError') return;
        // Otro fallo: se intenta copiar al portapapeles.
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setShareMsg('Enlace copiado.');
    } catch {
      setShareUrl(url);
      setShareMsg('No se pudo copiar automáticamente; copia el enlace:');
    }
  }

  async function loadSharedDeck(payload: SharePayload) {
    setLoading(true);
    setError(null);
    try {
      if (payload.kind === 'list') {
        setText(payload.text);
        setLink('');
        setOrigin({ source: 'pegado' });
        await analyzeDeck(parseDecklist(payload.text));
      } else {
        const imported = await importDeckById({
          source: payload.kind,
          id: payload.id,
        });
        const sourceUrl =
          payload.kind === 'archidekt'
            ? `https://archidekt.com/decks/${payload.id}`
            : `https://moxfield.com/decks/${payload.id}`;
        setText(deckToText(imported.deck));
        setLink(sourceUrl);
        setOrigin({
          source: payload.kind,
          sourceId: payload.id,
          sourceUrl,
        });
        await analyzeDeck(imported.deck, imported.name);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error inesperado.');
    } finally {
      setLoading(false);
    }
  }

  // Enlace compartido (#d=...): se importa y analiza una sola vez al
  // cargar (la ref evita el doble efecto de StrictMode) y el hash se
  // limpia de la barra de direcciones para que recargar no reanalice.
  useEffect(() => {
    if (sharedLoadedRef.current) return;
    sharedLoadedRef.current = true;
    const payload = decodeSharePayload(window.location.hash);
    if (!payload) return;
    window.history.replaceState(
      null,
      '',
      `${window.location.pathname}${window.location.search}`,
    );
    void loadSharedDeck(payload);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleDeleteLibrary(entry: LibraryEntry) {
    if (!window.confirm(`¿Borrar «${entry.name}» de tu biblioteca?`)) return;
    setLibrary(await deleteFromLibrary(entry.id));
    setLibraryMsg(`«${entry.name}» borrado de tu biblioteca.`);
  }

  const filteredProfileDecks = (profileDecks ?? []).filter((deck) =>
    deck.name.toLowerCase().includes(profileFilter.trim().toLowerCase()),
  );
  const profilePages = totalPages(filteredProfileDecks.length);
  const currentProfilePage = clampPage(profilePage, profilePages);
  const visibleProfileDecks = pageSlice(
    filteredProfileDecks,
    currentProfilePage,
  );

  return (
    <div className="app" style={{ background }}>
      <main className="container">
        <header className="hero">
          <h1>Analizador de mazos</h1>
          <div className="hero-rule" aria-hidden="true">
            <span>◆</span> COMMANDER <span>◆</span>
          </div>
          <p className="muted">
            Pega tu lista o importa un enlace de Archidekt/Moxfield y mira su
            bracket mínimo compatible, Game Changers, combos, arquetipo
            probable y cómo busca ganar. Gratis y sin cuentas.
          </p>
        </header>

        <section className="panel input-panel">
          <label htmlFor="decklink">Enlace de Archidekt o Moxfield (mazo público)</label>
          <div className="link-row">
            <input
              id="decklink"
              type="url"
              value={link}
              onChange={(e) => setLink(e.target.value)}
              placeholder="https://archidekt.com/decks/… o https://moxfield.com/decks/…"
              spellCheck={false}
            />
            <button onClick={handleImport} disabled={loading || !link.trim()}>
              {loading ? 'Importando…' : 'Importar y analizar'}
            </button>
          </div>
          <label htmlFor="decklist">…o pega la lista del mazo</label>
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

        <section className="panel input-panel">
          <label htmlFor="archidekt-user">Tus mazos de Archidekt (perfil público)</label>
          <div className="link-row">
            <input
              id="archidekt-user"
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Tu usuario de Archidekt, p. ej. Doxyer"
              spellCheck={false}
              autoComplete="username"
            />
            <button
              onClick={handleProfile}
              disabled={profileLoading || !username.trim()}
            >
              {profileLoading ? 'Buscando…' : 'Ver mis mazos'}
            </button>
          </div>
          <p className="muted small">
            Solo mazos públicos de Archidekt; un toque importa y analiza. El
            usuario se recuerda en este dispositivo. Moxfield y ManaBox no
            tienen perfil consultable por ahora: usa su enlace o pega la lista.
          </p>
          {profileError && <p className="error">{profileError}</p>}
          {profileDecks && (
            <>
              <p className="muted small">
                {profileDecks.length}{' '}
                {profileDecks.length === 1 ? 'mazo' : 'mazos'} en el perfil.
                {profileDecks.length >= 240 &&
                  ' Se muestran como máximo los 240 primeros; si el perfil tiene más, busca el mazo por su enlace.'}
              </p>
              {profileDecks.length > 10 && (
                <input
                  className="filter-input"
                  type="search"
                  value={profileFilter}
                  onChange={(e) => {
                    setProfileFilter(e.target.value);
                    setProfilePage(1);
                  }}
                  placeholder="Filtrar mazos por nombre…"
                  aria-label="Filtrar mazos del perfil por nombre"
                />
              )}
              <ul className="deck-list">
                {visibleProfileDecks.map((deck) => (
                  <li key={deck.id}>
                    <button
                      className="deck-item"
                      style={{ background: plateBackground(deck.colors) }}
                      onClick={() => handleProfileDeck(deck)}
                      disabled={loading}
                    >
                      <span className="deck-item-name">
                        {deck.name}
                        <ManaPips colors={deck.colors} />
                      </span>
                      <span className="deck-item-meta">
                        {deck.size} cartas
                        {deck.isPrivate && ' · privado'}
                        {deck.unlisted && ' · no listado'}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
              {profileFilter.trim() && filteredProfileDecks.length === 0 && (
                <p className="muted small">
                  Ningún mazo coincide con «{profileFilter.trim()}».
                </p>
              )}
              {profilePages > 1 && (
                <nav className="pagination" aria-label="Páginas de mazos del perfil">
                  <button
                    className="page-arrow"
                    onClick={() => setProfilePage(currentProfilePage - 1)}
                    disabled={currentProfilePage <= 1}
                    aria-label="Página anterior"
                  >
                    ‹
                  </button>
                  {pageWindow(currentProfilePage, profilePages).map((page) => (
                    <button
                      key={page}
                      className={
                        page === currentProfilePage ? 'page-num on' : 'page-num'
                      }
                      onClick={() => setProfilePage(page)}
                      aria-label={`Página ${page}`}
                      aria-current={page === currentProfilePage ? 'page' : undefined}
                    >
                      {page}
                    </button>
                  ))}
                  <button
                    className="page-arrow"
                    onClick={() => setProfilePage(currentProfilePage + 1)}
                    disabled={currentProfilePage >= profilePages}
                    aria-label="Página siguiente"
                  >
                    ›
                  </button>
                </nav>
              )}
              {profilePages > 1 && (
                <p className="muted small pagination-note">
                  Página {currentProfilePage} de {profilePages} · 20 mazos por
                  página
                </p>
              )}
            </>
          )}
        </section>

        <section className="panel">
          <h3>Mi biblioteca</h3>
          <p className="muted small">
            Sin login: tus mazos guardados viven solo en este
            dispositivo/navegador. Si borras los datos del navegador, se
            pierden; no se sincronizan con otros dispositivos.
          </p>
          {libraryMsg && <p className="small">{libraryMsg}</p>}
          {library.length === 0 ? (
            <p className="muted">
              Aún no has guardado ningún mazo. Analiza uno y pulsa «Guardar en
              mi biblioteca».
            </p>
          ) : (
            <ul className="deck-list">
              {library.map((entry) => (
                <li key={entry.id} className="library-item">
                  <button
                    className="deck-item"
                    onClick={() => handleOpenLibrary(entry)}
                    disabled={loading}
                  >
                    <span className="deck-item-name">{entry.name}</span>
                    <span className="deck-item-meta">
                      {entry.commander ? `${entry.commander} · ` : ''}
                      {entry.source === 'pegado'
                        ? 'lista pegada'
                        : entry.source === 'archidekt'
                          ? 'Archidekt'
                          : 'Moxfield'}
                      {' · '}
                      {new Date(entry.updatedAt).toLocaleDateString('es-ES')}
                    </span>
                  </button>
                  <button
                    className="secondary"
                    onClick={() => handleDeleteLibrary(entry)}
                    disabled={loading}
                  >
                    Borrar
                  </button>
                </li>
              ))}
            </ul>
          )}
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
            combos={analysis.combos}
            deckName={analysis.deckName}
            archetypes={profile?.archetypes ?? null}
            winPlan={profile?.winPlan ?? null}
          />
        )}

        {analysis && (
          <section className="share-panel">
            <div className="actions">
              <button onClick={handleShare} disabled={loading}>
                Compartir análisis
              </button>
              <button className="secondary" onClick={handleSaveToLibrary} disabled={loading}>
                Guardar en mi biblioteca
              </button>
            </div>
            <p className="muted small">
              El enlace lleva el mazo en la propia URL, sin cuentas ni
              servidor: si viene de Archidekt/Moxfield comparte su id
              (enlace corto, mostrará la versión actual en origen) y si
              es lista pegada incrusta la lista completa (enlace más
              largo, pero autónomo).
            </p>
            {shareMsg && <p className="small">{shareMsg}</p>}
            {shareUrl && (
              <input
                className="share-url-input"
                type="text"
                readOnly
                value={shareUrl}
                onFocus={(e) => e.target.select()}
                aria-label="Enlace para compartir el análisis"
              />
            )}
          </section>
        )}


        <footer className="muted small">
          Combos de Commander Spellbook. Datos e imágenes de{' '}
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
