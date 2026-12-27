import {
  GAME_CHANGER_BY_NAME,
  normalizeCardName,
  type GameChangerCategory,
} from '../data/gameChangers';
import {
  EXTRA_TURN_CARDS,
  MASS_LAND_DENIAL_CERTAIN,
  MASS_LAND_DENIAL_DOUBTFUL,
} from '../data/curatedLists';
import type { CardInfo } from './types';

/**
 * Motor de bracket mínimo compatible (reglas del 14-dic-2026).
 *
 * Devuelve el bracket más bajo cuyos límites objetivos cumple el mazo:
 *  - B1/B2: 0 Game Changers, sin combos de 2 cartas, máx. 1 turno extra,
 *    sin mass land denial.
 *  - B3: hasta 3 GC, ninguno de Permanent Fast Mana, máx. 1 turno extra,
 *    sin combos de 2, sin MLD.
 *  - B4: hasta 6 GC, máx. 3 de Permanent Fast Mana, sin MLD.
 *  - B5: sin límites.
 *
 * Suelo por defecto B2: B1 (Exhibition) es intención temática, algo que no
 * se puede deducir de una lista; un mazo sin señales que lo suban se presenta
 * como compatible con B1/B2 y mínimo B2.
 *
 * Es una estimación por límites, no un veredicto oficial: los brackets
 * describen intención y experiencia de partida.
 */

export interface BracketInput {
  cards: Pick<CardInfo, 'name' | 'oracleText'>[];
  /** Hueco para Commander Spellbook (siguiente corte): combos de 2 cartas. */
  twoCardCombos?: number;
}

export interface GameChangerFound {
  name: string;
  category: GameChangerCategory;
}

export interface BracketResult {
  /** Bracket mínimo compatible (2-5; ver suelo B2 arriba). */
  minBracket: number;
  bracketName: string;
  gameChangers: GameChangerFound[];
  fastManaCount: number;
  extraTurns: string[];
  massLandDenial: string[];
  /** MLD dudosa: se avisa pero no sube el bracket. */
  massLandDenialDoubtful: string[];
  /** Motivos en español de por qué no puede bajar de minBracket. */
  reasons: string[];
  /** Qué tendría que cambiar para bajar un bracket. */
  lowerHints: string[];
}

export const BRACKET_NAMES: Record<number, string> = {
  1: 'Exhibition',
  2: 'Battlecruiser',
  3: 'Clash',
  4: 'High-Power',
  5: 'Unlimited',
};

const EXTRA_TURN_SET = new Set(EXTRA_TURN_CARDS.map(normalizeCardName));
const MLD_CERTAIN_SET = new Set(MASS_LAND_DENIAL_CERTAIN.map(normalizeCardName));
const MLD_DOUBTFUL_SET = new Set(MASS_LAND_DENIAL_DOUBTFUL.map(normalizeCardName));

const EXTRA_TURN_PATTERN =
  /\b(take|takes) an extra turn\b|extra turn after this one/i;
const MLD_PATTERN =
  /destroy all lands|exile all lands|each player sacrifices (all|half|a number of) lands|return all lands to their owners/i;

