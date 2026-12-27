import { describe, expect, it } from 'vitest';
import { analyzeArchetypes, type DeckCard } from './archetype';
import { analyzeWinPlan } from './winplan';
import type { CardInfo } from './types';

function card(
  name: string,
  typeLine: string,
  oracleText = '',
  extra: Partial<CardInfo> = {},
): DeckCard {
  return { name, colorIdentity: [], typeLine, oracleText, ...extra };
}

function many(
  prefix: string,
  count: number,
  typeLine: string,
  oracleText = '',
  extra: Partial<CardInfo> = {},
): DeckCard[] {
  return Array.from({ length: count }, (_, i) =>
    card(`${prefix} ${i + 1}`, typeLine, oracleText, extra),
  );
}

const lands = (n: number) => many('Forest', n, 'Basic Land — Forest');
const fillerSpells = (n: number) =>
  many('Filler Spell', n, 'Sorcery', 'Draw a card.');

describe('analyzeArchetypes', () => {
  it('detecta tribal de elfos con lords', () => {
    const deck = [
      ...many('Elf Druid', 22, 'Creature — Elf Druid', 'Add {G}.'),
      card('Elvish Archdruid', 'Creature — Elf Druid', 'Other Elves you control get +1/+1.'),
      card('Imperious Perfect', 'Creature — Elf Warrior', 'Other Elves you control get +1/+1.'),
      ...lands(36),
      ...fillerSpells(10),
    ];
    const result = analyzeArchetypes({ cards: deck });
    expect(result.hasDominant).toBe(true);
    expect(result.archetypes[0].id).toBe('tribal-elf');
    expect(result.archetypes[0].label).toContain('elfos');
    expect(result.archetypes[0].confidence).toBe('alta');
    expect(result.archetypes[0].evidence.join(' ')).toContain('24');
  });

  it('detecta asesinos y legendarias estilo Ezio', () => {
    const ezio = card(
      'Ezio Auditore da Firenze',
      'Legendary Creature — Human Assassin',
      'Freerunning {2}{B}. Whenever Ezio deals combat damage to a player, you may pay {W}{U}{B}{R}{G}. If you do, that player loses the game if their life total is 10 or less.',
      { power: '2', toughness: '2' },
    );
    const deck = [
      ezio,
      ...many('Assassin', 16, 'Creature — Human Assassin', 'Deathtouch'),
      ...many('Legendary Hero', 14, 'Legendary Creature — Human Warrior'),
      ...many('Legendary Artifact', 4, 'Legendary Artifact'),
      ...lands(36),
      ...fillerSpells(12),
    ];
    const result = analyzeArchetypes({ cards: deck, commanders: [ezio] });
    const ids = result.archetypes.map((a) => a.id);
    expect(ids).toContain('tribal-assassin');
    expect(ids).toContain('legendarias');
    expect(result.archetypes[0].label).toContain('asesinos');
  });

  it('detecta aristocrats por sacrificio, muertes y drenaje', () => {
    const deck = [
      ...many('Sac Outlet', 5, 'Creature — Human Cleric', 'Sacrifice a creature: Scry 1.'),
      ...many('Death Payoff', 5, 'Enchantment', 'Whenever a creature you control dies, draw a card.'),
      ...many('Drain', 4, 'Creature — Vampire', 'Whenever a creature dies, each opponent loses 1 life and you gain 1 life.'),
      ...many('Token Maker', 6, 'Sorcery', 'Create two 1/1 white Soldier creature tokens.'),
      ...many('Random Creature', 10, 'Creature — Zombie'),
      ...lands(36),
    ];
    const result = analyzeArchetypes({ cards: deck });
    expect(result.archetypes.map((a) => a.id)).toContain('aristocrats');
  });

  it('detecta voltron por equipos y auras', () => {
    const deck = [
      ...many('Sword', 7, 'Artifact — Equipment', 'Equipped creature gets +2/+2.'),
      ...many('Aura', 4, 'Enchantment — Aura', 'Enchanted creature gets +2/+2.'),
      ...many('Knight', 12, 'Creature — Human Knight'),
      ...lands(36),
      ...fillerSpells(8),
    ];
    const result = analyzeArchetypes({ cards: deck });
    expect(result.archetypes.map((a) => a.id)).toContain('voltron');
  });

  it('detecta spellslinger con payoffs', () => {
    const deck = [
      ...many('Bolt', 14, 'Instant', 'Draw a card.'),
      ...many('Ritual', 14, 'Sorcery', 'Draw two cards.'),
      ...many('Mage', 5, 'Creature — Human Wizard', 'Magecraft — Whenever you cast an instant or sorcery spell, this creature gets +1/+1 until end of turn.'),
      ...lands(36),
    ];
    const result = analyzeArchetypes({ cards: deck });
    expect(result.archetypes[0].id).toBe('spellslinger');
  });

  it('un mazo genérico no tiene arquetipo dominante', () => {
    const types = ['Human Soldier', 'Elf Druid', 'Zombie', 'Dragon', 'Wizard', 'Goblin', 'Angel', 'Beast', 'Cleric', 'Rogue'];
    const deck = [
      ...types.flatMap((t, i) => many(`Creature ${i}`, 2, `Creature — ${t}`)),
      ...many('Removal', 8, 'Instant', 'Destroy target creature.'),
      ...many('Draw', 10, 'Sorcery', 'Draw two cards.'),
      ...many('Rock', 6, 'Artifact', 'Add {C}.'),
      ...lands(37),
    ];
    const result = analyzeArchetypes({ cards: deck });
    expect(result.hasDominant).toBe(false);
    expect(result.archetypes.every((a) => a.confidence === 'baja')).toBe(true);
  });

  it('4 criaturas de un tipo no hacen tribal', () => {
    const deck = [
      ...many('Dragon', 4, 'Creature — Dragon'),
      ...many('Soldier', 4, 'Creature — Human Soldier'),
      ...many('Beast', 4, 'Creature — Beast'),
      ...many('Wizard', 4, 'Creature — Human Wizard'),
      ...many('Cleric', 4, 'Creature — Human Cleric'),
      ...lands(36),
      ...fillerSpells(15),
    ];
    const result = analyzeArchetypes({ cards: deck });
    expect(result.archetypes.some((a) => a.id.startsWith('tribal-'))).toBe(false);
  });
});

describe('analyzeWinPlan', () => {
  it('un combo de 2 cartas es el plan principal', () => {
    const deck = [
      ...many('Elf', 20, 'Creature — Elf Druid', 'Add {G}.'),
      ...lands(36),
      ...fillerSpells(10),
    ];
    const result = analyzeWinPlan({
      cards: deck,
      combos: { twoCard: 1, threePlus: 0, total: 1 },
    });
    expect(result.primary.id).toBe('combo');
    expect(result.primary.confidence).toBe('alta');
    expect(result.secondary?.id).toBe('combate');
  });

  it('sin señales claras declara plan no dominante', () => {
    const deck = [...many('Rock', 6, 'Artifact', 'Add {C}.'), ...lands(37), ...fillerSpells(20)];
    const result = analyzeWinPlan({ cards: deck });
    expect(result.primary.id).toBe('sin-plan-claro');
    expect(result.secondary).toBeNull();
  });
});
