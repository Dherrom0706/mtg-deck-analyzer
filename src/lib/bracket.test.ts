import { describe, expect, it } from 'vitest';
import { analyzeBracket } from './bracket';
import { GAME_CHANGERS } from '../data/gameChangers';

const card = (name: string, oracleText = '') => ({ name, oracleText });

describe('datos de Game Changers', () => {
  it('la lista del 14-dic-2026 tiene 59 cartas, 12 de maná rápido', () => {
    const all = Object.values(GAME_CHANGERS).flat();
    expect(all).toHaveLength(59);
    expect(new Set(all).size).toBe(59);
    expect(GAME_CHANGERS['Permanent Fast Mana']).toHaveLength(12);
  });
});

describe('analyzeBracket', () => {
  it('sin Game Changers: mínimo B2 (compatible B1/B2)', () => {
    const result = analyzeBracket({
      cards: [card('Sol Ring'), card('Arcane Signet'), card('Forest')],
    });
    expect(result.minBracket).toBe(2);
    expect(result.gameChangers).toHaveLength(0);
  });

  it('2 Game Changers sin maná rápido: B3', () => {
    const result = analyzeBracket({
      cards: [card('Farewell'), card('Crop Rotation'), card('Sol Ring')],
    });
    expect(result.minBracket).toBe(3);
    expect(result.fastManaCount).toBe(0);
    expect(result.reasons.join(' ')).toContain('Farewell');
  });

  it('1 Game Changer de maná rápido permanente: B4', () => {
    const result = analyzeBracket({
      cards: [card('Mana Vault'), card('Sol Ring')],
    });
    expect(result.minBracket).toBe(4);
    expect(result.fastManaCount).toBe(1);
  });

  it('4 Game Changers sin maná rápido: B4; 7: B5', () => {
    const four = analyzeBracket({
      cards: [
        card('Farewell'),
        card('Crop Rotation'),
        card('Rhystic Study'),
        card('Cyclonic Rift'),
      ],
    });
    expect(four.minBracket).toBe(4);

    const seven = analyzeBracket({
      cards: [
        card('Farewell'),
        card('Crop Rotation'),
        card('Rhystic Study'),
        card('Cyclonic Rift'),
        card('Demonic Tutor'),
        card('Force of Will'),
        card('The One Ring'),
      ],
    });
    expect(seven.minBracket).toBe(5);
  });

  it('mass land denial segura: B5; dudosa solo avisa', () => {
    const certain = analyzeBracket({
      cards: [card('Armageddon', 'Destroy all lands.')],
    });
    expect(certain.minBracket).toBe(5);
    expect(certain.massLandDenial).toEqual(['Armageddon']);

    const doubtful = analyzeBracket({ cards: [card('Wave of Vitriol')] });
    expect(doubtful.minBracket).toBe(2);
    expect(doubtful.massLandDenialDoubtful).toEqual(['Wave of Vitriol']);
  });

  it('un turno extra cabe en B2; dos suben a B4', () => {
    const one = analyzeBracket({
      cards: [card('Time Warp', 'Target player takes an extra turn after this one.')],
    });
    expect(one.minBracket).toBe(2);

    const two = analyzeBracket({
      cards: [card('Time Warp'), card('Temporal Mastery')],
    });
    expect(two.minBracket).toBe(4);
    expect(two.extraTurns).toHaveLength(2);
  });

  it('combo de dos cartas (hueco Spellbook): mínimo B4', () => {
    const result = analyzeBracket({
      cards: [card('Sol Ring')],
      twoCardCombos: 1,
    });
    expect(result.minBracket).toBe(4);
  });
});
