# Analizador de mazos MTG Commander

PWA gratuita que analiza un mazo de Commander a partir de una lista pegada,
un enlace de Archidekt o Moxfield, o un perfil público de Archidekt. Muestra
el bracket mínimo compatible con sus motivos, Game Changers, combos, turnos
extra, mass land denial, arquetipo probable y plan de victoria.

El detalle de cada función y sus límites está en `README.md`. Las normas de
trabajo están en `.claude/rules/`.

## Estado actual

- La app y el proxy están en producción en Cloudflare (`*.workers.dev`, 0 €).
- Funcionan el análisis completo, la importación por enlace, el perfil de
  Archidekt, la biblioteca local, compartir por enlace y el diseño de carta.
- El bracket sigue las reglas del 14-dic-2026, con 59 Game Changers. Toca
  verificarlos de nuevo con el anuncio del 8-mar-2027.
- La app solo da el bracket mínimo compatible; el «bracket probable» es la
  issue n.º 12, sin empezar.
- Simular cartas a añadir es la issue n.º 11, sin empezar y con decisiones
  pendientes de Dionisio.
- Siguen abiertas la n.º 4 (falta Moxfield, sin verificar; ManaBox no tiene
  API) y la n.º 5 (solo queda el login, descartado por ahora).
- Problema conocido: los dos checks «Workers Builds» de Cloudflare fallan en
  las ramas de PR y pasan en `main`. Causa sin investigar (issue n.º 14).

## Arquitectura

React 19, TypeScript y Vite. Todo el análisis se ejecuta en el navegador.

1. Entrada: `parser.ts` (texto), `importers.ts` (enlace o id), `profile.ts`
   (perfil) o `share.ts` (hash `#d=`). Todas acaban en un `ParsedDeck`.
2. `App.tsx` pide a la vez las cartas (`scryfall.ts`) y los combos
   (`combos.ts`). Si los combos fallan, el análisis sigue y la interfaz avisa.
3. Motores puros: `bracket.ts`, `archetype.ts` y `winplan.ts`.
4. `AnalysisResult.tsx` pinta el resultado como una carta y el detalle debajo.

- `src/lib/`: lógica, con sus tests al lado (`*.test.ts`).
- `src/data/`: Game Changers y listas curadas, con fecha y fuente.
- `worker/`: proxy sin estado para los servicios sin CORS (Commander
  Spellbook, Archidekt y Moxfield). Scryfall se llama directamente.
- `public/sw.js`: red primero para el HTML y caché primero para los assets.
- En el dispositivo: caché de cartas en `localStorage` y biblioteca en
  IndexedDB.

En desarrollo, el proxy de `vite.config.ts` hace de Worker en `/api/…`. Una
ruta nueva del proxy se añade en los dos sitios.

## Comandos

```bash
npm ci             # dependencias exactas de package-lock.json
npm run dev        # http://localhost:5173
npm test           # Vitest
npm run build      # tipos y build en dist/
npm run preview    # http://localhost:4173
npx tsc -p worker/tsconfig.json   # tipos del Worker; la CI no los comprueba
```

`npm install` se usa solo para añadir una dependencia nueva ya aprobada.

## Despliegue

Fusionar en `main` publica en producción: Cloudflare Workers Builds despliega
automáticamente la app (`mtg-deck-analyzer`) y el proxy
(`mtg-deck-analyzer-proxy`). La app encuentra el proxy con la variable de build `VITE_PROXY_URL`. La
configuración de build de la app está en el panel de Cloudflare, no en el repo.
