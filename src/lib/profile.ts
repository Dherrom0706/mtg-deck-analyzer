import { hasProxyConfigured, proxyUrl } from './proxy';

/**
 * Mazos públicos de un perfil de Archidekt, vía proxy gratuito
 * (GET {proxy}/archidekt-user/{username}). El Worker devuelve la lista
 * recortada y normalizada; en desarrollo el proxy de Vite devuelve la
 * respuesta cruda de Archidekt, así que el parseo acepta ambas formas.
 *
 * Solo mazos públicos: los privados no aparecen (y los no listados solo
 * si Archidekt los incluye en el listado del perfil). Moxfield y ManaBox
 * quedan fuera de este corte: Moxfield sin verificar tras su Cloudflare
 * y ManaBox sin API ni perfiles web.
 */

export interface ProfileDeck {
  id: number;
  name: string;
  size: number;
  isPrivate: boolean;
  unlisted: boolean;
  updatedAt: string | null;
  colors: string[];
}

const USERNAME_RE = /^[A-Za-z0-9._-]{1,50}$/;

/** Nombre de usuario válido para Archidekt (misma regla que el Worker). */
export function isValidArchidektUsername(username: string): boolean {
  return USERNAME_RE.test(username.trim());
}

function normalizeColors(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw.filter(
      (c): c is string => typeof c === 'string' && 'WUBRG'.includes(c),
    );
  }
  if (raw && typeof raw === 'object') {
    const counts = raw as Record<string, unknown>;
    return ['W', 'U', 'B', 'R', 'G'].filter(
      (c) => typeof counts[c] === 'number' && (counts[c] as number) > 0,
    );
  }
  return [];
}

function normalizeDeck(raw: Record<string, unknown>): ProfileDeck | null {
  if (typeof raw.id !== 'number' || typeof raw.name !== 'string') return null;
  return {
    id: raw.id,
    name: raw.name,
    size: typeof raw.size === 'number' ? raw.size : 0,
    isPrivate: raw.private === true,
    unlisted: raw.unlisted === true,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : null,
    colors: normalizeColors(raw.colors),
  };
}

/**
 * Parsea la respuesta del perfil en cualquiera de sus dos formas:
 * - Worker:  { username, count, decks: [...] }
 * - Archidekt crudo (dev): { count, next, results: [...] }
 * Lanza si el usuario no existe (Archidekt: count -1) o el formato no cuadra.
 */
export function parseArchidektProfile(data: unknown, username: string): ProfileDeck[] {
  const root = data as {
    count?: number;
    decks?: Record<string, unknown>[];
    results?: Record<string, unknown>[];
  } | null;
  if (!root || typeof root !== 'object') {
    throw new Error('La respuesta de Archidekt no tiene el formato esperado.');
  }
  if (root.count === -1) {
    throw new Error(
      `No existe ningún usuario de Archidekt llamado «${username}». Revisa el nombre.`,
    );
  }
  const list = root.decks ?? root.results;
  if (!Array.isArray(list)) {
    throw new Error('La respuesta de Archidekt no tiene el formato esperado.');
  }
  return list
    .map(normalizeDeck)
    .filter((d): d is ProfileDeck => d !== null)
    .sort((a, b) => (b.updatedAt ?? '').localeCompare(a.updatedAt ?? ''));
}

const TIMEOUT_MS = 20000;

export async function fetchArchidektProfile(
  usernameInput: string,
): Promise<ProfileDeck[]> {
  const username = usernameInput.trim();
  if (!isValidArchidektUsername(username)) {
    throw new Error(
      'Nombre de usuario no válido: solo letras, números, punto, guion y guion bajo (máx. 50).',
    );
  }
  if (!hasProxyConfigured()) {
    throw new Error(
      'El proxy no está configurado, así que no se puede consultar el perfil de Archidekt. Pega un enlace de mazo o la lista directamente.',
    );
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  let response: Response;
  try {
    response = await fetch(
      proxyUrl(`archidekt-user/${encodeURIComponent(username)}`),
      { headers: { Accept: 'application/json' }, signal: controller.signal },
    );
  } catch {
    throw new Error(
      'No se pudo contactar con Archidekt a través del proxy. Inténtalo de nuevo o pega un enlace de mazo.',
    );
  } finally {
    clearTimeout(timer);
  }
  if (response.status === 404) {
    throw new Error(
      `No existe ningún usuario de Archidekt llamado «${username}». Revisa el nombre.`,
    );
  }
  if (!response.ok) {
    throw new Error(
      `Archidekt respondió ${response.status}. Inténtalo de nuevo o pega un enlace de mazo.`,
    );
  }
  const data: unknown = await response.json();
  const decks = parseArchidektProfile(data, username);
  if (decks.length === 0) {
    throw new Error(
      `«${username}» no tiene mazos públicos en Archidekt (o todos son privados).`,
    );
  }
  return decks;
}
