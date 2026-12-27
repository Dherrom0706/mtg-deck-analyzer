/**
 * Paginación de la lista de mazos del perfil: 20 por página y solo 4
 * números de página visibles a la vez; la ventana se desplaza conforme
 * avanzas (pedido expreso de Dionisio, issue visual n.º 2).
 */

export const PROFILE_PAGE_SIZE = 20;
export const PAGE_WINDOW_SIZE = 4;

/** Número de páginas para `totalItems` elementos (mínimo 1). */
export function totalPages(totalItems: number, pageSize = PROFILE_PAGE_SIZE): number {
  if (pageSize <= 0) return 1;
  return Math.max(1, Math.ceil(totalItems / pageSize));
}

/** Limita una página al rango válido [1, pages]. */
export function clampPage(page: number, pages: number): number {
  if (!Number.isFinite(page)) return 1;
  return Math.min(Math.max(1, Math.trunc(page)), Math.max(1, pages));
}

/**
 * Ventana de números de página visibles: como máximo `windowSize`
 * números, siempre incluye la página actual y nunca sale de
 * [1, pages]. La ventana se centra en la actual cuando puede
 * (p. ej. página 5 de 12 → 4-5-6-7) y se pega a los extremos
 * al principio y al final (1 de 12 → 1-2-3-4; 12 de 12 → 9-10-11-12).
 */
export function pageWindow(
  currentPage: number,
  pages: number,
  windowSize = PAGE_WINDOW_SIZE,
): number[] {
  const total = Math.max(1, Math.trunc(pages) || 1);
  const size = Math.min(Math.max(1, windowSize), total);
  const current = clampPage(currentPage, total);
  // Mitad de la ventana a la izquierda de la actual (con 4: una antes,
  // dos después), recortada para no salir del rango.
  let start = current - Math.floor((size - 1) / 2);
  start = Math.min(Math.max(1, start), total - size + 1);
  return Array.from({ length: size }, (_, i) => start + i);
}

/** Elementos de la página `page` (1-based, recortada al rango válido). */
export function pageSlice<T>(
  items: T[],
  page: number,
  pageSize = PROFILE_PAGE_SIZE,
): T[] {
  const current = clampPage(page, totalPages(items.length, pageSize));
  const start = (current - 1) * pageSize;
  return items.slice(start, start + pageSize);
}
