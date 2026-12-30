# Contribuir

## Flujo de ramas (GitHub Flow)

- `main` es la rama estable: todo lo que llega ahí debe compilar y pasar tests.
- Trabaja en ramas cortas desde `main`:
  - `feature/<descripcion-corta>` para funcionalidad nueva.
  - `fix/<descripcion-corta>` para correcciones.
  - `docs/<descripcion-corta>` para documentación.
- Abre una Pull Request hacia `main` cuando la rama esté lista.
- No se fusiona con CI en rojo: `npm test` y `npm run build` deben pasar.
- Tras fusionar, borra la rama.

## Commits (Conventional Commits)

Formato: `tipo(alcance opcional): descripción en imperativo`

Tipos habituales: `feat`, `fix`, `docs`, `test`, `refactor`, `chore`, `ci`.

Ejemplos:

- `feat(parser): admite el marcador *CMDR* y las secciones de sideboard`
- `fix(bracket): cuenta los Game Changers de maná rápido en el tope del Bracket 4`
- `docs: documenta la arquitectura a 0 €`

Commits pequeños y con un solo propósito: que cada uno se pueda revisar y revertir por separado.

## Antes de abrir PR

```bash
npm ci
npm test
npm run build
```

## Reglas del proyecto

- Interfaz en español; nombres de cartas en inglés.
- Sin secretos ni credenciales en el repo. Nada de tokens en código, commits o issues.
- La arquitectura debe seguir siendo 0 €: sin servicios de pago ni dependencias que exijan cuenta de pago.
- Los datos de reglas (Game Changers, brackets) llevan fecha de versión y fuente en el propio archivo.
