import {
  analyzeArchetypes,
  computeSignals,
  type ArchetypeGuess,
  type ArchetypeInput,
  type Confidence,
} from './archetype';

/**
 * Plan de victoria probable (principal y secundario), con evidencias.
 * Estimación por composición: un combo de 2 cartas pesa mucho; el resto
 * se deduce de las mismas señales que el arquetipo.
 */

export interface WinPlanGuess {
  id: string;
  label: string;
  score: number;
  confidence: Confidence;
  evidence: string[];
  cards: string[];
}

export interface WinPlanResult {
  primary: WinPlanGuess;
  secondary: WinPlanGuess | null;
}

const clampScore = (n: number) => Math.max(0, Math.min(100, Math.round(n)));
const confidenceOf = (score: number): Confidence =>
  score >= 65 ? 'alta' : score >= 40 ? 'media' : 'baja';

function plan(
  id: string,
  label: string,
  score: number,
  evidence: string[],
  cards: string[] = [],
): WinPlanGuess {
  const clamped = clampScore(score);
  return { id, label, score: clamped, confidence: confidenceOf(clamped), evidence, cards: cards.slice(0, 6) };
}

export function analyzeWinPlan(
  input: ArchetypeInput,
  archetypes?: ArchetypeGuess[],
): WinPlanResult {
  const s = computeSignals(input.cards);
  const arch = archetypes ?? analyzeArchetypes(input).archetypes;
  const archScore = (id: string) => arch.find((a) => a.id === id)?.score ?? 0;
  const tribalScore = arch.find((a) => a.id.startsWith('tribal-'))?.score ?? 0;
  const commanders = input.commanders ?? [];
  const commanderPower = Math.max(
    0,
    ...commanders.map((c) => Number.parseInt(c.power ?? '0', 10) || 0),
  );
  const commanderEvasive = commanders.some((c) =>
    (c.keywords ?? []).some((k) =>
      ['flying', 'menace', 'trample', 'double strike', 'infect', 'deathtouch'].includes(
        k.toLowerCase(),
      ),
    ),
  );

  const candidates: WinPlanGuess[] = [];

  if (input.combos && input.combos.twoCard > 0) {
    candidates.push(
      plan('combo', 'Combo', 92, [
        `${input.combos.twoCard} combos completos de 2 cartas detectados`,
      ]),
    );
  } else if (input.combos && input.combos.threePlus > 0) {
    candidates.push(
      plan('combo', 'Combo', 68, [
        `${input.combos.threePlus} combos completos de 3 o más cartas detectados`,
      ]),
    );
  }

  if (s.altWinCards.length > 0) {
    candidates.push(
      plan(
        'victoria-alternativa',
        'Victoria alternativa',
        55 + s.altWinCards.length * 12,
        [`${s.altWinCards.length} cartas con «you win the game»`],
        s.altWinCards.map((c) => c.name),
      ),
    );
  }

  const voltronScore = archScore('voltron');
  if (voltronScore >= 32 || (commanderPower >= 5 && s.equipmentAuras >= 4)) {
    candidates.push(
      plan(
        'commander-damage',
        'Commander damage / voltron',
        Math.max(voltronScore, 40) + (commanderPower >= 4 ? 8 : 0) + (commanderEvasive ? 6 : 0),
        [
          `${s.equipmentAuras} equipos y auras para cargar al comandante`,
          ...(commanderPower > 0 ? [`comandante con fuerza ${commanderPower}`] : []),
          ...(commanderEvasive ? ['comandante con evasión o doble golpe'] : []),
        ],
        input.cards
          .filter((c) => /equipment|aura/i.test(c.typeLine))
          .map((c) => c.name),
      ),
    );
  }

  const armyScore =
    Math.max(tribalScore, archScore('tokens')) * 0.75 +
    Math.min(25, s.creatureCount * 0.7) +
    s.anthems.length * 3;
  if (s.creatureCount >= 18) {
    candidates.push(
      plan('combate', 'Combate con ejército de criaturas', armyScore, [
        `${s.creatureCount} criaturas para atacar`,
        ...(s.anthems.length > 0 ? [`anthems que las potencian: ${s.anthems.length}`] : []),
        ...(tribalScore >= 40 ? ['sinergia tribal que las hace crecer en conjunto'] : []),
      ], s.anthems.map((c) => c.name)),
    );
  }

  const aristocratScore = archScore('aristocrats');
  if (aristocratScore >= 32 || s.drainCards.length >= 4) {
    candidates.push(
      plan('drenaje', 'Drenaje / aristocrats', Math.max(aristocratScore, s.drainCards.length * 9), [
        `${s.drainCards.length} efectos de drenaje de vidas`,
        `${s.deathTriggers.length} disparadores al morir criaturas`,
      ], s.drainCards.map((c) => c.name)),
    );
  }

  if (archScore('mill') >= 32) {
    candidates.push(
      plan('mill', 'Mill (vaciar bibliotecas)', archScore('mill'), [
        `${s.millCards.length} cartas que muelen bibliotecas`,
      ], s.millCards.map((c) => c.name)),
    );
  }

  if (archScore('burn') >= 32) {
    candidates.push(
      plan('burn', 'Burn / daño directo', archScore('burn'), [
        `${s.burnCards.length} cartas de daño directo`,
      ], s.burnCards.map((c) => c.name)),
    );
  }

  const bigScore =
    archScore('contadores') * 0.7 +
    s.bigCreatures.length * 3.5 +
    archScore('battlecruiser') * 0.4;
  if (s.bigCreatures.length >= 6 || archScore('contadores') >= 45) {
    candidates.push(
      plan('criaturas-enormes', 'Contadores y criaturas enormes', bigScore, [
        `${s.bigCreatures.length} criaturas de coste 6 o más`,
        ...(s.counterCards.length >= 5
          ? [`${s.counterCards.length} cartas de contadores +1/+1`]
          : []),
      ], s.bigCreatures.map((c) => c.name)),
    );
  }

  const controlScore = archScore('control');
  if (controlScore >= 40) {
    candidates.push(
      plan('control-tarde', 'Control hasta cerrar tarde', controlScore * 0.9, [
        `${s.counterspells.length} contramagias y ${s.removal.length} respuestas para alargar la partida`,
        ...(s.planeswalkers > 0 ? [`${s.planeswalkers} planeswalkers como cierre`] : []),
        ...(s.bigCreatures.length > 0
          ? [`${s.bigCreatures.length} criaturas grandes como finisher tardío`]
          : []),
      ], s.bigCreatures.map((c) => c.name)),
    );
  }

  const sorted = candidates
    .filter((c) => c.score >= 30)
    .sort((a, b) => b.score - a.score);

  if (sorted.length === 0) {
    return {
      primary: plan(
        'sin-plan-claro',
        'Sin plan de victoria dominante',
        20,
        ['La composición no muestra una vía de cierre clara; probablemente gana por combate genérico y valor acumulado.'],
      ),
      secondary: null,
    };
  }

  return { primary: sorted[0], secondary: sorted[1] ?? null };
}