export function analyzeBracket(input: BracketInput): BracketResult {
  const gameChangers: GameChangerFound[] = [];
  const extraTurns: string[] = [];
  const massLandDenial: string[] = [];
  const massLandDenialDoubtful: string[] = [];
  const seen = new Set<string>();

  for (const card of input.cards) {
    const key = normalizeCardName(card.name);
    if (seen.has(key)) continue;
    seen.add(key);
    // Nombre de la cara frontal para cartas dobles "A // B".
    const frontKey = normalizeCardName(card.name.split(' // ')[0]);

    const category =
      GAME_CHANGER_BY_NAME.get(key) ?? GAME_CHANGER_BY_NAME.get(frontKey);
    if (category) gameChangers.push({ name: card.name, category });

    if (
      EXTRA_TURN_SET.has(key) ||
      EXTRA_TURN_SET.has(frontKey) ||
      EXTRA_TURN_PATTERN.test(card.oracleText)
    ) {
      extraTurns.push(card.name);
    }

    if (MLD_CERTAIN_SET.has(key) || MLD_CERTAIN_SET.has(frontKey)) {
      massLandDenial.push(card.name);
    } else if (
      MLD_DOUBTFUL_SET.has(key) ||
      MLD_DOUBTFUL_SET.has(frontKey) ||
      MLD_PATTERN.test(card.oracleText)
    ) {
      massLandDenialDoubtful.push(card.name);
    }
  }

  const fastManaCount = gameChangers.filter(
    (gc) => gc.category === 'Permanent Fast Mana',
  ).length;
  const gcCount = gameChangers.length;
  const twoCardCombos = input.twoCardCombos ?? 0;

  const reasons: string[] = [];
  const lowerHints: string[] = [];
  let minBracket = 2;

  if (gcCount > 0) {
    minBracket = Math.max(minBracket, 3);
    reasons.push(
      `Lleva ${gcCount} Game Changer${gcCount === 1 ? '' : 's'} (${gameChangers
        .map((gc) => gc.name)
        .join(', ')}); los Brackets 1 y 2 no permiten ninguno.`,
    );
  }
  if (gcCount > 3) {
    minBracket = Math.max(minBracket, 4);
    reasons.push(
      `Supera los 3 Game Changers del Bracket 3 (lleva ${gcCount}).`,
    );
    lowerHints.push(
      `Para bajar a Bracket 3: quita ${gcCount - 3} Game Changer(s) hasta quedarte en 3.`,
    );
  }
  if (fastManaCount > 0) {
    minBracket = Math.max(minBracket, 4);
    reasons.push(
      `Lleva ${fastManaCount} Game Changer(s) de maná rápido permanente; el Bracket 3 no permite ninguno.`,
    );
    lowerHints.push(
      'Para bajar a Bracket 3: quita todo el maná rápido permanente de la lista de Game Changers.',
    );
  }
  if (gcCount > 6 || fastManaCount > 3) {
    minBracket = 5;
    reasons.push(
      gcCount > 6
        ? `Supera los 6 Game Changers del Bracket 4 (lleva ${gcCount}).`
        : `Supera los 3 de maná rápido permanente del Bracket 4 (lleva ${fastManaCount}).`,
    );
    lowerHints.push(
      'Para bajar a Bracket 4: máximo 6 Game Changers y máximo 3 de maná rápido permanente.',
    );
  }
  if (extraTurns.length > 1) {
    minBracket = Math.max(minBracket, 4);
    reasons.push(
      `Lleva ${extraTurns.length} cartas de turno extra (${extraTurns.join(', ')}); los Brackets 1-3 permiten como máximo una.`,
    );
    lowerHints.push(
      'Para bajar de Bracket 4: deja como máximo una carta de turno extra.',
    );
  }
  if (twoCardCombos > 0) {
    minBracket = Math.max(minBracket, 4);
    reasons.push(
      `Contiene ${twoCardCombos} combo(s) de dos cartas; los Brackets 1-3 no los permiten.`,
    );
  }
  if (massLandDenial.length > 0) {
    minBracket = 5;
    reasons.push(
      `Lleva mass land denial (${massLandDenial.join(', ')}), solo permitido en Bracket 5.`,
    );
    lowerHints.push(
      'Para bajar de Bracket 5: quita las cartas de mass land denial.',
    );
  }

  if (reasons.length === 0) {
    reasons.push(
      'Sin Game Changers, sin mass land denial y con como máximo un turno extra: compatible con Brackets 1-2. Se muestra B2 como suelo porque B1 depende de la intención temática, no de la lista.',
    );
  }
  if (minBracket === 3 && lowerHints.length === 0) {
    lowerHints.push(
      'Para bajar a Bracket 2: quita todos los Game Changers.',
    );
  }

  return {
    minBracket,
    bracketName: BRACKET_NAMES[minBracket],
    gameChangers,
    fastManaCount,
    extraTurns,
    massLandDenial,
    massLandDenialDoubtful,
    reasons,
    lowerHints,
  };
}
