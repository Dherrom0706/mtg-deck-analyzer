import type { DeckEntry, ParsedDeck } from './types';

type Section = 'commander' | 'mainboard' | 'ignored';

const SECTION_HEADERS: Record<string, Section> = {
  commander: 'commander',
  commanders: 'commander',
  comandante: 'commander',
  mainboard: 'mainboard',
  main: 'mainboard',
  deck: 'mainboard',
  mazo: 'mainboard',
  sideboard: 'ignored',
  side: 'ignored',
  maybeboard: 'ignored',
  maybe: 'ignored',
  considering: 'ignored',
  tokens: 'ignored',
  token: 'ignored',
};

/** Quita sufijos de exportación: (SET) 123, *F*, [categoría], etc. */
function cleanCardName(raw: string): string {
  return raw
    .replace(/\s*\*[^*]*\*\s*$/g, '') // *CMDR*, *F* ya extraídos antes si aplica
    .replace(/\s*\([A-Za-z0-9]{2,6}\)\s*[A-Za-z0-9★-]*\s*$/g, '') // (SET) 123
    .replace(/\s*\[[^\]]*\]\s*$/g, '') // [Ramp]
    .trim();
}

function parseEntryLine(
  line: string,
  section: Section,
): DeckEntry | null {
  let isCommander = section === 'commander';
  let text = line.trim();
  if (/\*CMDR\*/i.test(text)) {
    isCommander = true;
    text = text.replace(/\*CMDR\*/gi, '').trim();
  }
  const match = text.match(/^(\d+)\s*x?\s+(.+)$/i);
  if (match) {
    const name = cleanCardName(match[2]);
    if (!name) return null;
    return { quantity: parseInt(match[1], 10), name, isCommander };
  }
  // Línea sin cantidad: solo se acepta como comandante marcado o en su sección.
  if (isCommander && text.length > 1 && !/^\d+$/.test(text)) {
    const name = cleanCardName(text);
    if (name) return { quantity: 1, name, isCommander: true };
  }
  return null;
}

function sectionFromHeader(line: string): Section | null {
  const normalized = line
    .trim()
    .toLowerCase()
    .replace(/[:#]+$/g, '')
    .replace(/\s*\(\d+\)\s*$/, '')
    .trim();
  return SECTION_HEADERS[normalized] ?? null;
}

/**
 * Parsea una lista pegada en formatos habituales de Moxfield/Archidekt/MTGO:
 * "1 Sol Ring", "1x Sol Ring", "1 Sol Ring (C21) 263", secciones
 * Commander/Mainboard/Sideboard y marcador *CMDR*.
 * Sideboard y maybeboard se ignoran (se cuentan en ignoredCount).
 */
export function parseDecklist(text: string): ParsedDeck {
  const commanders: DeckEntry[] = [];
  const mainboard: DeckEntry[] = [];
  const unparsedLines: string[] = [];
  let ignoredCount = 0;
  let section: Section = 'mainboard';

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('//') || line.startsWith('#')) continue;

    const header = sectionFromHeader(line);
    if (header) {
      section = header;
      continue;
    }

    const entry = parseEntryLine(line, section);
    if (!entry) {
      unparsedLines.push(line);
      continue;
    }
    if (section === 'ignored' && !entry.isCommander) {
      ignoredCount += entry.quantity;
    } else if (entry.isCommander) {
      commanders.push(entry);
    } else {
      mainboard.push(entry);
    }
  }

  return {
    commanders: aggregate(commanders),
    mainboard: aggregate(mainboard),
    ignoredCount,
    unparsedLines,
  };
}

function aggregate(entries: DeckEntry[]): DeckEntry[] {
  const byName = new Map<string, DeckEntry>();
  for (const entry of entries) {
    const key = entry.name.toLowerCase();
    const existing = byName.get(key);
    if (existing) existing.quantity += entry.quantity;
    else byName.set(key, { ...entry });
  }
  return [...byName.values()];
}

export function totalCards(deck: ParsedDeck): number {
  const sum = (entries: DeckEntry[]) =>
    entries.reduce((acc, e) => acc + e.quantity, 0);
  return sum(deck.commanders) + sum(deck.mainboard);
}
