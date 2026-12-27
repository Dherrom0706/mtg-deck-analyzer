/**
 * Compartir el análisis con un enlace, sin servidor ni almacenamiento
 * (0 €): el mazo viaja codificado en el fragmento hash de la URL
 * (`#d=<payload>`), que el navegador nunca envía al servidor.
 *
 * Payloads según origen:
 * - `a:<id numérico>`   mazo de Archidekt: enlace corto, al abrirlo se
 *                        importa la versión actual del mazo en origen.
 * - `m:<publicId>`      mazo de Moxfield: igual, por su publicId.
 * - `l:<base64url>`     lista pegada (o biblioteca sin id de origen):
 *                        la lista completa en UTF-8 dentro del enlace.
 *                        Más largo, pero autónomo: no depende de nadie.
 *
 * Módulo puro y sin dependencias. La decodificación valida de forma
 * estricta y nunca lanza: cualquier payload inválido devuelve null.
 */

export type SharePayload =
  | { kind: 'archidekt'; id: string }
  | { kind: 'moxfield'; id: string }
  | { kind: 'list'; text: string };

export interface ShareInput {
  source: 'pegado' | 'archidekt' | 'moxfield';
  /** ID en el origen, si el mazo vino de Archidekt/Moxfield. */
  sourceId?: string;
  /** Lista en el formato de texto de la app (para el payload `l:`). */
  text: string;
}

/** Tope de la lista incrustada: una de 100 cartas ocupa ~2.000 caracteres. */
export const MAX_SHARED_LIST_CHARS = 20000;

const ARCHIDEKT_ID = /^\d{1,12}$/;
const MOXFIELD_ID = /^[A-Za-z0-9_-]{1,64}$/;
const BASE64URL = /^[A-Za-z0-9_-]+$/;

function textToBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  }
  return btoa(binary)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function base64UrlToText(encoded: string): string | null {
  if (!BASE64URL.test(encoded)) return null;
  // Un base64 válido nunca tiene longitud % 4 === 1.
  if (encoded.length % 4 === 1) return null;
  try {
    const base64 = encoded.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
    const binary = atob(padded);
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    // fatal: bytes que no sean UTF-8 válido = payload corrupto.
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return null;
  }
}

/**
 * Codifica el mazo analizado. Si el origen tiene un id válido se
 * comparte el id (enlace corto); en cualquier otro caso se incrusta
 * la lista completa.
 */
export function encodeSharePayload(input: ShareInput): string {
  if (input.source === 'archidekt' && input.sourceId && ARCHIDEKT_ID.test(input.sourceId)) {
    return `a:${input.sourceId}`;
  }
  if (input.source === 'moxfield' && input.sourceId && MOXFIELD_ID.test(input.sourceId)) {
    return `m:${input.sourceId}`;
  }
  return `l:${textToBase64Url(input.text)}`;
}

/** URL absoluta de la app con el payload en el hash. */
export function buildShareUrl(baseUrl: string, payload: string): string {
  return `${baseUrl.split('#')[0]}#d=${payload}`;
}

/**
 * Decodifica el hash de la URL (`#d=<payload>`; también acepta sin
 * `#`). Devuelve null ante cualquier payload ausente o inválido.
 */
export function decodeSharePayload(hash: string): SharePayload | null {
  if (!hash) return null;
  const match = hash.match(/^#?d=(.+)$/);
  if (!match) return null;
  const payload = match[1];
  const separator = payload.indexOf(':');
  if (separator < 0) return null;
  const kind = payload.slice(0, separator);
  const value = payload.slice(separator + 1);

  if (kind === 'a') {
    return ARCHIDEKT_ID.test(value) ? { kind: 'archidekt', id: value } : null;
  }
  if (kind === 'm') {
    return MOXFIELD_ID.test(value) ? { kind: 'moxfield', id: value } : null;
  }
  if (kind === 'l') {
    // Cota previa sobre el codificado para no decodificar payloads enormes
    // (20.000 caracteres UTF-8 son como mucho ~80.000 bytes → ~107.000
    // caracteres base64url en el peor caso teórico de 4 bytes/carácter).
    if (value.length > 110000) return null;
    const text = base64UrlToText(value);
    if (text === null || !text.trim() || text.length > MAX_SHARED_LIST_CHARS) {
      return null;
    }
    return { kind: 'list', text };
  }
  return null;
}
