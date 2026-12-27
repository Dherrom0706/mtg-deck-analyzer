# Analizador de mazos MTG Commander

PWA gratuita para analizar un mazo de Commander a partir de una lista pegada:
bracket mínimo compatible (con motivos), Game Changers, turnos extra,
mass land denial e imagen del comandante con fondo según su identidad de color.

Interfaz en español; nombres de cartas en inglés.

## Cómo correrlo

Requisitos: Node.js 20+ y npm.

```bash
npm install
npm run dev     # desarrollo, http://localhost:5173
npm test        # tests con Vitest
npm run build   # build de producción en dist/
npm run preview # sirve el build, http://localhost:4173
```

## Arquitectura 0 €

- **PWA estática** (React + TypeScript + Vite): el análisis se ejecuta en el
  cliente (móvil o navegador). Pensada para alojarse en Cloudflare Pages
  (plan gratuito, subdominio `*.pages.dev`), sin desplegar todavía.
- **Sin backend, sin cuentas, sin base de datos remota** en este corte.
  La caché de cartas vive en `localStorage` del dispositivo.
- **Scryfall** para datos e imágenes de cartas (API gratuita; se respetan
  sus límites: lotes de máx. 75 en `/cards/collection`, ~2 peticiones/s).
- Sin tiendas nativas (Apple/Google cobran cuota): se instala como PWA
  desde el navegador.

Estructura:

```
src/
  lib/         lógica pura testeable (parser, motor de bracket, cliente Scryfall)
  data/        datos de reglas versionados (Game Changers, listas curadas)
  components/  componentes de UI
public/        manifest PWA, service worker, icono
```

## Estado y límites conocidos

Primer corte funcional (MVP):

- ✅ Pegar lista (`1 Sol Ring`, `1x Sol Ring`, `(SET) 123` opcional,
  secciones Commander/Mainboard/Sideboard, marcador `*CMDR*`).
- ✅ Resolución de cartas con Scryfall y aviso de no encontradas.
- ✅ Bracket **mínimo compatible** según las reglas del 14-dic-2026, con
  motivos. Es una estimación por límites objetivos, **no un veredicto
  oficial**: los brackets de Wizards describen intención y experiencia de
  partida, no solo la lista.
- ✅ Game Changers: lista de 59 cartas tras la actualización del
  14-dic-2026, codificada en `src/data/gameChangers.ts`. La página oficial
  de Wizards (magic.wizards.com/en/formats/commander) confirma categorías y
  límites; el listado carta a carta se contrastó con dos fuentes secundarias
  coincidentes que reproducen la lista oficial (ver cabecera del archivo).
  Pendiente de re-verificar contra el anuncio oficial cuando se publique el
  siguiente check-in (8-mar-2027).
- ⚠️ Turnos extra y mass land denial: listas curadas pequeñas + patrones
  de texto oracle. Las cartas dudosas se marcan como «revisar», no cuentan
  como seguras. No es una lista oficial (Wizards no publica una de MLD).
- ❌ Combos de dos cartas: aún no se detectan (hueco dejado en el motor;
  previsto con Commander Spellbook en el siguiente corte). Un mazo con
  combo de dos cartas saldría hoy con bracket mínimo más bajo del real.
- ❌ Importación por enlace de Moxfield/Archidekt: siguiente corte
  (requerirá un proxy gratuito tipo Cloudflare Worker).
- ❌ Arquetipo y plan de victoria: siguiente corte.

## Datos y atribución

Datos e imágenes de cartas: [Scryfall](https://scryfall.com). Contenido de
fan no oficial, no aprobado ni respaldado por Wizards of the Coast.
Magic: The Gathering y los nombres de cartas son propiedad de
Wizards of the Coast LLC.

## Contribuir

Ver [CONTRIBUTING.md](CONTRIBUTING.md): GitHub Flow, ramas cortas
`feature/*` / `fix/*`, PR a `main`, Conventional Commits, CI verde antes
de fusionar.
