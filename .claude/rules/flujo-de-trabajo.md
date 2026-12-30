# Flujo de trabajo

- Trabaja en cortes pequeños, con un solo propósito. Si aparece otra cosa por
  arreglar, propónla como corte aparte.
- Una rama por corte, desde `main` actualizada: `feature/…`, `fix/…` o `docs/…`.
- Un commit por corte. Las correcciones previas a fusionar se integran en ese
  commit (`--amend` y `--force-with-lease`, solo en la rama del corte).
- Antes de abrir la PR pasan `npm test` y `npm run build`. Si el corte toca
  `worker/`, también `npx tsc -p worker/tsconfig.json`.

## Estado actual

Cada corte deja al día «Estado actual» de `CLAUDE.md` en el mismo commit. Es
breve, va en presente y cuenta cómo queda la app al fusionar. Sustituye lo que
ya no sea cierto; no acumules historial. Si cambia lo que hace la app o sus
límites, actualiza también el README.

## PR y fusión

- La puerta para fusionar es `test-and-build` en verde.
- Los «Workers Builds» de Cloudflare fallan en las ramas: es un problema
  conocido y no bloquea. Menciónalo al entregar cada PR, con el estado real de
  todos los checks.
- No fusiones, ni actives la fusión automática, hasta que Dionisio lo pida para
  esa PR. Pedir el corte o la PR no es pedir la fusión, que publica en producción.
- La fusión se hace en GitHub, con su mensaje por defecto, y se borra la rama.
- Después, comprueba que los dos Workers Builds de `main` pasan y dilo. Si
  fallan, avisa enseguida:

  ```bash
  gh api "repos/{owner}/{repo}/commits/main/check-runs" --jq ".check_runs[] | [.name, .status, .conclusion] | @tsv"
  ```
