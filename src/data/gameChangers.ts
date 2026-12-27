/**
 * Lista oficial de Game Changers de Commander.
 *
 * Versión: actualización del Commander Format Panel del 14 de diciembre de 2026
 * (59 cartas; entraron 10 y salieron Biorhythm, Coalition Victory,
 * Consecrated Sphinx y Panoptic Mirror).
 *
 * Fuente principal: página oficial de formato Commander de Wizards of the
 * Coast, https://magic.wizards.com/en/formats/commander (confirma las cinco
 * categorías y los límites por bracket; el listado carta a carta se sirve de
 * forma interactiva y no se pudo extraer como texto).
 * Listado carta a carta contrastado el 2026-12-27 con dos fuentes secundarias
 * coincidentes que reproducen la lista oficial por categorías:
 *  - https://tappeddecks.com/blog/commander-game-changers-list-2026
 *  - https://gridtabs.com/new-bracket-system-mtg
 * Pendiente: re-verificar contra el anuncio oficial en el siguiente check-in
 * del panel (8 de marzo de 2027) y actualizar GAME_CHANGERS_VERSION.
 */

export const GAME_CHANGERS_VERSION = '2026-12-14';
export const GAME_CHANGERS_SOURCE =
  'https://magic.wizards.com/en/formats/commander';

export type GameChangerCategory =
  | 'Disruption'
  | 'Tutors'
  | 'Resource Advantage'
  | 'Permanent Fast Mana'
  | 'Combo Pieces';

export const GAME_CHANGERS: Record<GameChangerCategory, string[]> = {
  Disruption: [
    'Aura Shards',
    'Braids, Cabal Minion',
    'Cyclonic Rift',
    'Drannith Magistrate',
    'Farewell',
    'Fierce Guardianship',
    'Force of Will',
    'Glacial Chasm',
    'Grand Arbiter Augustin IV',
    'Humility',
    'Narset, Parter of Veils',
    'Notion Thief',
    'Opposition Agent',
    'Orcish Bowmasters',
    'Teferi\'s Protection',
    'Tergrid, God of Fright',
    'The Tabernacle at Pendrell Vale',
  ],
  Tutors: [
    'Crop Rotation',
    'Demonic Consultation',
    'Demonic Tutor',
    'Enlightened Tutor',
    'Entomb',
    'Gamble',
    'Gifts Ungiven',
    'Imperial Seal',
    'Intuition',
    'Mystical Tutor',
    'Natural Order',
    'Survival of the Fittest',
    'Tainted Pact',
    'Vampiric Tutor',
    'Worldly Tutor',
  ],
  'Resource Advantage': [
    'Bolas\'s Citadel',
    'Field of the Dead',
    'Griselbrand',
    'Jeska\'s Will',
    'Mana Drain',
    'Necropotence',
    'Rhystic Study',
    'Seedborn Muse',
    'Smothering Tithe',
    'Sylvan Primordial',
    'The One Ring',
  ],
  'Permanent Fast Mana': [
    'Ancient Tomb',
    'Chrome Mox',
    'Gaea\'s Cradle',
    'Gemstone Caverns',
    'Grim Monolith',
    'Lion\'s Eye Diamond',
    'Mana Vault',
    'Mishra\'s Workshop',
    'Mox Amber',
    'Mox Diamond',
    'Mox Opal',
    'Serra\'s Sanctum',
  ],
  'Combo Pieces': [
    'Ad Nauseam',
    'Displacer Kitten',
    'Thassa\'s Oracle',
    'Underworld Breach',
  ],
};

/** Nombre normalizado -> categoría. */
export const GAME_CHANGER_BY_NAME: ReadonlyMap<string, GameChangerCategory> =
  new Map(
    (Object.entries(GAME_CHANGERS) as [GameChangerCategory, string[]][]).flatMap(
      ([category, names]) =>
        names.map((name) => [normalizeCardName(name), category] as const),
    ),
  );

export function normalizeCardName(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/\s+/g, ' ');
}
