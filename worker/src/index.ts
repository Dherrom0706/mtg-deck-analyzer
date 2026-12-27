/**
 * Proxy gratuito (Cloudflare Worker, plan free) para servicios sin CORS.
 *
 * Rutas (solo estas; nunca URLs arbitrarias):
 *   POST /combos            -> backend.commanderspellbook.com/find-my-combos/
 *   GET  /archidekt/{id}    -> archidekt.com/api/decks/{id}/        (id numérico)
 *   GET  /moxfield/{id}     -> api2.moxfield.com/v3/decks/all/{id}  (id alfanumérico)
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
