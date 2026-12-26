// Working a column out from examples: the user types the value they want for a row or two, and this finds the
// simplest list of pieces (see program.ts) that gives exactly those values from those rows. It is a shortest-path
// search over the first example's text, each step checked against the other examples as it goes.
import type { Example, ExamplePart, ExamplePick } from '../compiler';
import { runPick, splitBy, type Row } from './program';

/** The separators a value is cut at. */
export const SEPARATORS = [' ', ',', '-', '/', '.', '@', '_', ':', ';'];
/** How many pieces of one value are tried from each end. */
const MAX_PIECES = 8;
/** The search gives up after this many states: the examples are then too far from the rows to explain. */
const MAX_STATES = 40_000;

const CASES = [undefined, 'upper', 'lower', 'title'] as const;

interface Candidate {
  pick: ExamplePick;
  value: string;
  cost: number;
}

/** Every piece of a row that could appear in a result, with what it comes to on that row. */
function candidates(row: Row): Candidate[] {
  const out: Candidate[] = [];
  const seen = new Set<string>();
  const add = (pick: ExamplePick, cost: number) => {
    for (const c of CASES) {
      const cased: ExamplePick = c ? { ...pick, case: c } : pick;
      const value = runPick(cased, row);
      if (!value) continue;
      // The same text from the same column by a dearer route adds nothing on this row, but may differ on others,
      // so only exact repeats of route and case are dropped.
      const key = JSON.stringify(cased);
      if (seen.has(key)) continue;
      if (c && value === runPick(pick, row)) continue;
      seen.add(key);
      out.push({ pick: cased, value, cost: cost + (c ? 0.4 : 0) });
    }
  };
  for (const [column, raw] of Object.entries(row)) {
    if (raw == null || raw.trim() === '') continue;
    add({ column }, 1);
    const v = raw.replace(/^ +| +$/g, '');
    for (const by of SEPARATORS) {
      if (!v.includes(by)) continue;
      const n = splitBy(v, by).length;
      for (let i = 1; i <= Math.min(n, MAX_PIECES); i++) {
        add({ column, token: { by, index: i } }, 1.1 + i * 0.01);
        add({ column, token: { by, index: -i } }, 1.15 + i * 0.01);
      }
    }
  }
  return out;
}

const lettersIn = (text: string) => Array.from(text).filter((ch) => /[\p{L}\p{N}]/u.test(ch)).length;

/**
 * Whether the pieces explain the result, or mostly spell it out: letters and digits written out may not outnumber
 * the characters taken from the row, or "Co" of ".com" and the rest typed would pass for a rule.
 */
function explains(parts: ExamplePart[], row: Row): boolean {
  let written = 0;
  let taken = 0;
  for (const p of parts) {
    if ('text' in p) written += lettersIn(p.text);
    else taken += Array.from(runPick(p, row)).length;
  }
  return taken >= written;
}

// Letters and digits typed out are dear: taken from the row they are a rule, typed out they are the same on every row.
const literalCost = (text: string) => 1 + Array.from(text).reduce((n, ch) => n + (/[\p{L}\p{N}]/u.test(ch) ? 4 : 0.25), 0);

interface State {
  pos: number;
  /** How much of each other example's result the pieces so far have produced. */
  others: number[];
  literal: boolean;
  picked: boolean;
  cost: number;
  parts: ExamplePart[];
}

/** A small binary heap, cheapest first. */
class Queue {
  private items: State[] = [];
  get size() {
    return this.items.length;
  }
  push(s: State) {
    const a = this.items;
    a.push(s);
    for (let i = a.length - 1; i > 0; ) {
      const up = (i - 1) >> 1;
      if (a[up]!.cost <= a[i]!.cost) break;
      [a[up], a[i]] = [a[i]!, a[up]!];
      i = up;
    }
  }
  pop(): State | undefined {
    const a = this.items;
    const top = a[0];
    const last = a.pop();
    if (a.length && last) {
      a[0] = last;
      for (let i = 0; ; ) {
        const l = 2 * i + 1;
        const r = l + 1;
        let m = i;
        if (l < a.length && a[l]!.cost < a[m]!.cost) m = l;
        if (r < a.length && a[r]!.cost < a[m]!.cost) m = r;
        if (m === i) break;
        [a[m], a[i]] = [a[i]!, a[m]!];
        i = m;
      }
    }
    return top;
  }
}

/**
 * The simplest pieces that turn every example's row into its result, or undefined when none does: the result then
 * has something no column of the row holds, or the examples disagree. Examples with nothing typed are ignored.
 */
export function synthesise(given: Example[]): ExamplePart[] | undefined {
  const examples = given.filter((e) => e.want !== '');
  const first = examples[0];
  if (!first) return undefined;
  const rest = examples.slice(1);
  const want = first.want;
  const options = candidates(first.from);

  const queue = new Queue();
  const done = new Set<string>();
  queue.push({ pos: 0, others: rest.map(() => 0), literal: false, picked: false, cost: 0, parts: [] });

  /** Add a part, if every other example's result goes on with what the part gives on its row. */
  const extend = (s: State, part: ExamplePart, length: number, cost: number) => {
    const others: number[] = [];
    for (const [k, e] of rest.entries()) {
      const piece = 'text' in part ? part.text : runPick(part, e.from);
      if (!e.want.startsWith(piece, s.others[k]!)) return;
      others.push(s.others[k]! + piece.length);
    }
    queue.push({ pos: s.pos + length, others, literal: 'text' in part, picked: s.picked || !('text' in part), cost: s.cost + cost, parts: [...s.parts, part] });
  };

  for (let seen = 0; queue.size && seen < MAX_STATES; seen++) {
    const s = queue.pop()!;
    const key = `${s.pos}|${s.others.join(',')}|${s.literal ? 1 : 0}${s.picked ? 1 : 0}`;
    if (done.has(key)) continue;
    done.add(key);
    if (s.pos === want.length) {
      if (s.picked && rest.every((e, k) => s.others[k] === e.want.length) && explains(s.parts, first.from)) return s.parts;
      continue;
    }
    for (const c of options) {
      if (want.startsWith(c.value, s.pos)) {
        extend(s, c.pick, c.value.length, c.cost);
        continue;
      }
      // The first few characters: as many as the result goes along with.
      const v = Array.from(c.value);
      let n = 0;
      let at = s.pos;
      while (n < v.length && want.startsWith(v[n]!, at)) at += v[n++]!.length;
      if (n >= 1) extend(s, { ...c.pick, chars: { from: 'start', count: n } }, at - s.pos, c.cost + 0.6);
      // Or the last few, two at least: one character from an end is too often a coincidence.
      for (let m = v.length - 1; m >= 2; m--) {
        const tail = v.slice(-m).join('');
        if (want.startsWith(tail, s.pos)) {
          extend(s, { ...c.pick, chars: { from: 'end', count: m } }, tail.length, c.cost + 0.7);
          break;
        }
      }
    }
    // Text written out, never twice running: two would be one longer text.
    if (!s.literal) for (let end = s.pos + 1; end <= want.length; end++) extend(s, { text: want.slice(s.pos, end) }, end - s.pos, literalCost(want.slice(s.pos, end)));
  }
  return undefined;
}
