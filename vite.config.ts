import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * Proxy de desarrollo: Commander Spellbook, Archidekt y Moxfield no
 * permiten CORS desde nuestro dominio, así que en local Vite hace de
 * proxy (equivalente al Cloudflare Worker de producción, ver worker/).
 * La app llama a /api/combos, /api/archidekt/{id} y /api/moxfield/{id}
 * cuando no hay VITE_PROXY_URL configurada.
 */
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api/combos': {
        target: 'https://backend.commanderspellbook.com',
        changeOrigin: true,
        rewrite: () => '/find-my-combos/',
      },
      '/api/archidekt': {
        target: 'https://archidekt.com',
        changeOrigin: true,
        rewrite: (path) =>
          path.replace(/^\/api\/archidekt\/(\d+)$/, '/api/decks/$1/'),
      },
      '/api/moxfield': {
        target: 'https://api2.moxfield.com',
        changeOrigin: true,
        rewrite: (path) =>
          path.replace(/^\/api\/moxfield\/([A-Za-z0-9_-]+)$/, '/v3/decks/all/$1'),
      },
    },
  },
});
