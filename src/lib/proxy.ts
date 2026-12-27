/**
 * Base del proxy gratuito (Cloudflare Worker) para servicios sin CORS:
 * Commander Spellbook, Archidekt y Moxfield.
 *
 * - Producción: `VITE_PROXY_URL` apunta al Worker desplegado
 *   (p. ej. https://mtg-deck-analyzer-proxy.<cuenta>.workers.dev).
 * - Desarrollo: sin la variable, se usa `/api/...`, que Vite proxifica
 *   a cada servicio (ver vite.config.ts). Así se puede probar en local
 *   sin desplegar el Worker.
 */
export function proxyUrl(path: string): string {
  const base = import.meta.env.VITE_PROXY_URL as string | undefined;
  const cleanPath = path.replace(/^\//, '');
  if (base) return `${base.replace(/\/$/, '')}/${cleanPath}`;
  return `/api/${cleanPath}`;
}

export function hasProxyConfigured(): boolean {
  return Boolean(import.meta.env.VITE_PROXY_URL) || import.meta.env.DEV;
}
