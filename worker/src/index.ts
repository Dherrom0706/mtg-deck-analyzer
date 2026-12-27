/**
 * Proxy gratuito (Cloudflare Worker, plan free) para servicios sin CORS.
 *
 * Rutas (solo estas; nunca URLs arbitrarias):
 *   POST /combos            -> backend.commanderspellbook.com/find-my-combos/
 *   GET  /archidekt/{id}    -> archidekt.com/api/decks/{id}/        (id numérico)
 *   GET  /moxfield/{id}     -> api2.moxfield.com/v3/decks/all/{id}  (id alfanumérico)
 *   GET  /archidekt-user/{username} -> archidekt.com/api/decks/v3/?ownerUsername=…
 *     (mazos públicos del perfil, respuesta recortada y normalizada)
 *
 * Añade CORS para que la PWA pueda llamar desde su dominio, limita el
 * tamaño del body y aplica timeout. No guarda nada: ni listas ni mazos.
 * Sin dependencias: compila con tsc a secas (tipos mínimos propios en
 * vez de @cloudflare/workers-types).
 */

// --- Tipos mínimos del runtime de Workers (suficientes para este proxy) ---
interface WorkerRequest {
  method: string;
  url: string;
  text(): Promise<string>;
}
interface WorkerResponseInit {
  status?: number;
  headers?: Record<string, string>;
}
declare const Response: {
  new (body?: string | null, init?: WorkerResponseInit): unknown;
};
declare function fetch(
  url: string,
  init?: {
    method?: string;
    headers?: Record<string, string>;
    body?: string;
    signal?: unknown;
  },
): Promise<{
  status: number;
  text(): Promise<string>;
}>;
declare const AbortSignal: { timeout(ms: number): unknown };
declare const URL: { new (url: string): { pathname: string } };

const MAX_BODY_BYTES = 64 * 1024; // una lista de 100 cartas cabe de sobra
const TIMEOUT_MS = 15000;

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Accept',
};

function jsonError(status: number, message: string): unknown {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: { 'Content-Type': 'application/json', ...CORS_HEADERS },
  });
}

async function proxyJson(
  url: string,
  init?: { method?: string; body?: string },
): Promise<unknown> {
  try {
    const upstream = await fetch(url, {
      method: init?.method ?? 'GET',
      headers: {
        Accept: 'application/json',
        ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
        'User-Agent': 'mtg-deck-analyzer-proxy (fan project)',
      },
      body: init?.body,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const text = await upstream.text();
    return new Response(text, {
      status: upstream.status,
      headers: { 'Content-Type': 'application/json', ...CORS_HEADERS },
    });
  } catch {
    return jsonError(502, 'El servicio de origen no respondió.');
  }
}

const USERNAME_RE = /^[A-Za-z0-9._-]{1,50}$/;
const PROFILE_PAGE_SIZE = 50;
const PROFILE_MAX_PAGES = 4; // tope: 200 mazos por perfil

interface ArchidektDeckSummary {
  id: number;
  name: string;
  size: number;
  private: boolean;
  unlisted: boolean;
  updatedAt: string | null;
  colors: string[];
}

function normalizeDeck(raw: Record<string, unknown>): ArchidektDeckSummary | null {
  if (typeof raw.id !== 'number' || typeof raw.name !== 'string') return null;
  const colorCounts = (raw.colors ?? {}) as Record<string, unknown>;
  return {
    id: raw.id,
    name: raw.name,
    size: typeof raw.size === 'number' ? raw.size : 0,
    private: raw.private === true,
    unlisted: raw.unlisted === true,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : null,
    colors: ['W', 'U', 'B', 'R', 'G'].filter(
      (c) => typeof colorCounts[c] === 'number' && (colorCounts[c] as number) > 0,
    ),
  };
}

async function handleArchidektUser(username: string): Promise<unknown> {
  if (!USERNAME_RE.test(username)) {
    return jsonError(400, 'Nombre de usuario de Archidekt no válido.');
  }
  const decks: ArchidektDeckSummary[] = [];
  try {
    for (let page = 1; page <= PROFILE_MAX_PAGES; page++) {
      const url =
        `https://archidekt.com/api/decks/v3/?ownerUsername=${encodeURIComponent(username)}` +
        `&pageSize=${PROFILE_PAGE_SIZE}&page=${page}`;
      const upstream = await fetch(url, {
        headers: {
          Accept: 'application/json',
          'User-Agent': 'mtg-deck-analyzer-proxy (fan project)',
        },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (upstream.status === 404) {
        return jsonError(404, 'Usuario de Archidekt no encontrado.');
      }
      if (upstream.status !== 200) {
        return jsonError(502, 'Archidekt no respondió como se esperaba.');
      }
      const data = JSON.parse(await upstream.text()) as {
        count?: number;
        next?: string | null;
        results?: Record<string, unknown>[];
      };
      // Archidekt responde 200 con count -1 si el usuario no existe.
      if (data.count === -1) {
        return jsonError(404, 'Usuario de Archidekt no encontrado.');
      }
      for (const raw of data.results ?? []) {
        const deck = normalizeDeck(raw);
        if (deck) decks.push(deck);
      }
      if (!data.next || (data.results ?? []).length < PROFILE_PAGE_SIZE) break;
    }
  } catch {
    return jsonError(502, 'Archidekt no respondió.');
  }
  return new Response(
    JSON.stringify({ username, count: decks.length, decks }),
    { status: 200, headers: { 'Content-Type': 'application/json', ...CORS_HEADERS } },
  );
}

async function handle(request: WorkerRequest): Promise<unknown> {
  const { pathname } = new URL(request.url);

  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  if (pathname === '/combos') {
    if (request.method !== 'POST') return jsonError(405, 'Usa POST.');
    const body = await request.text();
    if (body.length > MAX_BODY_BYTES) {
      return jsonError(413, 'Cuerpo demasiado grande.');
    }
    try {
      const parsed = JSON.parse(body) as Record<string, unknown>;
      if (!Array.isArray(parsed.main) || !Array.isArray(parsed.commanders)) {
        return jsonError(400, 'Se espera { main: [...], commanders: [...] }.');
      }
    } catch {
      return jsonError(400, 'JSON no válido.');
    }
    return proxyJson('https://backend.commanderspellbook.com/find-my-combos/', {
      method: 'POST',
      body,
    });
  }

  const archidekt = pathname.match(/^\/archidekt\/(\d{1,12})$/);
  if (archidekt) {
    if (request.method !== 'GET') return jsonError(405, 'Usa GET.');
    return proxyJson(`https://archidekt.com/api/decks/${archidekt[1]}/`);
  }

  const archidektUser = pathname.match(/^\/archidekt-user\/([^/]+)$/);
  if (archidektUser) {
    if (request.method !== 'GET') return jsonError(405, 'Usa GET.');
    let username = archidektUser[1];
    try {
      username = decodeURIComponent(username);
    } catch {
      return jsonError(400, 'Nombre de usuario de Archidekt no válido.');
    }
    return handleArchidektUser(username);
  }

  const moxfield = pathname.match(/^\/moxfield\/([A-Za-z0-9_-]{1,64})$/);
  if (moxfield) {
    if (request.method !== 'GET') return jsonError(405, 'Usa GET.');
    return proxyJson(`https://api2.moxfield.com/v3/decks/all/${moxfield[1]}`);
  }

  return jsonError(404, 'Ruta no encontrada.');
}

export default {
  fetch: handle,
};
