import { describe, expect, it } from 'vitest';
import { isValidArchidektUsername, parseArchidektProfile } from './profile';

// Fixture recortada de la respuesta real de Archidekt para el perfil
// Doxyer (verificada el 2026-12-27), forma cruda de /api/decks/v3/.
const RAW_DOXYER = {
  count: 5,
  next: null,
  results: [
    {
      id: 29504010,
      name: 'Ezio nuevo arreglado',
      size: 100,
      updatedAt: '2026-12-21T17:27:29.330925Z',
      private: false,
      unlisted: false,
      colors: { W: 21, U: 14, B: 29, R: 13, G: 11 },
    },
    {
      id: 29503710,
      name: 'Ezio nuevo',
      size: 36,
      updatedAt: '2026-12-21T14:59:05.514399Z',
      private: false,
      unlisted: false,
      colors: { W: 8, U: 7, B: 15, R: 6, G: 4 },
    },
    {
      id: 17716973,
      name: 'Voja',
      size: 100,
      updatedAt: '2026-11-02T10:00:00.000000Z',
      private: false,
      unlisted: true,
      colors: { W: 0, U: 0, B: 0, R: 12, G: 30 },
    },
  ],
};

// Forma normalizada que devuelve el Worker.
const WORKER_DOXYER = {
  username: 'Doxyer',
  count: 2,
  decks: [
    {
      id: 29503710,
      name: 'Ezio nuevo',
      size: 36,
      private: false,
      unlisted: false,
      updatedAt: '2026-12-21T14:59:05.514399Z',
      colors: ['W', 'U', 'B', 'R', 'G'],
    },
    {
      id: 29504010,
      name: 'Ezio nuevo arreglado',
      size: 100,
      private: false,
      unlisted: false,
      updatedAt: '2026-12-21T17:27:29.330925Z',
      colors: ['W', 'U', 'B', 'R', 'G'],
    },
  ],
};

describe('isValidArchidektUsername', () => {
  it('acepta nombres normales', () => {
    expect(isValidArchidektUsername('Doxyer')).toBe(true);
    expect(isValidArchidektUsername('dioni.h-1_2')).toBe(true);
  });

  it('rechaza URLs, espacios y símbolos', () => {
    expect(isValidArchidektUsername('https://archidekt.com/Doxyer')).toBe(false);
    expect(isValidArchidektUsername('con espacios')).toBe(false);
    expect(isValidArchidektUsername('')).toBe(false);
    expect(isValidArchidektUsername('a'.repeat(51))).toBe(false);
    expect(isValidArchidektUsername('../etc')).toBe(false);
  });
});

describe('parseArchidektProfile', () => {
  it('parsea la respuesta cruda de Archidekt y ordena por actualización', () => {
    const decks = parseArchidektProfile(RAW_DOXYER, 'Doxyer');
    expect(decks).toHaveLength(3);
    expect(decks[0].name).toBe('Ezio nuevo arreglado');
    expect(decks[0].size).toBe(100);
    expect(decks[0].colors).toEqual(['W', 'U', 'B', 'R', 'G']);
    expect(decks[2].name).toBe('Voja');
    expect(decks[2].unlisted).toBe(true);
    expect(decks[2].colors).toEqual(['R', 'G']);
  });

  it('parsea la respuesta normalizada del Worker', () => {
    const decks = parseArchidektProfile(WORKER_DOXYER, 'Doxyer');
    expect(decks.map((d) => d.id)).toEqual([29504010, 29503710]);
  });

  it('usuario inexistente (count -1) lanza error claro', () => {
    expect(() =>
      parseArchidektProfile(
        { count: -1, next: null, results: [], message: 'No username found' },
        'nadie',
      ),
    ).toThrow(/No existe ningún usuario/);
  });

  it('formato inesperado lanza error y las entradas rotas se descartan', () => {
    expect(() => parseArchidektProfile(null, 'Doxyer')).toThrow(/formato/);
    expect(() => parseArchidektProfile({ hola: 1 }, 'Doxyer')).toThrow(/formato/);
    const decks = parseArchidektProfile(
      { count: 2, results: [{ id: 'x' }, RAW_DOXYER.results[0]] },
      'Doxyer',
    );
    expect(decks).toHaveLength(1);
  });
});
