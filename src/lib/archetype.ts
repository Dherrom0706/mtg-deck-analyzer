import type { CardInfo } from './types';

/**
 * Motor de arquetipo probable: puntuación por composición del mazo.
 *
 * No vende certezas: cada arquetipo lleva puntuación (0-100), confianza
 * (alta/media/baja) y evidencias (conteos y cartas que lo justifican).
 * Umbrales pensados para un mazo de Commander de 100 cartas, evitando
 * falsos positivos obvios: 4 criaturas de un tipo no hacen un tribal, y
 * llevar el removal normal no hace un mazo de control.
 */

export interface DeckCard extends CardInfo {
  quantity?: number;
}

export interface ComboSummary {
  twoCard: number;
  threePlus: number;
  total: number;
}

export interface ArchetypeInput {
  cards: DeckCard[];
  commanders?: CardInfo[];
  /** null/undefined si los combos no se pudieron comprobar. */
  combos?: ComboSummary | null;
}

export type Confidence = 'alta' | 'media' | 'baja';

/** «1 carta» / «2 cartas»: singular y plural correctos en evidencias. */
export function plural(n: number, singular: string, pluralForm: string): string {
  return `${n} ${n === 1 ? singular : pluralForm}`;
}

export interface ArchetypeGuess {
  id: string;
  /** Etiqueta en español. */
  label: string;
  /** 0-100. */
  score: number;
  confidence: Confidence;
  /** Evidencias legibles en español (conteos). */
  evidence: string[];
  /** Cartas que justifican la etiqueta (nombres en inglés, máx. 6). */
  cards: string[];
}

export interface ArchetypeResult {
  /** 0-3 arquetipos probables, ordenados por puntuación. */
  archetypes: ArchetypeGuess[];
  /** true si el primero supera el umbral de confianza media. */
  hasDominant: boolean;
}

/** Señales de composición reutilizadas por el plan de victoria. */
export interface DeckSignals {
  totalCards: number;
  creatures: DeckCard[];
  creatureCount: number;
  lands: number;
  instantsSorceries: number;
  artifacts: number;
  enchantments: number;
  equipmentAuras: number;
  legendaries: number;
  bigCreatures: DeckCard[];
  tokenMakers: DeckCard[];
  sacrificeOutlets: DeckCard[];
  deathTriggers: DeckCard[];
  drainCards: DeckCard[];
  reanimators: DeckCard[];
  spellPayoffs: DeckCard[];
  landfallCards: DeckCard[];
  counterCards: DeckCard[];
  blinkCards: DeckCard[];
  wheelCards: DeckCard[];
  lifegainCards: DeckCard[];
  millCards: DeckCard[];
  burnCards: DeckCard[];
  counterspells: DeckCard[];
  removal: DeckCard[];
  rampCards: DeckCard[];
  anthems: DeckCard[];
  altWinCards: DeckCard[];
  planeswalkers: number;
  tribal: { type: string; count: number; share: number; lords: DeckCard[]; cards: DeckCard[] } | null;
}

const qty = (c: DeckCard) => Math.max(1, c.quantity ?? 1);
/** Cantidad con tope: 30 Forest no deben inflar ninguna señal. */
const cappedQty = (c: DeckCard) => Math.min(qty(c), 8);
const oracle = (c: CardInfo) => c.oracleText.toLowerCase();
const isType = (c: CardInfo, t: string) =>
  c.typeLine.toLowerCase().includes(t.toLowerCase());

