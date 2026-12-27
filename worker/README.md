# Proxy (Cloudflare Worker gratuito)

Commander Spellbook, Archidekt y Moxfield no envían cabecera CORS para
nuestro dominio, así que la PWA no puede llamarles directamente desde el
navegador. Este Worker hace de intermediario mínimo:

| Ruta | Destino |
|---|---|
| `POST /combos` | `backend.commanderspellbook.com/find-my-combos/` |
| `GET /archidekt/{id}` | `archidekt.com/api/decks/{id}/` (id numérico) |
| `GET /moxfield/{id}` | `api2.moxfield.com/v3/decks/all/{id}` (id alfanumérico) |

Solo acepta esos IDs (nunca URLs arbitrarias), añade CORS, limita el
tamaño del cuerpo y aplica timeout. No guarda listas ni mazos.

## Despliegue (pendiente, 0 €)

Requiere una cuenta gratuita de Cloudflare (sin método de pago: si se
supera la cuota gratuita de 100.000 peticiones/día, las peticiones se
rechazan hasta el día siguiente, sin factura).

```bash
cd worker
npx wrangler login
npx wrangler deploy
```

Wrangler imprimirá la URL pública
(`https://mtg-deck-analyzer-proxy.<tu-cuenta>.workers.dev`). Esa URL se
configura en la PWA como variable de entorno de build `VITE_PROXY_URL`
(ver `.env.example` en la raíz).

Mientras no esté desplegado, en desarrollo la app usa el proxy de Vite
(`/api/...`, ver `vite.config.ts`), así que combos e importación se
pueden probar en local sin Worker.

## Comprobación de tipos

Sin dependencias: `npx tsc -p worker/tsconfig.json` desde la raíz.
