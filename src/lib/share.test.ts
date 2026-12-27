import { describe, expect, it } from 'vitest';
import {
  buildShareUrl,
  decodeSharePayload,
  encodeSharePayload,
  MAX_SHARED_LIST_CHARS,
} from './share';

describe('encodeSharePayload / decodeSharePayload', () => {
  it('ida y vuelta de un mazo de Archidekt por id', () => {
    const payload = encodeSharePayload({
      source: 'archidekt',
      sourceId: '29504010',
      text: 'Commander\n1 Ezio Auditore da Firenze',
    });
    expect(payload).toBe('a:29504010');
    expect(decodeSharePayload(`#d=${payload}`)).toEqual({
      kind: 'archidekt',
      id: '29504010',
    });
  });

  it('ida y vuelta de un mazo de Moxfield por publicId', () => {
    const payload = encodeSharePayload({
      source: 'moxfield',
      sourceId: 'AbC-123_xYz',
      text: '1 Sol Ring',
    });
    expect(payload).toBe('m:AbC-123_xYz');
    expect(decodeSharePayload(`#d=${payload}`)).toEqual({
      kind: 'moxfield',
      id: 'AbC-123_xYz',
    });
  });

  it('ida y vuelta de una lista pegada con unicode', () => {
    const text =
      "Commander\n1 Lim-Dûl, the Necromancer\n\nMainboard\n1 Séance\n1 Jötun Grunt\n1 Sol Ring";
    const payload = encodeSharePayload({ source: 'pegado', text });
    expect(payload.startsWith('l:')).toBe(true);
    // El payload debe ser seguro para una URL: sin +, / ni =.
    expect(payload.slice(2)).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(decodeSharePayload(`#d=${payload}`)).toEqual({
      kind: 'list',
      text,
    });
  });

  it('sin id de origen válido incrusta la lista aunque la fuente sea Archidekt/Moxfield', () => {
    const text = '1 Sol Ring';
    expect(
      encodeSharePayload({ source: 'archidekt', text }).startsWith('l:'),
    ).toBe(true);
    expect(
      encodeSharePayload({ source: 'archidekt', sourceId: 'no-numerico', text })
        .startsWith('l:'),
    ).toBe(true);
    expect(
      encodeSharePayload({ source: 'moxfield', sourceId: 'con espacios', text })
        .startsWith('l:'),
    ).toBe(true);
  });

  it('buildShareUrl pone el payload en el hash y descarta un hash previo', () => {
    expect(buildShareUrl('https://ejemplo.workers.dev/', 'a:123')).toBe(
      'https://ejemplo.workers.dev/#d=a:123',
    );
    expect(buildShareUrl('https://ejemplo.workers.dev/#d=a:999', 'a:123')).toBe(
      'https://ejemplo.workers.dev/#d=a:123',
    );
  });

  it('payloads inválidos o corruptos devuelven null, nunca excepción', () => {
    const invalid = [
      '',
      '#',
      '#otra-cosa',
      '#d=',
      '#d=sin-separador',
      '#d=x:123',
      '#d=a:',
      '#d=a:abc',
      '#d=a:123abc',
      '#d=a:-1',
      '#d=m:',
      '#d=m:con espacios',
      '#d=m:bad/id',
      '#d=l:',
      '#d=l:!!!',
      '#d=l:abcde', // longitud % 4 === 1: base64 imposible
      '#d=l:_w', // 0xFF: no es UTF-8 válido
      '#d=l:IA', // decodifica a un espacio: lista vacía
    ];
    for (const hash of invalid) {
      expect(decodeSharePayload(hash), hash).toBeNull();
    }
  });

  it('una lista incrustada por encima del límite se rechaza', () => {
    const text = '1 Sol Ring\n'.repeat(MAX_SHARED_LIST_CHARS);
    const payload = encodeSharePayload({ source: 'pegado', text });
    expect(decodeSharePayload(`#d=${payload}`)).toBeNull();
  });
});
