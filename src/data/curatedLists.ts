/**
 * Listas curadas pequeñas para turnos extra y mass land denial (MLD).
 * Wizards no publica una lista oficial de MLD, así que esto es criterio
 * propio: cartas claras en `certain`, cartas dependientes del contexto en
 * `doubtful` (se muestran como «revisar» y no suben el bracket por sí solas).
 * El motor además aplica patrones sobre el texto oracle; lo detectado solo
 * por patrón se marca como dudoso.
 */

export const EXTRA_TURN_CARDS: string[] = [
  'Time Warp',
  'Temporal Manipulation',
  'Capture of Jingzhou',
  'Time Stretch',
  'Beacon of Tomorrows',
  'Walk the Aeons',
  'Temporal Mastery',
  'Nexus of Fate',
  "Karn's Temporal Sundering",
  'Temporal Trespass',
  'Expropriate',
  "Alrund's Epiphany",
  'Time Sieve',
  'Sage of Hours',
  'Lighthouse Chronologist',
  "Magistrate's Scepter",
  "Gonti's Aether Heart",
  'Medomai the Ageless',
  'Seedtime',
  'Notorious Throng',
  'Wanderwine Prophets',
  'Part the Waterveil',
  'Rise of the Eldrazi',
];

export const MASS_LAND_DENIAL_CERTAIN: string[] = [
  'Armageddon',
  'Ravages of War',
  'Catastrophe',
  'Jokulhaups',
  'Obliterate',
  'Decree of Annihilation',
  'Wildfire',
  'Burning of Xinye',
  'Devastation',
  'Impending Disaster',
  'Boom // Bust',
  'Thoughts of Ruin',
  'Destructive Force',
  'Devastating Dreams',
  'Epicenter',
  'Global Ruin',
  'Fall of the Thran',
  'Upheaval',
  'Worldslayer',
  'Sunder',
];

export const MASS_LAND_DENIAL_DOUBTFUL: string[] = [
  // Destruyen tierras pero las reemplazan o dependen de la mesa:
  'Wave of Vitriol',
  'From the Ashes',
  'Natural Balance',
  'Balancing Act',
  'Restore Balance',
  'Cataclysm',
  'Keldon Firebombers',
  // Bloqueo de maná sin destruir tierras (denial, no removal):
  'Winter Orb',
  'Static Orb',
  'Rising Waters',
  'Stasis',
  'Land Equilibrium',
  'Mana Vortex',
  'Tangle Wire',
  'Smoke',
];
