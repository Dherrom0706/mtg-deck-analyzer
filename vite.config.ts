import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * Proxy de desarrollo: Commander Spellbook, Archidekt y Moxfield no
 * permiten CORS desde nuestro dominio, así que en local Vite hace de
 * proxy (equivalente al Cloudflare Worker de producción, ver worker/).
 * La app llama a /api/combos, /api/archidekt/{id}, /api/archidekt-user/{username}
 * y /api/moxfield/{id}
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
      // La barra final evita que capture también /api/archidekt-user.
      '/api/archidekt/': {
        target: 'https://archidekt.com',
        changeOrigin: true,
        rewrite: (path) =>
          path.replace(/^\/api\/archidekt\/(\d+)$/, '/api/decks/$1/'),
      },
      // En dev no hay normalización del Worker: la respuesta cruda de
      // Archidekt la parsea el cliente de forma defensiva (mismo código
      // acepta el formato del Worker y el crudo). Solo primera página.
      '/api/archidekt-user': {
        target: 'https://archidekt.com',
        changeOrigin: true,
        rewrite: (path) =>
          path.replace(
            /^\/api\/archidekt-user\/([A-Za-z0-9._-]+)$/,
            '/api/decks/v3/?ownerUsername=$1&pageSize=50&page=1',
          ),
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
