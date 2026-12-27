import { describe, expect, it } from 'vitest';
import {
  deckToText,
  mapArchidektDeck,
  mapMoxfieldDeck,
  parseDeckUrl,
} from './importers';

describe('parseDeckUrl', () => {
  it('reconoce Archidekt con y sin slug', () => {
    expect(parseDeckUrl('https://archidekt.com/decks/29504010/ezio')).toEqual({
      source: 'archidekt',
      id: '29504010',
    });
    expect(parseDeckUrl('archidekt.com/decks/123')).toEqual({
      source: 'archidekt',
      id: '123',
    });
  });

  it('reconoce Moxfield', () => {
    expect(
      parseDeckUrl('https://www.moxfield.com/decks/AbC-123_xYz'),
    ).toEqual({ source: 'moxfield', id: 'AbC-123_xYz' });
  });

  it('rechaza otros enlaces y texto suelto', () => {
    expect(parseDeckUrl('https://example.com/decks/1')).toBeNull();
    expect(parseDeckUrl('1 Sol Ring')).toBeNull();
    expect(parseDeckUrl('')).toBeNull();
  });
});

// Fixture recortada de la respuesta real de Archidekt (mazo 29504010).
const ARCHIDEKT_FIXTURE = {
  name: 'Ezio nuevo arreglado',
  cards: [
    {
      quantity: 1,
      categories: ['Commander'],
      card: { oracleCard: { name: 'Ezio Auditore da Firenze' } },
    },
    {
      quantity: 1,
      categories: ['Ramp'],
      card: { oracleCard: { name: 'Sol Ring' } },
    },
    {
      quantity: 10,
      categories: ['Land'],
      card: { oracleCard: { name: 'Forest' } },
    },
    {
      quantity: 1,
      categories: ['Maybeboard'],
      card: { oracleCard: { name: 'Counterspell' } },
    },
  ],
};

describe('mapArchidektDeck', () => {
  it('separa comandante, mainboard e ignoradas', () => {
    const imported = mapArchidektDeck(ARCHIDEKT_FIXTURE);
    expect(imported.name).toBe('Ezio nuevo arreglado');
    expect(imported.deck.commanders).toEqual([
      { quantity: 1, name: 'Ezio Auditore da Firenze', isCommander: true },
    ]);
    expect(imported.deck.mainboard).toContainEqual({
      quantity: 10,
      name: 'Forest',
      isCommander: false,
    });
    expect(imported.deck.ignoredCount).toBe(1);
  });
});

// Fixture según la estructura típica (no oficial) de Moxfield v3.
const MOXFIELD_FIXTURE = {
  name: 'Mi mazo',
  boards: {
    commanders: {
      cards: {
        aaa: { quantity: 1, card: { name: 'Atraxa, Praetors\' Voice' } },
      },
    },
    mainboard: {
      cards: {
        bbb: { quantity: 1, card: { name: 'Sol Ring' } },
        ccc: { quantity: 1, card: { name: 'Sol Ring' } },
        ddd: { quantity: 5, card: { name: 'Island' } },
      },
    },
    sideboard: {
      cards: { eee: { quantity: 1, card: { name: 'Negate' } } },
    },
  },
};

describe('mapMoxfieldDeck', () => {
  it('mapea boards y agrega duplicados', () => {
    const imported = mapMoxfieldDeck(MOXFIELD_FIXTURE);
    expect(imported.deck.commanders[0].name).toBe("Atraxa, Praetors' Voice");
    expect(imported.deck.mainboard).toContainEqual({
      quantity: 2,
      name: 'Sol Ring',
      isCommander: false,
    });
    expect(imported.deck.ignoredCount).toBe(1);
  });

  it('lanza error claro si el formato no es el esperado', () => {
    expect(() => mapMoxfieldDeck({})).toThrow(/Moxfield/);
  });
});

describe('deckToText', () => {
  it('serializa con secciones Commander/Mainboard', () => {
    const text = deckToText(mapArchidektDeck(ARCHIDEKT_FIXTURE).deck);
    expect(text).toContain('Commander\n1 Ezio Auditore da Firenze');
    expect(text).toContain('10 Forest');
  });
});
