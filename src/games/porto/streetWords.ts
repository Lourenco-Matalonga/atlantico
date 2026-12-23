/**
 * How people write Portuguese street names, and how alike two words are. No imports on purpose:
 * `scripts/build-street-index.mjs` reads the same file, so the index and the search box agree on every word.
 */

/** Short for the kind of street, so only where a name begins: the Ave in "Rua do Ave" is a river. */
const SHORT_TYPES: Readonly<Record<string, string>> = {
  r: 'rua', av: 'avenida', ave: 'avenida', avda: 'avenida', aven: 'avenida', tv: 'travessa', trav: 'travessa', trv: 'travessa', tr: 'travessa', lg: 'largo', lrg: 'largo', lgo: 'largo',
  pc: 'praca', pca: 'praca', prc: 'praca', pr: 'praca', pct: 'praceta', pcta: 'praceta', prct: 'praceta', prcta: 'praceta', al: 'alameda', alam: 'alameda', cc: 'calcada', calc: 'calcada', cal: 'calcada',
  est: 'estrada', estr: 'estrada', esc: 'escadas', bc: 'beco', vl: 'viela', rot: 'rotunda',
};
const SHORT_FORMS: Readonly<Record<string, string>> = {
  qta: 'quinta', urb: 'urbanizacao', bro: 'bairro',
  dr: 'doutor', dra: 'doutora', eng: 'engenheiro', engo: 'engenheiro', prof: 'professor', profa: 'professora', arq: 'arquiteto', arquitecto: 'arquiteto', pe: 'padre', gen: 'general', cap: 'capitao', cor: 'coronel', mal: 'marechal',
  alm: 'almirante', cons: 'conselheiro', visc: 'visconde', pres: 'presidente', gov: 'governador', cmdt: 'comandante', com: 'comendador', ten: 'tenente', sarg: 'sargento', sg: 'sargento',
  sta: 'santa', sto: 'santo', sra: 'senhora', sr: 'senhor', ns: 'nossa', nsa: 'nossa',
};
const OF = /^(d[aeo]s?|n[ao]s?)$/;

/** Lower case, no accents, no punctuation, the usual Portuguese abbreviations written out. */
export function simplify(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .map((word, i, all) => SHORT_FORMS[word] ?? (OF.test(all[i - 1] ?? '') ? word : (SHORT_TYPES[word] ?? word)))
    .join(' ');
}

/** Little words people leave out: "Rua Santa Catarina" is Rua de Santa Catarina. */
const LITTLE = /^(d[aeo]s?|e|n[ao]s?|[ao]s?|aos?)$/;
/** What a way can be called. Getting it wrong ("Rua da Boavista" for the avenue) is a small mistake. */
export const TYPES: ReadonlySet<string> = new Set(['rua', 'avenida', 'travessa', 'largo', 'praca', 'praceta', 'alameda', 'calcada', 'estrada', 'escadas', 'escadaria', 'beco', 'viela', 'rotunda', 'rampa', 'caminho', 'quelha', 'passeio', 'via', 'ruela', 'jardim', 'parque', 'cais', 'ponte', 'esplanada', 'campo', 'patio', 'bairro', 'urbanizacao', 'transversal', 'impasse', 'cangosta', 'congosta', 'azinhaga', 'acesso']);
/** Titles come and go in front of a name. */
export const TITLES: ReadonlySet<string> = new Set(['doutor', 'doutora', 'engenheiro', 'professor', 'professora', 'arquiteto', 'padre', 'general', 'capitao', 'coronel', 'marechal', 'almirante', 'conselheiro', 'visconde', 'presidente', 'governador', 'comandante', 'comendador', 'tenente', 'sargento', 'dom', 'dona', 'santa', 'santo', 'sao', 'senhora', 'senhor', 'nossa', 'infante', 'conde', 'barao', 'duque', 'rei', 'rainha', 'mestre', 'pintor', 'escultor', 'poeta', 'escritor', 'maestro', 'major', 'alferes', 'cardeal', 'bispo', 'frei', 'madre', 'soror']);
/** One or two letters that stand for more than one word. */
const EITHER: Readonly<Record<string, readonly string[]>> = { d: ['dom', 'dona'], s: ['sao', 'santo', 'santa'], n: ['nossa'] };

