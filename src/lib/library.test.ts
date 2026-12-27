import { describe, expect, it } from 'vitest';
import {
  entryKey,
  removeEntry,
  sortEntries,
  upsertEntry,
  type LibraryDraft,
  type LibraryEntry,
} from './library';

let counter = 0;
const makeId = () => `id-${++counter}`;

const ezio: LibraryDraft = {
  name: 'Ezio nuevo arreglado',
  source: 'archidekt',
  sourceId: '29504010',
  sourceUrl: 'https://archidekt.com/decks/29504010',
  text: 'Commander\n1 Ezio Auditore da Firenze\n\nMainboard\n1 Sol Ring',
  commander: 'Ezio Auditore da Firenze',
};

describe('upsertEntry', () => {
  it('da de alta un mazo nuevo', () => {
    const { entries, entry, created } = upsertEntry([], ezio, 1000, makeId);
    expect(created).toBe(true);
    expect(entries).toHaveLength(1);
    expect(entry.savedAt).toBe(1000);
    expect(entry.updatedAt).toBe(1000);
  });

  it('mismo origen+id actualiza en vez de duplicar', () => {
    const first = upsertEntry([], ezio, 1000, makeId);
    const changed = { ...ezio, text: `${ezio.text}\n1 Farewell` };
    const second = upsertEntry(first.entries, changed, 2000, makeId);
    expect(second.created).toBe(false);
    expect(second.entries).toHaveLength(1);
    expect(second.entry.id).toBe(first.entry.id);
    expect(second.entry.savedAt).toBe(1000);
    expect(second.entry.updatedAt).toBe(2000);
    expect(second.entry.text).toContain('Farewell');
  });

  it('mismo texto pegado (aunque cambie el orden) no duplica', () => {
    const pasted: LibraryDraft = {
      name: 'Mi mazo',
      source: 'pegado',
      text: '1 Sol Ring\n1 Farewell',
    };
    const first = upsertEntry([], pasted, 1000, makeId);
    const reordered = { ...pasted, name: 'Mi mazo renombrado', text: '1 Farewell\n1 Sol Ring' };
    const second = upsertEntry(first.entries, reordered, 2000, makeId);
    expect(second.created).toBe(false);
    expect(second.entries).toHaveLength(1);
    expect(second.entry.name).toBe('Mi mazo renombrado');
  });

  it('mazos distintos conviven y quedan ordenados por actualización', () => {
    const first = upsertEntry([], ezio, 1000, makeId);
    const voja: LibraryDraft = {
      name: 'Voja',
      source: 'archidekt',
      sourceId: '17716973',
      text: 'Commander\n1 Voja, Jaws of the Conclave',
    };
    const second = upsertEntry(first.entries, voja, 2000, makeId);
    expect(second.entries.map((e) => e.name)).toEqual([
      'Voja',
      'Ezio nuevo arreglado',
    ]);
    const third = upsertEntry(second.entries, ezio, 3000, makeId);
    expect(third.entries[0].name).toBe('Ezio nuevo arreglado');
  });
});

describe('entryKey / sortEntries / removeEntry', () => {
  it('la clave usa origen+id cuando lo hay', () => {
    expect(entryKey(ezio)).toBe('archidekt:29504010');
    expect(entryKey({ source: 'pegado', text: '1 Sol Ring' })).toContain('texto:');
  });

  it('ordena por updatedAt descendente y borra por id', () => {
    const base: LibraryEntry = {
      ...ezio,
      id: 'a',
      savedAt: 1,
      updatedAt: 1,
    };
    const entries = [base, { ...base, id: 'b', updatedAt: 5 }];
    expect(sortEntries(entries).map((e) => e.id)).toEqual(['b', 'a']);
    expect(removeEntry(entries, 'b').map((e) => e.id)).toEqual(['a']);
  });
});
