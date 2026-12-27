import { proxyUrl } from './proxy';
import type { DeckEntry, ParsedDeck } from './types';

/**
 * Importación por enlace de Archidekt y Moxfield (solo mazos públicos,
 * vía proxy gratuito: ninguno de los dos permite CORS desde nuestro
 * dominio). Si el mazo es privado o no existe, el error sugiere pegar
 * la lista, que sigue siendo la vía principal.
 *
 * Archidekt: GET {proxy}/archidekt/{id numérico}
 *   { name, cards: [{ quantity, categories: [...],
 *                     card: { oracleCard: { name } } }] }
 *   La categoría "Commander" marca el comandante (verificado 2026-12-27).
 *
 * Moxfield: GET {proxy}/moxfield/{publicId} — endpoint no oficial
 *   (api2.moxfield.com/v3/decks/all/{id}), best effort:
 *   { name, boards: { mainboard: { cards: { id: { quantity,
 *     card: { name } } } }, commanders: { cards: {...} } } }
 *   El mapeo es defensivo ante variantes de esa estructura.
 */

export type DeckSource = 'archidekt' | 'moxfield';

export interface DeckLink {
  source: DeckSource;
  id: string;
}

export interface ImportedDeck {
  name: string;
  source: DeckSource;
  /** ID en el origen (Archidekt numérico como texto, Moxfield publicId). */
  id?: string;
  deck: ParsedDeck;
}

export function parseDeckUrl(input: string): DeckLink | null {
  const text = input.trim();
  if (!text) return null;
  const withScheme = /^https?:\/\//i.test(text) ? text : `https://${text}`;
  let url: URL;
  try {
    url = new URL(withScheme);
  } catch {
    return null;
  }
  const host = url.hostname.replace(/^www\./, '').toLowerCase();
  if (host === 'archidekt.com') {
    const match = url.pathname.match(/^\/decks\/(\d+)(?:\/|$)/);
    return match ? { source: 'archidekt', id: match[1] } : null;
  }
  if (host === 'moxfield.com') {
    const match = url.pathname.match(/^\/decks\/([A-Za-z0-9_-]+)(?:\/|$)/);
    return match ? { source: 'moxfield', id: match[1] } : null;
  }
  return null;
}

function aggregate(entries: DeckEntry[]): DeckEntry[] {
  const byName = new Map<string, DeckEntry>();
  for (const entry of entries) {
    const key = entry.name.toLowerCase();
    const existing = byName.get(key);
    if (existing) existing.quantity += entry.quantity;
    else byName.set(key, { ...entry });
  }
  return [...byName.values()];
}

interface ArchidektCard {
  quantity?: number;
  categories?: string[] | null;
  card?: {
    oracleCard?: { name?: string };
    name?: string;
    displayName?: string | null;
  };
}

export function mapArchidektDeck(data: unknown): ImportedDeck {
  const root = data as { name?: string; cards?: ArchidektCard[] };
  if (!root || !Array.isArray(root.cards)) {
    throw new Error('La respuesta de Archidekt no tiene el formato esperado.');
  }
  const commanders: DeckEntry[] = [];
  const mainboard: DeckEntry[] = [];
  let ignoredCount = 0;
  for (const item of root.cards) {
    const name =
      item.card?.oracleCard?.name ?? item.card?.displayName ?? item.card?.name;
    const quantity = item.quantity ?? 1;
    if (!name) continue;
    const categories = (item.categories ?? []).map((c) => c.toLowerCase());
    if (categories.includes('commander')) {
      commanders.push({ quantity, name, isCommander: true });
    } else if (
      categories.includes('sideboard') ||
      categories.includes('maybeboard')
    ) {
      ignoredCount += quantity;
    } else {
      mainboard.push({ quantity, name, isCommander: false });
    }
  }
  return {
    name: root.name?.trim() || 'Mazo de Archidekt',
    source: 'archidekt',
    deck: {
      commanders: aggregate(commanders),
      mainboard: aggregate(mainboard),
      ignoredCount,
      unparsedLines: [],
    },
  };
}