const UNITS: Readonly<Record<string, number>> = { um: 1, primeiro: 1, dois: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, onze: 11, doze: 12, treze: 13, catorze: 14, quatorze: 14, quinze: 15, dezasseis: 16, dezassete: 17, dezoito: 18, dezanove: 19 };
const TENS: Readonly<Record<string, number>> = { vinte: 20, trinta: 30 };
const MONTHS: ReadonlySet<string> = new Set(['janeiro', 'fevereiro', 'marco', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']);
const ROMAN = /^(x{0,2})(ix|iv|v?i{0,3})$/;
const ROMAN_VALUE: Readonly<Record<string, number>> = { i: 1, ii: 2, iii: 3, iv: 4, v: 5, vi: 6, vii: 7, viii: 8, ix: 9, '': 0 };

/** "IV" → 4. Single letters are initials far more often than numerals, except behind a king's or a pope's name. */
function roman(word: string): number | null {
  const found = word.length > 1 ? ROMAN.exec(word) : null;
  return found ? found[1]!.length * 10 + ROMAN_VALUE[found[2]!]! : null;
}

export function isNumber(word: string): boolean {
  return /^\d+$/.test(word);
}

export function isLittle(word: string): boolean {
  return LITTLE.test(word);
}

/**
 * The words that carry a name, in order: dates and kings' numbers as digits ("Vinte e Cinco de Abril", "Dom João IV"),
 * little words left out.
 */
export function wordsOf(text: string): string[] {
  const raw = simplify(text).split(' ').filter(Boolean);
  const words: string[] = [];
  for (let i = 0; i < raw.length; i += 1) {
    const word = raw[i]!;
    const ten = TENS[word];
    // Number words only count in front of a month: "Rua dos Três Irmãos" keeps its brothers.
    const dated = (from: number): boolean => MONTHS.has(raw[from] ?? '') || (raw[from] === 'de' && MONTHS.has(raw[from + 1] ?? ''));
    if (ten !== undefined) {
      const unit = raw[i + 1] === 'e' ? UNITS[raw[i + 2] ?? ''] : undefined;
      if (unit !== undefined && dated(i + 3)) {
        words.push(String(ten + unit));
        i += 2;
        continue;
      }
      if (dated(i + 1)) {
        words.push(String(ten));
        continue;
      }
    }
    const unit = UNITS[word];
    if (unit !== undefined && dated(i + 1)) words.push(String(unit));
    // "Rua E, Urbanização dos Pinhais": right behind its kind, a letter is a name.
    else if (!isLittle(word) || (i === 1 && word.length === 1 && TYPES.has(raw[0]!))) words.push(isNumber(word) ? String(Number(word)) : String(roman(word) ?? word));
  }
  // "Rua A" is a street too.
  return words.some((word) => !TYPES.has(word)) ? words : raw;
}

/** Whether a number in front of these words is a date: "25 de Abril" is never house number 25. */
export function startsDate(rest: readonly string[]): boolean {
  return MONTHS.has(rest[0] ?? '');
}

/** The words one typed word can stand for. */
export function readings(word: string): readonly string[] {
  return EITHER[word] ?? [word];
}

/** Two spellings that sound alike have one key: "Heroísmo" and "Eroismo", "Sousa" and "Souza", "Paço" and "Passo". */
export function soundOf(word: string): string {
  return word
    .replace(/^h/, '')
    .replace(/ph/g, 'f')
    .replace(/th/g, 't')
    .replace(/lh/g, 'li')
    .replace(/nh/g, 'ni')
    .replace(/sch|sh|ch/g, 'x')
    .replace(/qu(?=[ei])|k/g, 'c')
    .replace(/c(?=[ei])|ss|sc(?=[ei])|z/g, 's')
    .replace(/g(?=[ei])/g, 'j')
    .replace(/gu(?=[ei])/g, 'g')
    .replace(/ou/g, 'o')
    .replace(/ei/g, 'e')
    .replace(/y/g, 'i')
    .replace(/w/g, 'v')
    .replace(/m(?=[bp]|$)/g, 'n')
    .replace(/(.)\1+/g, '$1');
}

/** Letters to change, add, drop or swap to turn one word into the other; anything past `most` is just "too many". */
export function slips(a: string, b: string, most: number): number {
  if (Math.abs(a.length - b.length) > most) return most + 1;
  let older: number[] = [];
  let old = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i += 1) {
    const row = [i];
    let least = i;
    for (let j = 1; j <= b.length; j += 1) {
      let cost = Math.min(old[j]! + 1, row[j - 1]! + 1, old[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) cost = Math.min(cost, older[j - 2]! + 1);
      row.push(cost);
      least = Math.min(least, cost);
    }
    if (least > most) return most + 1;
    older = old;
    old = row;
  }
  return old[b.length]!;
}
