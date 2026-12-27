import { proxyUrl } from './proxy';
import type { ParsedDeck } from './types';

/**
 * Cliente de combos de Commander Spellbook (vía proxy, porque su API no
 * envía cabecera CORS). POST {proxy}/combos con { main, commanders }.
 *
 * Clasificación:
 * - completos de 2 cartas: suben el bracket mínimo a 4.
 * - completos de 3+: informativos, no suben el bracket por sí solos.
 * - casi-combos (almostIncluded): falta exactamente 1 pieza del mazo;
 *   se muestran aparte y NO cuentan en el total.
 * Las variantes con las mismas piezas se deduplican (se unen los
 * "produces"). Si la petición falla se devuelve un error tipado para que
 * la UI avise sin romper el resto del análisis.
 */

export interface Combo {
  id: string;
  /** Nombres de las cartas que forman el combo (en inglés). */
  pieces: string[];
  /** Qué produce, tal cual lo nombra Commander Spellbook (en inglés). */
  produces: string[];
  description: string;
  manaNeeded: string;
  /** Piezas que faltan en el mazo (solo casi-combos). */
  missing: string[];
}

export interface CombosFound {
  twoCard: Combo[];
  threePlus: Combo[];
  almost: Combo[];
  /** Total de combos completos (2 cartas + 3 o más). */
  total: number;
}

export type CombosResult =
  | { ok: true; combos: CombosFound }
  | { ok: false; error: string };

interface RawCombo {
  id?: string;
  uses?: Array<{ card?: { name?: string } }>;
  produces?: Array<{ feature?: { name?: string } }>;
  description?: string;
  manaNeeded?: string;
}

const TIMEOUT_MS = 20000;
/** Tope de casi-combos devueltos: mazos con muchas piezas generan cientos. */
const MAX_ALMOST = 30;

function toCombo(raw: RawCombo, deckNames: Set<string>): Combo | null {
  const pieces = (raw.uses ?? [])
    .map((u) => u.card?.name?.trim())
    .filter((n): n is string => Boolean(n));
  if (pieces.length < 2) return null;
  const produces = (raw.produces ?? [])
    .map((p) => p.feature?.name?.trim())
    .filter((n): n is string => Boolean(n));
  return {
    id: raw.id ?? pieces.join('-'),
    pieces,
    produces,
    description: raw.description?.trim() ?? '',
    manaNeeded: raw.manaNeeded?.trim() ?? '',
    missing: pieces.filter((p) => !deckNames.has(p.toLowerCase())),
  };
}

/** Deduplica variantes con el mismo conjunto de piezas uniendo produces. */
function dedupe(combos: Combo[]): Combo[] {
  const byKey = new Map<string, Combo>();
  for (const combo of combos) {
    const key = combo.pieces.map((p) => p.toLowerCase()).sort().join('|');
    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, { ...combo, produces: [...combo.produces] });
    } else {
      for (const produced of combo.produces) {
        if (!existing.produces.includes(produced)) {
          existing.produces.push(produced);
        }
      }
    }
  }
  return [...byKey.values()];
}

/** Parsea la respuesta de find-my-combos (exportado para tests). */
export function parseCombosResponse(
  data: unknown,
  deckCardNames: string[],
): CombosFound {
  const results = (data as { results?: Record<string, unknown> })?.results;
  const deckNames = new Set(deckCardNames.map((n) => n.trim().toLowerCase()));
  const parseList = (value: unknown): Combo[] =>
    Array.isArray(value)
      ? dedupe(
          value
            .map((raw) => toCombo(raw as RawCombo, deckNames))
            .filter((c): c is Combo => c !== null),
        )
      : [];

  const included = parseList(results?.included).filter(
    (c) => c.missing.length === 0,
  );
  const twoCard = included.filter((c) => c.pieces.length === 2);
  const threePlus = included.filter((c) => c.pieces.length > 2);
  const almost = parseList(results?.almostIncluded)
    .filter((c) => c.missing.length === 1)
    .slice(0, MAX_ALMOST);

  return { twoCard, threePlus, almost, total: included.length };
}

export async function fetchCombos(deck: ParsedDeck): Promise<CombosResult> {
  const toEntries = (entries: ParsedDeck['mainboard']) =>
    entries.map((e) => ({ card: e.name, quantity: e.quantity }));
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(proxyUrl('combos'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        main: toEntries(deck.mainboard),
        commanders: toEntries(deck.commanders),
      }),
      signal: controller.signal,
    });
    if (!response.ok) {
      return {
        ok: false,
        error: `Commander Spellbook respondió ${response.status} a través del proxy.`,
      };
    }
    const data: unknown = await response.json();
    const names = [
      ...deck.commanders.map((e) => e.name),
      ...deck.mainboard.map((e) => e.name),
    ];
    return { ok: true, combos: parseCombosResponse(data, names) };
  } catch {
    return {
      ok: false,
      error:
        'No se pudo contactar con Commander Spellbook (proxy no desplegado o sin conexión).',
    };
  } finally {
    clearTimeout(timer);
  }
}
