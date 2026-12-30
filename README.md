# Analizador de mazos MTG Commander

PWA gratuita para analizar un mazo de Commander a partir de una lista pegada
o un enlace de Archidekt/Moxfield: bracket mínimo compatible (con motivos),
Game Changers, combos, turnos extra, mass land denial, arquetipo
probable, plan de victoria e imagen del comandante con fondo según su identidad de color.

Interfaz en español; nombres de cartas en inglés.

## Cómo correrlo

Requisitos: Node.js 20+ y npm.

```bash
npm ci
npm run dev     # desarrollo, http://localhost:5173
npm test        # tests con Vitest
npm run build   # build de producción en dist/
npm run preview # sirve el build, http://localhost:4173
```

## Arquitectura 0 €

- **PWA estática** (React + TypeScript + Vite): el análisis se ejecuta en el
  cliente (móvil o navegador). Desplegada en Cloudflare (plan gratuito,
  subdominio `*.workers.dev`): cada fusión en `main` se publica
  automáticamente.
- **Sin cuentas ni base de datos remota.** La caché de cartas vive en
  `localStorage` y la biblioteca de mazos guardados en IndexedDB, todo
  en el dispositivo (sin login; si se borran los datos del navegador,
  la biblioteca se pierde y no se sincroniza entre dispositivos).
- **Proxy gratuito** (`worker/`, Cloudflare Worker): Commander Spellbook,
  Archidekt y Moxfield no permiten CORS desde nuestro dominio, así que un
  Worker mínimo reenvía solo rutas fijas (combos, importación por ID y
  mazos públicos de un perfil de Archidekt por nombre de usuario,
  nunca URLs arbitrarias) y no guarda nada. También está desplegado: ver
  `worker/README.md`. La PWA lo localiza con la variable de build
  `VITE_PROXY_URL` (ver `.env.example`).
- **En desarrollo no hace falta el Worker**: `npm run dev` proxifica
  `/api/combos`, `/api/archidekt/{id}`, `/api/archidekt-user/{username}`
  y `/api/moxfield/{id}` a cada
  servicio (ver `vite.config.ts`), así que combos e importación se pueden
  probar en local tal cual.
- **Scryfall** para datos e imágenes de cartas (API gratuita; se respetan
  sus límites: lotes de máx. 75 en `/cards/collection`, ~2 peticiones/s).
- Sin tiendas nativas (Apple/Google cobran cuota): se instala como PWA
  desde el navegador.

Estructura:

```
src/
  lib/         lógica pura testeable (parser, bracket, Scryfall, combos, importadores,
         arquetipo y plan de victoria)
  data/        datos de reglas versionados (Game Changers, listas curadas)
  components/  componentes de UI
worker/        proxy Cloudflare (combos + importación)
public/        manifest PWA, service worker, icono
```

## Estado y límites conocidos

Sexto corte (mejora visual, issue n.º 2), sobre compartir el análisis
con un enlace, el perfil de Archidekt + biblioteca local (issues n.º 4
y n.º 5) y lo anterior
desplegado en Cloudflare (app y proxy en `*.workers.dev`, 0 €):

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
- ✅ Combos con Commander Spellbook (vía proxy): completos de 2 cartas
  (suben el mínimo a Bracket 4), de 3 o más, y casi-combos a los que falta
  1 carta (aparte, no cuentan en el total). Variantes deduplicadas. Si el
  servicio falla, la UI avisa y el bracket se calcula sin combos,
  indicando que el mínimo real podría ser mayor.
- ✅ Importación por enlace de Archidekt y Moxfield (mazos públicos):
  rellena la lista y analiza directamente. Moxfield usa un endpoint no
  oficial (best effort); si falla o el mazo es privado, la app sugiere
  pegar la lista, que sigue siendo la vía principal.
- ✅ Perfil de Archidekt: introduces tu usuario y la app lista tus
  mazos **públicos** (vía proxy, hasta 240, con aviso si se alcanza el
  tope); un toque importa y analiza. La lista se pagina de **20 en 20**
  con números de página pulsables y solo **4 números visibles** a la
  vez (la ventana se desplaza al avanzar), más filtro por nombre.
  El usuario se recuerda en el dispositivo. Solo Archidekt en este
  corte: Moxfield queda sin verificar tras su Cloudflare y ManaBox no
  tiene API ni perfiles web (enlace compartido o lista pegada).
- ✅ Compartir el análisis con un enlace, sin servidor: el mazo viaja
  en el hash de la URL (`#d=…`), que nunca se envía al servidor. Si el
  mazo viene de Archidekt/Moxfield el enlace lleva solo su id (corto,
  ~72 caracteres; al abrirlo se importa la **versión actual** en
  origen, así que refleja cambios posteriores y exige que siga
  público). Si es lista pegada —o de la biblioteca sin id de origen—
  incrusta la lista completa en base64url (una de 100 cartas da una
  URL de unos 2.200 caracteres: larga para pegar en algunos sitios,
  pero autónoma). Al abrir un enlace compartido la app importa y
  analiza sola y limpia el hash de la barra de direcciones. Botón
  «Compartir análisis» tras analizar: menú nativo de compartir en
  móvil, copiar al portapapeles en escritorio.
- ✅ Biblioteca local sin login: guardar el mazo analizado (pegado o
  importado), abrirlo y borrarlo, sin duplicados (mismo origen+id o
  mismo texto actualiza). Vive en IndexedDB del dispositivo: no se
  sincroniza y se pierde si se borran los datos del navegador.
- ⚠️ En producción, combos e importación necesitan el Worker desplegado
  y `VITE_PROXY_URL` configurada; sin eso solo funciona pegar la lista
  (con aviso de combos no disponibles). En local, el proxy de Vite lo cubre.
- ✅ Arquetipo probable y plan de victoria: puntuación por composición
  (tribal por subtipo dominante con lords, legendarias, tokens,
  aristocrats, spellslinger, voltron, control, combo…) con confianza
  alta/media/baja y evidencias (conteos y cartas). Se muestran 2-3
  etiquetas y plan principal/secundario; es una estimación, no una
  certeza: un plan sutil puede no delatarse en la lista, y los umbrales
  están calibrados para mazos de 100 cartas (p. ej. Human solo cuenta
  como tribal si hay payoffs de humanos).

- ✅ Diseño «el resultado ES una carta de Magic» (issue n.º 2): el
  análisis se presenta como marco de carta (placa de nombre con pips de
  identidad, ventana de arte del comandante con artista y © Wizards,
  línea de tipo con gema, caja de texto pergamino con el resumen y el
  bracket en la caja de fuerza/resistencia) y el detalle completo
  debajo, en paneles de grimorio sobre una mesa oscura cálida que se
  tiñe con la identidad de color. Listas de mazos como barras de placa
  coloreadas por identidad. Tipografías gratuitas de Google Fonts
  (Philosopher y Crimson Pro) con fallback serif; sin assets de pago.

## Datos y atribución

Datos e imágenes de cartas: [Scryfall](https://scryfall.com). Combos:
[Commander Spellbook](https://commanderspellbook.com). Contenido de
fan no oficial, no aprobado ni respaldado por Wizards of the Coast.
Magic: The Gathering y los nombres de cartas son propiedad de
Wizards of the Coast LLC.

## Contribuir

Ver [CONTRIBUTING.md](CONTRIBUTING.md): GitHub Flow, ramas cortas
`feature/*` / `fix/*`, PR a `main`, Conventional Commits, CI verde antes
de fusionar.
