import { describe, expect, it } from 'vitest';
import {
  clampPage,
  pageSlice,
  pageWindow,
  totalPages,
} from './pagination';

describe('totalPages', () => {
  it('cuenta páginas de 20 con mínimo 1', () => {
    expect(totalPages(0)).toBe(1);
    expect(totalPages(1)).toBe(1);
    expect(totalPages(20)).toBe(1);
    expect(totalPages(21)).toBe(2);
    expect(totalPages(240)).toBe(12);
  });
});

describe('pageWindow', () => {
  it('una sola página', () => {
    expect(pageWindow(1, 1)).toEqual([1]);
  });

  it('cuatro páginas se ven enteras', () => {
    expect(pageWindow(1, 4)).toEqual([1, 2, 3, 4]);
    expect(pageWindow(4, 4)).toEqual([1, 2, 3, 4]);
  });

  it('cinco páginas: ventana de 4 que se desplaza', () => {
    expect(pageWindow(1, 5)).toEqual([1, 2, 3, 4]);
    expect(pageWindow(3, 5)).toEqual([2, 3, 4, 5]);
    expect(pageWindow(5, 5)).toEqual([2, 3, 4, 5]);
  });

  it('doce páginas: principio, medio y final', () => {
    expect(pageWindow(1, 12)).toEqual([1, 2, 3, 4]);
    expect(pageWindow(2, 12)).toEqual([1, 2, 3, 4]);
    expect(pageWindow(5, 12)).toEqual([4, 5, 6, 7]);
    expect(pageWindow(11, 12)).toEqual([9, 10, 11, 12]);
    expect(pageWindow(12, 12)).toEqual([9, 10, 11, 12]);
  });

  it('nunca más de 4 números, siempre incluye la actual y en rango', () => {
    for (const pages of [1, 2, 3, 4, 5, 7, 12, 30]) {
      for (let page = 1; page <= pages; page++) {
        const window = pageWindow(page, pages);
        expect(window.length).toBeLessThanOrEqual(4);
        expect(window).toContain(page);
        expect(Math.min(...window)).toBeGreaterThanOrEqual(1);
        expect(Math.max(...window)).toBeLessThanOrEqual(pages);
      }
    }
  });

  it('página fuera de rango se recorta', () => {
    expect(pageWindow(0, 12)).toEqual([1, 2, 3, 4]);
    expect(pageWindow(99, 12)).toEqual([9, 10, 11, 12]);
    expect(clampPage(0, 5)).toBe(1);
    expect(clampPage(9, 5)).toBe(5);
  });
});

describe('pageSlice', () => {
  it('devuelve los 20 de la página pedida', () => {
    const items = Array.from({ length: 45 }, (_, i) => i + 1);
    expect(pageSlice(items, 1)).toHaveLength(20);
    expect(pageSlice(items, 2)[0]).toBe(21);
    expect(pageSlice(items, 3)).toEqual([41, 42, 43, 44, 45]);
    expect(pageSlice(items, 99)).toEqual([41, 42, 43, 44, 45]);
  });
});
