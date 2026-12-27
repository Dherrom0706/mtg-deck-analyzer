import { describe, expect, it } from 'vitest';
import { parseDecklist, totalCards } from './parser';

describe('parseDecklist', () => {
  it('parsea cantidades con y sin x, y sufijos de set', () => {
    const deck = parseDecklist(
      ['1 Sol Ring', '1x Arcane Signet', '1 Farewell (NEO) 13', '10 Forest'].join('\n'),
    );
    expect(deck.mainboard).toEqual([
      { quantity: 1, name: 'Sol Ring', isCommander: false },
      { quantity: 1, name: 'Arcane Signet', isCommander: false },
      { quantity: 1, name: 'Farewell', isCommander: false },
      { quantity: 10, name: 'Forest', isCommander: false },
    ]);
    expect(totalCards(deck)).toBe(13);
  });

  it('detecta comandante por sección y por *CMDR*', () => {
    const bySection = parseDecklist(
      ['Commander', '1 Ezio Auditore da Firenze', '', 'Mainboard', '1 Sol Ring'].join('\n'),
    );
    expect(bySection.commanders.map((c) => c.name)).toEqual([
      'Ezio Auditore da Firenze',
    ]);
    expect(bySection.mainboard.map((c) => c.name)).toEqual(['Sol Ring']);

    const byMarker = parseDecklist(
      ['1 Atraxa, Praetors\' Voice *CMDR*', '1 Sol Ring'].join('\n'),
    );
    expect(byMarker.commanders.map((c) => c.name)).toEqual([
      "Atraxa, Praetors' Voice",
    ]);
  });

  it('ignora sideboard y maybeboard contándolos', () => {
    const deck = parseDecklist(
      [
        '1 Sol Ring',
        'Sideboard',
        '1 Grafdigger\'s Cage',
        'Maybeboard',
        '2 Negate',
      ].join('\n'),
    );
    expect(deck.mainboard.map((c) => c.name)).toEqual(['Sol Ring']);
    expect(deck.ignoredCount).toBe(3);
  });

  it('agrega duplicados y recoge líneas no interpretables', () => {
    const deck = parseDecklist(['5 Forest', '5 Forest', 'esto no es una carta'].join('\n'));
    expect(deck.mainboard).toEqual([
      { quantity: 10, name: 'Forest', isCommander: false },
    ]);
    expect(deck.unparsedLines).toEqual(['esto no es una carta']);
  });
});
