import type { CardInfo } from './types';

/**
 * Cliente de Scryfall para el navegador.
 * - POST /cards/collection en lotes de máx. 75 identificadores.
 * - Respeta el límite de 2 peticiones/s de ese endpoint (~550 ms entre lotes).
 * - Desde el navegador no se puede fijar User-Agent; se envía Accept.
 * - Caché en memoria + localStorage (7 días; Scryfall pide cachear ≥24 h).
 */

const COLLECTION_URL = 'https://api.scryfall.com/cards/collection';
const BATCH_SIZE = 75;
const DELAY_MS = 550;
const CACHE_PREFIX = 'mtg-analyzer:card:v2:';
const CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

const memoryCache = new Map<string, CardInfo>();

interface ScryfallCard {
  name: string;
  color_identity?: string[];
  type_line?: string;
  oracle_text?: string;
  cmc?: number;
  keywords?: string[];
  power?: string;
  toughness?: string;
  artist?: string;
  image_uris?: { art_crop?: string; normal?: string };
  card_faces?: Array<{
    name: string;
    type_line?: string;
    oracle_text?: string;
    artist?: string;
    power?: string;
    toughness?: string;
    image_uris?: { art_crop?: string; normal?: string };
  }>;
}

function toCardInfo(card: ScryfallCard): CardInfo {
  const face = card.card_faces?.[0];
  return {
    name: card.name,
    colorIdentity: card.color_identity ?? [],
    typeLine: card.type_line ?? face?.type_line ?? '',
    oracleText:
      card.oracle_text ??
      (card.card_faces ?? [])
        .map((f) => f.oracle_text ?? '')
        .filter(Boolean)
        .join('\n'),
    manaValue: card.cmc,
    keywords: card.keywords ?? [],
    power: card.power ?? face?.power,
    toughness: card.toughness ?? face?.toughness,
    imageArtCrop: card.image_uris?.art_crop ?? face?.image_uris?.art_crop,
    imageNormal: card.image_uris?.normal ?? face?.image_uris?.normal,
    artist: card.artist ?? face?.artist,
  };
}

function cacheKey(name: string): string {
  return CACHE_PREFIX + name.trim().toLowerCase();
}

function readCache(name: string): CardInfo | null {
  const key = name.trim().toLowerCase();
  const inMemory = memoryCache.get(key);
  if (inMemory) return inMemory;
  try {
    const raw = localStorage.getItem(cacheKey(name));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { ts: number; card: CardInfo };
    if (Date.now() - parsed.ts > CACHE_TTL_MS) return null;
    memoryCache.set(key, parsed.card);
    return parsed.card;
  } catch {
    return null;
  }
}

function writeCache(card: CardInfo): void {
  memoryCache.set(card.name.trim().toLowerCase(), card);
  try {
    localStorage.setItem(
      cacheKey(card.name),
      JSON.stringify({ ts: Date.now(), card }),
    );
  } catch {
    // localStorage lleno o no disponible: la caché en memoria sigue valiendo.
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export interface ResolveResult {
  /** Nombre buscado (tal cual venía en la lista) -> carta resuelta. */
  found: Map<string, CardInfo>;
  notFound: string[];
}

export async function resolveCards(names: string[]): Promise<ResolveResult> {
  const found = new Map<string, CardInfo>();
  const pending: string[] = [];

  for (const name of names) {
    const cached = readCache(name);
    if (cached) found.set(name, cached);
    else pending.push(name);
  }

  const notFound: string[] = [];
  for (let i = 0; i < pending.length; i += BATCH_SIZE) {
    if (i > 0) await sleep(DELAY_MS);
    const batch = pending.slice(i, i + BATCH_SIZE);
    const response = await fetch(COLLECTION_URL, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        identifiers: batch.map((name) => ({ name })),
      }),
    });
    if (!response.ok) {
      throw new Error(
        `Scryfall respondió ${response.status}. Inténtalo de nuevo en unos segundos.`,
      );
    }
    const data = (await response.json()) as {
      data: ScryfallCard[];
      not_found: Array<{ name?: string }>;
    };
    const byLowerName = new Map<string, CardInfo>();
    for (const rawCard of data.data) {
      const card = toCardInfo(rawCard);
      writeCache(card);
      byLowerName.set(card.name.toLowerCase(), card);
      // También indexa por la cara frontal en cartas dobles.
      byLowerName.set(card.name.split(' // ')[0].toLowerCase(), card);
    }
    for (const name of batch) {
      const card = byLowerName.get(name.trim().toLowerCase());
      if (card) found.set(name, card);
      else notFound.push(name);
    }
  }

  return { found, notFound };
}
