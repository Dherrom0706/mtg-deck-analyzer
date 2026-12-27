export interface DeckEntry {
  quantity: number;
  name: string;
  isCommander: boolean;
}

export interface ParsedDeck {
  commanders: DeckEntry[];
  mainboard: DeckEntry[];
  /** Cartas en sideboard/maybeboard, ignoradas en el análisis. */
  ignoredCount: number;
  /** Líneas que no se pudieron interpretar. */
  unparsedLines: string[];
}

export interface CardInfo {
  name: string;
  colorIdentity: string[];
  typeLine: string;
  oracleText: string;
  /** Valor de maná (cmc en Scryfall); puede faltar en caché antigua. */
  manaValue?: number;
  keywords?: string[];
  power?: string;
  toughness?: string;
  imageArtCrop?: string;
  imageNormal?: string;
  artist?: string;
}