export function subtypesOf(card: CardInfo): string[] {
  const parts = card.typeLine.split('—');
  if (parts.length < 2) return [];
  return parts[1]
    .split('//')[0]
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

function matching(cards: DeckCard[], pattern: RegExp): DeckCard[] {
  return cards.filter((c) => pattern.test(oracle(c)));
}

const TRIBAL_LABELS: Record<string, string> = {
  Elf: 'elfos', Assassin: 'asesinos', Dragon: 'dragones', Zombie: 'zombis',
  Goblin: 'goblins', Merfolk: 'tritones', Vampire: 'vampiros',
  Angel: 'ángeles', Demon: 'demonios', Human: 'humanos',
  Warrior: 'guerreros', Wizard: 'magos', Cleric: 'clérigos',
  Knight: 'caballeros', Soldier: 'soldados', Cat: 'gatos', Dog: 'perros',
  Dinosaur: 'dinosaurios', Pirate: 'piratas', Rogue: 'pícaros',
  Sliver: 'fragmentados', Eldrazi: 'eldrazi', Spirit: 'espíritus',
  Faerie: 'hadas', Treefolk: 'treefolk', Rat: 'ratas', Bird: 'aves',
  Snake: 'serpientes', Spider: 'arañas', Beast: 'bestias',
  Elemental: 'elementales', Horror: 'horrores', Shaman: 'chamanes',
  Druid: 'druidas', Berserker: 'berserkers', Monk: 'monjes',
  Ninja: 'ninjas', Samurai: 'samuráis', Squirrel: 'ardillas',
  Frog: 'ranas', Rabbit: 'conejos', Mouse: 'ratones', Otter: 'nutrias',
  Lizard: 'lagartos', Insect: 'insectos', Plant: 'plantas',
  Fungus: 'hongos', Skeleton: 'esqueletos', Golem: 'gólems',
  Construct: 'constructos', Myr: 'myr', Ally: 'aliados',
  Barbarian: 'bárbaros', Bear: 'osos', Wolf: 'lobos', Hydra: 'hidras',
  Sphinx: 'esfinges', Giant: 'gigantes', Troll: 'troles', Orc: 'orcos',
  Dwarf: 'enanos', Halfling: 'medianos', Kithkin: 'kithkin',
  Minotaur: 'minotauros', Centaur: 'centauros', Werewolf: 'hombres lobo',
  Ape: 'simios', Boar: 'jabalíes', Crab: 'cangrejos', Fish: 'peces',
  Jellyfish: 'medusas', Kraken: 'krakens', Leviathan: 'leviatanes',
  Octopus: 'pulpos', Serpent: 'serpientes marinas', Turtle: 'tortugas',
  Whale: 'ballenas', Bat: 'murciélagos', Imp: 'diablillos',
  Devil: 'diablos', Gargoyle: 'gárgolas', Griffin: 'grifos',
  Pegasus: 'pegasos', Unicorn: 'unicornios', Phoenix: 'fénix',
  Viashino: 'viashino', Vedalken: 'vedalken', Kor: 'kor',
  Aetherborn: 'nacidos del éter', Thrull: 'thrulls', Saproling: 'saprolines',
};

export function computeSignals(cards: DeckCard[]): DeckSignals {
  const creatures = cards.filter((c) => isType(c, 'Creature'));
  const creatureCount = creatures.reduce((n, c) => n + cappedQty(c), 0);

  // Tipo de criatura dominante (con cantidades, tope por carta).
  const typeCounts = new Map<string, { count: number; cards: DeckCard[] }>();
  for (const creature of creatures) {
    for (const subtype of subtypesOf(creature)) {
      const entry = typeCounts.get(subtype) ?? { count: 0, cards: [] };
      entry.count += cappedQty(creature);
      entry.cards.push(creature);
      typeCounts.set(subtype, entry);
    }
  }
  let tribal: DeckSignals['tribal'] = null;
  for (const [type, entry] of typeCounts) {
    const share = creatureCount > 0 ? entry.count / creatureCount : 0;
    // Umbral anti-falso-positivo: hacen falta masa y proporción.
    if (entry.count < 8 || (share < 0.3 && entry.count < 14)) continue;
    const plural = `${type.toLowerCase()}s`;
    const lords = cards.filter((c) => {
      const text = oracle(c);
      return (
        (text.includes(plural) || text.includes(type.toLowerCase())) &&
        /(you control|get \+|gets \+|have |has |creatures? you control)/.test(text) &&
        !entry.cards.includes(c)
      );
    });
    // Human es el subtipo por defecto de medio Commander: solo cuenta
    // como tribal si hay payoffs que mencionen humanos.
    if (type === 'Human' && lords.length === 0) continue;
    if (!tribal || entry.count > tribal.count) {
      tribal = { type, count: entry.count, share, lords, cards: entry.cards };
    }
  }

  return {
    totalCards: cards.reduce((n, c) => n + qty(c), 0),
    creatures,
    creatureCount,
    lands: cards.filter((c) => isType(c, 'Land')).reduce((n, c) => n + qty(c), 0),
    instantsSorceries: cards
      .filter((c) => isType(c, 'Instant') || isType(c, 'Sorcery'))
      .reduce((n, c) => n + cappedQty(c), 0),
    artifacts: cards.filter((c) => isType(c, 'Artifact')).reduce((n, c) => n + cappedQty(c), 0),
    enchantments: cards.filter((c) => isType(c, 'Enchantment')).reduce((n, c) => n + cappedQty(c), 0),
    equipmentAuras: cards
      .filter((c) => subtypesOf(c).includes('Equipment') || subtypesOf(c).includes('Aura'))
      .reduce((n, c) => n + cappedQty(c), 0),
    legendaries: cards
      .filter((c) => isType(c, 'Legendary') && !isType(c, 'Land'))
      .reduce((n, c) => n + cappedQty(c), 0),
    bigCreatures: creatures.filter((c) => (c.manaValue ?? 0) >= 6),
    tokenMakers: matching(cards, /create (a|an|one|two|three|x|\d+)[^.]*token/),
    sacrificeOutlets: matching(cards, /sacrifice (a|another|an) (creature|permanent|artifact)/),
    deathTriggers: matching(cards, /whenever (a|another|one or more) creatures? (you control )?dies|whenever a creature dies/),
    drainCards: matching(cards, /each opponent loses \d+ life|target opponent loses \d+ life|opponents lose \d+ life/),
    reanimators: matching(
      cards,
      /return target creature card from (your|a|the|target player's) graveyard to the battlefield|put target creature card from a graveyard onto the battlefield/,
    ),
    spellPayoffs: matching(
      cards,
      /whenever you cast an instant or sorcery|magecraft|prowess|whenever you cast a noncreature spell/,
    ),
    landfallCards: cards.filter(
      (c) =>
        (c.keywords ?? []).some((k) => k.toLowerCase() === 'landfall') ||
        /landfall|whenever a land (you control )?enters/.test(oracle(c)),
    ),
    counterCards: matching(cards, /\+1\/\+1 counters?|proliferate/),
    blinkCards: matching(
      cards,
      /exile (target|another target|up to one target)[^.]*creature[^.]*return (it|that card|them) to the battlefield/,
    ),
    wheelCards: matching(
      cards,
      /each player discards (their|his or her) hand|discard your hand, then draw|each player shuffles their hand/,
    ),
    lifegainCards: cards.filter(
      (c) =>
        /gain \d+ life|whenever you gain life|lifelink/.test(oracle(c)) ||
        (c.keywords ?? []).some((k) => k.toLowerCase() === 'lifelink'),
    ),
    millCards: matching(cards, /\bmills?\b|puts? the top \d+ cards? of (their|target player's|each opponent's) library into (their|his or her) graveyard/),
    burnCards: matching(cards, /deals? \d+ damage to (any target|target player|each opponent|target opponent)/),
    counterspells: matching(cards, /counter target (spell|activated|triggered)/),
    removal: matching(
      cards,
      /(destroy|exile) target (creature|permanent|artifact|enchantment|planeswalker)|deals? \d+ damage to target creature/,
    ),
    rampCards: cards.filter((c) =>
      /search your library for (a|up to \w+) (basic )?lands?[^.]*put (it|them|that card) onto the battlefield|add \{[wubrgc]\}/.test(
        oracle(c),
      ),
    ),
    anthems: matching(cards, /creatures you control get \+\d+\/\+\d+/),
    altWinCards: matching(cards, /you win the game/),
    planeswalkers: cards.filter((c) => isType(c, 'Planeswalker')).length,
    tribal,
  };
}

const clampScore = (n: number) => Math.max(0, Math.min(100, Math.round(n)));
const confidenceOf = (score: number): Confidence =>
  score >= 65 ? 'alta' : score >= 40 ? 'media' : 'baja';
const names = (cards: DeckCard[], max = 6) => cards.slice(0, max).map((c) => c.name);

function guess(
  id: string,
  label: string,
  score: number,
  evidence: string[],
  cards: DeckCard[],
): ArchetypeGuess {
  const clamped = clampScore(score);
  return {
    id,
    label,
    score: clamped,
    confidence: confidenceOf(clamped),
    evidence,
    cards: names(cards),
  };
}

export function analyzeArchetypes(input: ArchetypeInput): ArchetypeResult {
  const s = computeSignals(input.cards);
  const guesses: ArchetypeGuess[] = [];
  const commanderText = (input.commanders ?? []).map(oracle).join('\n');

  if (s.tribal) {
    const t = s.tribal;
    const label = TRIBAL_LABELS[t.type] ?? t.type.toLowerCase();
    guesses.push(
      guess(
        `tribal-${t.type.toLowerCase()}`,
        `Tribal de ${label}`,
        Math.min(58, t.count * 2.4) + t.share * 28 + Math.min(14, t.lords.length * 5),
        [
          `${t.count} criaturas de tipo ${t.type} (${Math.round(t.share * 100)} % de las criaturas)`,
          ...(t.lords.length > 0
            ? [`${plural(t.lords.length, 'carta', 'cartas')} que ${t.lords.length === 1 ? 'potencia' : 'potencian'} a ese tipo`]
            : []),
        ],
        [...t.lords, ...t.cards],
      ),
    );
  }

  if (s.legendaries >= 12) {
    guesses.push(
      guess('legendarias', 'Legendarias', Math.min(85, s.legendaries * 2.6), [
        `${plural(s.legendaries, 'carta legendaria', 'cartas legendarias')} (sin contar tierras)`,
      ], input.cards.filter((c) => isType(c, 'Legendary') && !isType(c, 'Land'))),
    );
  }

  if (s.tokenMakers.length >= 6) {
    guesses.push(
      guess('tokens', 'Tokens', s.tokenMakers.length * 6 + s.anthems.length * 4, [
        `${plural(s.tokenMakers.length, 'carta', 'cartas')} que ${s.tokenMakers.length === 1 ? 'crea' : 'crean'} tokens`,
        ...(s.anthems.length > 0 ? [`${plural(s.anthems.length, 'anthem', 'anthems')} para el ejército`] : []),
      ], s.tokenMakers),
    );
  }

  const aristocratSignals =
    s.sacrificeOutlets.length + s.deathTriggers.length + s.drainCards.length;
  if (s.sacrificeOutlets.length >= 3 && aristocratSignals >= 8) {
    guesses.push(
      guess(
        'aristocrats',
        'Aristocrats / sacrificio',
        aristocratSignals * 5 + s.tokenMakers.length * 2,
        [
          `${s.sacrificeOutlets.length} salidas de sacrificio`,
          `${s.deathTriggers.length} disparadores al morir criaturas`,
          `${s.drainCards.length} efectos de drenaje`,
        ],
        [...s.sacrificeOutlets, ...s.deathTriggers, ...s.drainCards],
      ),
    );
  }

  if (s.reanimators.length >= 3) {
    guesses.push(
      guess('reanimator', 'Reanimator / cementerio', 30 + s.reanimators.length * 10, [
        `${plural(s.reanimators.length, 'carta', 'cartas')} que ${s.reanimators.length === 1 ? 'devuelve' : 'devuelven'} criaturas del cementerio al campo`,
      ], s.reanimators),
    );
  }

  if (s.instantsSorceries >= 22) {
    guesses.push(
      guess(
        'spellslinger',
        'Spellslinger',
        (s.instantsSorceries - 14) * 2.4 + s.spellPayoffs.length * 6,
        [
          `${s.instantsSorceries} instantáneos y conjuros`,
          ...(s.spellPayoffs.length > 0
            ? [`${s.spellPayoffs.length} payoffs al lanzar hechizos`]
            : ['sin payoffs claros de spellslinger']),
        ],
        s.spellPayoffs.length > 0
          ? s.spellPayoffs
          : input.cards.filter((c) => isType(c, 'Instant') || isType(c, 'Sorcery')),
      ),
    );
  }

  if (s.artifacts >= 18) {
    guesses.push(
      guess('artefactos', 'Artefactos', (s.artifacts - 10) * 3, [
        `${s.artifacts} artefactos`,
      ], input.cards.filter((c) => isType(c, 'Artifact'))),
    );
  }

  if (s.enchantments >= 14) {
    guesses.push(
      guess('encantamientos', 'Encantamientos', (s.enchantments - 8) * 3.4, [
        `${s.enchantments} encantamientos`,
      ], input.cards.filter((c) => isType(c, 'Enchantment'))),
    );
  }

  if (s.landfallCards.length >= 4 || s.lands >= 42) {
    guesses.push(
      guess(
        'landfall',
        'Tierras / landfall',
        s.landfallCards.length * 9 + Math.max(0, s.lands - 36) * 3,
        [
          `${plural(s.landfallCards.length, 'carta', 'cartas')} con landfall o disparador de tierra`,
          `${s.lands} tierras`,
        ],
        s.landfallCards,
      ),
    );
  }

  if (s.counterCards.length >= 7) {
    guesses.push(
      guess('contadores', 'Contadores +1/+1', s.counterCards.length * 5.5, [
        `${plural(s.counterCards.length, 'carta', 'cartas')} que ${s.counterCards.length === 1 ? 'pone' : 'ponen'} contadores +1/+1 o ${s.counterCards.length === 1 ? 'prolifera' : 'proliferan'}`,
      ], s.counterCards),
    );
  }

  if (s.equipmentAuras >= 7) {
    guesses.push(
      guess(
        'voltron',
        'Voltron (equipos y auras)',
        s.equipmentAuras * 6 + (/equipped creature|enchanted creature/.test(commanderText) ? 12 : 0),
        [`${s.equipmentAuras} equipos y auras para cargar una criatura`],
        input.cards.filter(
          (c) => subtypesOf(c).includes('Equipment') || subtypesOf(c).includes('Aura'),
        ),
      ),
    );
  }

  if (s.blinkCards.length >= 4) {
    guesses.push(
      guess('blink', 'Blink / flicker', 25 + s.blinkCards.length * 9, [
        `${s.blinkCards.length} efectos de exiliar y devolver criaturas`,
      ], s.blinkCards),
    );
  }

  if (s.wheelCards.length >= 2) {
    guesses.push(
      guess('wheels', 'Robo y descarte (wheels)', 30 + s.wheelCards.length * 14, [
        `${s.wheelCards.length} efectos de rueda (descartar la mano y robar)`,
      ], s.wheelCards),
    );
  }

  if (s.lifegainCards.length >= 9) {
    guesses.push(
      guess('lifegain', 'Ganancia de vidas', s.lifegainCards.length * 4.2, [
        `${plural(s.lifegainCards.length, 'carta', 'cartas')} de ganar vidas o lifelink`,
      ], s.lifegainCards),
    );
  }

  if (s.millCards.length >= 5) {
    guesses.push(
      guess('mill', 'Mill', 25 + s.millCards.length * 8, [
        `${plural(s.millCards.length, 'carta', 'cartas')} que ${s.millCards.length === 1 ? 'muele' : 'muelen'} bibliotecas`,
      ], s.millCards),
    );
  }

  if (s.burnCards.length >= 7) {
    guesses.push(
      guess('burn', 'Burn / daño directo', s.burnCards.length * 5.5, [
        `${plural(s.burnCards.length, 'carta', 'cartas')} de daño directo a jugador o cualquier objetivo`,
      ], s.burnCards),
    );
  }

  // Control exige contramagia y pocas criaturas: el removal normal no basta.
  if (s.counterspells.length >= 5 && s.creatureCount <= 20) {
    guesses.push(
      guess(
        'control',
        'Control',
        30 + s.counterspells.length * 4 + Math.min(20, s.removal.length),
        [
          `${s.counterspells.length} contramagias`,
          `${s.removal.length} respuestas (removal)`,
          `solo ${s.creatureCount} criaturas`,
        ],
        [...s.counterspells, ...s.removal],
      ),
    );
  }

  if (s.rampCards.length >= 9 && s.bigCreatures.length >= 7) {
    guesses.push(
      guess(
        'battlecruiser',
        'Ramp y criaturas grandes',
        s.rampCards.length * 2.6 + s.bigCreatures.length * 3.4,
        [
          `${plural(s.rampCards.length, 'carta', 'cartas')} de ramp`,
          `${plural(s.bigCreatures.length, 'criatura', 'criaturas')} de coste 6 o más`,
        ],
        s.bigCreatures,
      ),
    );
  }

  if (input.combos && input.combos.total > 0) {
    guesses.push(
      guess(
        'combo',
        'Combo',
        input.combos.twoCard > 0 ? 88 : 62,
        [
          input.combos.twoCard > 0
            ? `${plural(input.combos.twoCard, 'combo completo', 'combos completos')} de 2 cartas`
            : `${plural(input.combos.threePlus, 'combo completo', 'combos completos')} de 3 o más cartas`,
        ],
        [],
      ),
    );
  }

  const archetypes = guesses
    .filter((g) => g.score >= 32)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);

  return {
    archetypes,
    hasDominant: archetypes.length > 0 && archetypes[0].score >= 40,
  };
}