interface MoxfieldEntry {
  quantity?: number;
  card?: { name?: string };
}

function moxfieldBoardEntries(board: unknown): MoxfieldEntry[] {
  const cards = (board as { cards?: unknown })?.cards ?? board;
  if (Array.isArray(cards)) return cards as MoxfieldEntry[];
  if (cards && typeof cards === 'object') {
    return Object.values(cards as Record<string, MoxfieldEntry>);
  }
  return [];
}

export function mapMoxfieldDeck(data: unknown): ImportedDeck {
  const root = data as {
    name?: string;
    boards?: Record<string, unknown>;
    mainboard?: unknown;
    commanders?: unknown;
  };
  const boards = root?.boards;
  if (!root || (!boards && !root.mainboard)) {
    throw new Error('La respuesta de Moxfield no tiene el formato esperado.');
  }
  const toEntries = (board: unknown, isCommander: boolean): DeckEntry[] =>
    moxfieldBoardEntries(board)
      .filter((e) => e.card?.name)
      .map((e) => ({
        quantity: e.quantity ?? 1,
        name: e.card!.name!,
        isCommander,
      }));
  const commanders = toEntries(boards?.commanders ?? root.commanders, true);
  const mainboard = toEntries(boards?.mainboard ?? root.mainboard, false);
  const ignoredCount = [
    ...toEntries(boards?.sideboard, false),
    ...toEntries(boards?.maybeboard, false),
  ].reduce((acc, e) => acc + e.quantity, 0);
  if (mainboard.length === 0 && commanders.length === 0) {
    throw new Error('La respuesta de Moxfield no contiene cartas.');
  }
  return {
    name: root.name?.trim() || 'Mazo de Moxfield',
    source: 'moxfield',
    deck: {
      commanders: aggregate(commanders),
      mainboard: aggregate(mainboard),
      ignoredCount,
      unparsedLines: [],
    },
  };
}

const TIMEOUT_MS = 20000;

export async function importDeckFromUrl(input: string): Promise<ImportedDeck> {
  const link = parseDeckUrl(input);
  if (!link) {
    throw new Error(
      'Enlace no reconocido. Pega un enlace de archidekt.com/decks/… o moxfield.com/decks/…, o pega la lista de cartas directamente.',
    );
  }
  return importDeckById(link);
}

/** Importa un mazo público por su ID (p. ej. desde el perfil de Archidekt). */
export async function importDeckById(link: DeckLink): Promise<ImportedDeck> {
  const label = link.source === 'archidekt' ? 'Archidekt' : 'Moxfield';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  let response: Response;
  try {
    response = await fetch(proxyUrl(`${link.source}/${link.id}`), {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
  } catch {
    throw new Error(
      `No se pudo contactar con ${label} a través del proxy. Pega la lista de cartas directamente.`,
    );
  } finally {
    clearTimeout(timer);
  }
  if (response.status === 404 || response.status === 403) {
    throw new Error(
      `Mazo no encontrado en ${label} o no es público. Hazlo público o pega la lista de cartas directamente.`,
    );
  }
  if (!response.ok) {
    throw new Error(
      `${label} respondió ${response.status}. Inténtalo de nuevo o pega la lista de cartas.`,
    );
  }
  const data: unknown = await response.json();
  const imported =
    link.source === 'archidekt' ? mapArchidektDeck(data) : mapMoxfieldDeck(data);
  return { ...imported, id: link.id };
}

/** Serializa un mazo importado al formato de lista pegada de la app. */
export function deckToText(deck: ParsedDeck): string {
  const lines: string[] = [];
  if (deck.commanders.length > 0) {
    lines.push('Commander');
    for (const e of deck.commanders) lines.push(`${e.quantity} ${e.name}`);
    lines.push('');
  }
  lines.push('Mainboard');
  for (const e of deck.mainboard) lines.push(`${e.quantity} ${e.name}`);
  return lines.join('\n');
}
