import { describe, expect, it } from 'vitest';
import { parseCombosResponse } from './combos';

// Fixture recortada de la respuesta real de find-my-combos (2026-12-27)
// para Thassa's Oracle + Demonic Consultation + Sol Ring, más una
// variante duplicada y un combo de 3 cartas para probar dedupe/clasificación.
const FIXTURE = {
  results: {
    included: [
      {
        id: '742-1295',
        uses: [
          { card: { name: 'Demonic Consultation' } },
          { card: { name: "Thassa's Oracle" } },
        ],
        produces: [
          { feature: { name: 'Exile your library' } },
          { feature: { name: 'Win the game' } },
        ],
        description: 'Cast Demonic Consultation…',
        manaNeeded: '{U}{U}{B}',
      },
      {
        // Variante con las mismas piezas: debe deduplicarse.
        id: '742-1295-variant',
        uses: [
          { card: { name: "Thassa's Oracle" } },
          { card: { name: 'Demonic Consultation' } },
        ],
        produces: [{ feature: { name: 'Win the game' } }],
        description: 'Variante.',
        manaNeeded: '{U}{U}{B}',
      },
      {
        id: 'a-b-c',
        uses: [
          { card: { name: 'Sol Ring' } },
          { card: { name: "Thassa's Oracle" } },
          { card: { name: 'Demonic Consultation' } },
        ],
        produces: [{ feature: { name: 'Infinite mana' } }],
        description: '',
        manaNeeded: '',
      },
    ],
    almostIncluded: [
      {
        id: '1295-3093',
        uses: [
          { card: { name: 'Tainted Pact' } },
          { card: { name: "Thassa's Oracle" } },
        ],
        produces: [{ feature: { name: 'Win the game' } }],
        description: '',
        manaNeeded: '{1}{U}{U}{B}',
      },
      {
        // Faltan 2 piezas: no debe contar como casi-combo.
        id: 'x-y-z',
        uses: [
          { card: { name: 'Hullbreaker Horror' } },
          { card: { name: 'Mox Amber' } },
          { card: { name: 'Sol Ring' } },
        ],
        produces: [{ feature: { name: 'Infinite mana' } }],
        description: '',
        manaNeeded: '',
      },
    ],
  },
};

const DECK = ["Thassa's Oracle", 'Demonic Consultation', 'Sol Ring'];

describe('parseCombosResponse', () => {
  it('clasifica completos de 2 y de 3+, deduplicando variantes', () => {
    const combos = parseCombosResponse(FIXTURE, DECK);
    expect(combos.twoCard).toHaveLength(1);
    expect(combos.twoCard[0].pieces).toContain("Thassa's Oracle");
    expect(combos.twoCard[0].produces).toContain('Win the game');
    expect(combos.threePlus).toHaveLength(1);
    expect(combos.total).toBe(2);
  });

  it('casi-combos: solo los que falta 1 pieza, fuera del total', () => {
    const combos = parseCombosResponse(FIXTURE, DECK);
    expect(combos.almost).toHaveLength(1);
    expect(combos.almost[0].missing).toEqual(['Tainted Pact']);
  });

  it('respuesta vacía o malformada no rompe', () => {
    expect(parseCombosResponse({}, DECK).total).toBe(0);
    expect(parseCombosResponse(null, DECK).almost).toEqual([]);
  });
});
