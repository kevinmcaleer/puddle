import { describe, expect, it } from 'vitest';
import { describeParts, runParts, type Row } from './program';
import { synthesise } from './synthesise';

const people: Row[] = [
  { first: 'Ada', last: 'Lovelace', email: 'ada.lovelace@example.com', joined: '02/03/2024', phone: '07700 900441' },
  { first: 'Grace', last: 'Hopper', email: 'grace@navy.mil', joined: '11/12/2023', phone: '07700 900510' },
  { first: 'alan', last: 'TURING', email: 'alan.turing@bletchley.org.uk', joined: '23/06/2022', phone: '07700 900803' },
];

/** Work the pieces out from results typed for the first rows, and run them on every row. */
function learn(rows: Row[], wants: string[]) {
  const parts = synthesise(wants.map((want, i) => ({ from: rows[i]!, want })));
  return { parts, words: parts && describeParts(parts), all: parts && rows.map((r) => runParts(parts, r)) };
}

describe('synthesise', () => {
  it('joins two columns with the text between them, from one example', () => {
    const { words, all } = learn(people, ['Ada Lovelace']);
    expect(words).toEqual(['first', 'a space', 'last']);
    expect(all).toEqual(['Ada Lovelace', 'Grace Hopper', 'alan TURING']);
  });

  it('puts the pieces in the order of the example, with punctuation written out', () => {
    const { words, all } = learn(people, ['Lovelace, Ada']);
    expect(words).toEqual(['last', '“, ”', 'first']);
    expect(all![1]).toBe('Hopper, Grace');
  });

  it('takes an initial', () => {
    const { words, all } = learn(people, ['A. Lovelace']);
    expect(words).toEqual(['first character of first', '“. ”', 'last']);
    expect(all![1]).toBe('G. Hopper');
  });

  it('takes the piece of an email after the @, and a second example settles which piece when one leaves it open', () => {
    expect(learn(people, ['example.com']).all).toEqual(['example.com', 'navy.mil', 'bletchley.org.uk']);
    // "ada" is the first name in lower case, or the start of the email: Grace's row says which.
    const one = learn(people, ['ada']);
    expect(one.all![0]).toBe('ada');
    const two = learn(people, ['ada', 'grace']);
    expect(two.all).toEqual(['ada', 'grace', 'alan']);
  });

  it('takes a piece of a date written as text, counted from the end when that is what fits every example', () => {
    const { words, all } = learn(people, ['2024']);
    expect(words).toEqual(['third piece between slashes of joined']);
    expect(all).toEqual(['2024', '2023', '2022']);
  });

  it('takes the last few characters', () => {
    const { words, all } = learn(people, ['x441', 'x510']);
    expect(words).toEqual(['“x”', 'last 3 characters of phone']);
    expect(all![2]).toBe('x803');
  });

  it('changes case when the example does', () => {
    const { all } = learn([people[2]!, people[0]!], ['Alan Turing', 'Ada Lovelace']);
    expect(all).toEqual(['Alan Turing', 'Ada Lovelace']);
    expect(learn(people, ['ADA']).words).toEqual(['first, in capitals']);
  });

  it('counts pieces from the end when the rows have different numbers of them', () => {
    const rows: Row[] = [{ name: 'Ada King Lovelace' }, { name: 'Grace Hopper' }];
    expect(learn(rows, ['Lovelace', 'Hopper']).words).toEqual(['last word of name']);
  });

  it('counts words across runs of spaces', () => {
    const rows: Row[] = [{ name: 'Ada Lovelace' }, { name: 'Grace   Hopper' }];
    expect(learn(rows, ['Lovelace']).all).toEqual(['Lovelace', 'Hopper']);
  });

  it('prefers a capital taken from the row to one typed out', () => {
    expect(learn([{ name: 'alice patel' }, { name: 'bob nguyen' }], ['A. Patel']).all).toEqual(['A. Patel', 'B. Nguyen']);
  });

  it('ignores spaces around a value, as the step does', () => {
    expect(learn([{ a: '  Ada ', b: 'Lovelace' }], ['Ada Lovelace']).words).toEqual(['a', 'a space', 'b']);
  });

  it('finds nothing when the result is not in the row, when examples disagree, or when nothing is typed', () => {
    expect(learn(people, ['Countess']).parts).toBeUndefined();
    expect(learn(people, ['Ada', 'Hopper', 'bletchley']).parts).toBeUndefined();
    expect(learn(people, ['']).parts).toBeUndefined();
    expect(synthesise([])).toBeUndefined();
  });

  it('skips rows left blank between examples', () => {
    expect(learn(people, ['Ada Lovelace', '', 'alan TURING']).words).toEqual(['first', 'a space', 'last']);
  });

  it('gives an empty row an empty value, not the text between the pieces alone', () => {
    const { parts } = learn(people, ['Ada Lovelace']);
    expect(runParts(parts!, { first: null, last: null })).toBe(' ');
    expect(runParts([{ column: 'first' }], { first: null })).toBeNull();
  });
});
