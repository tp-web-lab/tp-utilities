/**
 * @module games/cryptarithm/cryptarithm-parser
 * @summary Parser for cryptarithm puzzle definitions.
 */

import type { CryptarithmPuzzle, CryptarithmSpec } from './cryptarithm-types.js';

function normalizeExpression(value: string): string {
  return value
    .trim()
    .toUpperCase()
    .replace(/\s+/g, ' ')
    .replace(/\s*\+\s*/g, ' + ')
    .replace(/\s*=\s*/g, ' = ');
}

function normalizeSolution(value: string): string {
  return value
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/\s*\+\s*/g, ' + ')
    .replace(/\s*=\s*/g, ' = ');
}

interface ParsedSolutionTerm {
  digits: string;
  initialIndexes: number[];
}

function parseEquationTerms(equation: string): { addends: string[]; result: string } {
  const normalized = normalizeExpression(equation);
  const [left, right, extra] = normalized.split('=').map((part) => part?.trim() ?? '');

  if (!left || !right || extra !== undefined) {
    throw new Error('Cryptarithm equation must contain exactly one = sign');
  }

  const addends = left.split('+').map((part) => part.trim());
  if (addends.length < 2 || addends.some((term) => !/^[A-Z]+$/.test(term))) {
    throw new Error('Cryptarithm equation must be an addition of letter words');
  }

  if (!/^[A-Z]+$/.test(right)) {
    throw new Error('Cryptarithm result must be a letter word');
  }

  return { addends, result: right };
}

function parseSolutionToken(token: string): ParsedSolutionTerm {
  let digits = '';
  const initialIndexes: number[] = [];

  for (let index = 0; index < token.length; index++) {
    const char = token.charAt(index);
    if (!/\d/.test(char)) {
      throw new Error('Cryptarithm solution must be an addition of numbers');
    }

    digits += char;
    if (token.charAt(index + 1) === '!') {
      initialIndexes.push(digits.length - 1);
      index += 1;
    }
  }

  return { digits, initialIndexes };
}

function parseSolutionTerms(solution: string): {
  addends: ParsedSolutionTerm[];
  result: ParsedSolutionTerm;
} {
  const normalized = normalizeSolution(solution);
  const [left, right, extra] = normalized.split('=').map((part) => part?.trim() ?? '');

  if (!left || !right || extra !== undefined) {
    throw new Error('Cryptarithm solution must contain exactly one = sign');
  }

  const addends = left.split('+').map((part) => parseSolutionToken(part.trim()));
  if (addends.length < 2) {
    throw new Error('Cryptarithm solution must be an addition of numbers');
  }

  return { addends, result: parseSolutionToken(right) };
}

/** Read the symbolic and numeric equations from a puzzle description. */
export function parseCryptarithmSpec(input: string): CryptarithmSpec {
  const lines = input
    .split('\n')
    .map((line) => line.trimEnd())
    .filter((line) => line.trim().length > 0);

  let equation = '';
  let solution = '';
  let currentKey: 'equation' | 'solution' | null = null;

  for (const line of lines) {
    const trimmed = line.trim();
    const match = /^(equation|solution)\s*:\s*(.+)$/i.exec(trimmed);
    if (!match) {
      const keyOnlyMatch = /^(equation|solution)\s*$/i.exec(trimmed);
      const valueOnlyMatch = /^:\s*(.+)$/i.exec(trimmed);

      if (keyOnlyMatch) {
        currentKey = (keyOnlyMatch[1]?.toLowerCase() as 'equation' | 'solution') ?? null;
        continue;
      }

      if (valueOnlyMatch && currentKey) {
        const value = valueOnlyMatch[1]?.trim() ?? '';
        if (currentKey === 'equation') {
          equation = value;
        } else {
          solution = value;
        }
        currentKey = null;
        continue;
      }

      throw new Error(
        'Cryptarithm blocks must use either "equation: ..." / "solution: ..." lines or definition-list pairs',
      );
    }

    const key = match[1]?.toLowerCase();
    const value = match[2]?.trim() ?? '';

    if (key === 'equation') {
      equation = value;
    } else if (key === 'solution') {
      solution = value;
    }
    currentKey = null;
  }

  if (equation === '' || solution === '') {
    throw new Error('Cryptarithm blocks require both equation and solution');
  }

  return { equation, solution };
}

/** Match words to numbers and derive the digit assigned to each letter. */
export function parseCryptarithm(equation: string, solution: string): CryptarithmPuzzle {
  const equationTerms = parseEquationTerms(equation);
  const solutionTerms = parseSolutionTerms(solution);

  if (equationTerms.addends.length !== solutionTerms.addends.length) {
    throw new Error('Cryptarithm solution must have the same number of addends as the equation');
  }

  const solutionByLetter: Record<string, string> = {};
  const digitToLetter = new Map<string, string>();
  const letters: string[] = [];
  const seenLetters = new Set<string>();
  const initialLetters = new Set<string>();

  for (let index = 0; index < equationTerms.addends.length; index++) {
    const addend = equationTerms.addends[index] ?? '';
    const solutionAddend = solutionTerms.addends[index];
    if (!solutionAddend) {
      throw new Error('Cryptarithm solution must have the same number of addends as the equation');
    }
    if (addend.length !== solutionAddend.digits.length) {
      throw new Error('Each solution addend must match the corresponding word length');
    }

    for (let charIndex = 0; charIndex < addend.length; charIndex++) {
      const letter = addend.charAt(charIndex);
      const digit = solutionAddend.digits.charAt(charIndex);
      const existingDigit = solutionByLetter[letter];
      const existingLetter = digitToLetter.get(digit);

      if (existingDigit && existingDigit !== digit) {
        throw new Error(`Letter ${letter} maps to inconsistent digits`);
      }

      if (existingLetter && existingLetter !== letter) {
        throw new Error(`Digit ${digit} is reused by both ${existingLetter} and ${letter}`);
      }

      solutionByLetter[letter] = digit;
      digitToLetter.set(digit, letter);
      if (!seenLetters.has(letter)) {
        seenLetters.add(letter);
        letters.push(letter);
      }

      if (solutionAddend.initialIndexes.includes(charIndex)) {
        initialLetters.add(letter);
      }
    }
  }

  if (equationTerms.result.length !== solutionTerms.result.digits.length) {
    throw new Error('The solution result must match the result word length');
  }

  for (let charIndex = 0; charIndex < equationTerms.result.length; charIndex++) {
    const letter = equationTerms.result.charAt(charIndex);
    const digit = solutionTerms.result.digits.charAt(charIndex);
    const existingDigit = solutionByLetter[letter];
    const existingLetter = digitToLetter.get(digit);

    if (existingDigit && existingDigit !== digit) {
      throw new Error(`Letter ${letter} maps to inconsistent digits`);
    }

    if (existingLetter && existingLetter !== letter) {
      throw new Error(`Digit ${digit} is reused by both ${existingLetter} and ${letter}`);
    }

    solutionByLetter[letter] = digit;
    digitToLetter.set(digit, letter);
    if (!seenLetters.has(letter)) {
      seenLetters.add(letter);
      letters.push(letter);
    }

    if (solutionTerms.result.initialIndexes.includes(charIndex)) {
      initialLetters.add(letter);
    }
  }

  if (letters.length > 10) {
    throw new Error('Cryptarithm puzzles can use at most 10 distinct letters');
  }

  const leadingLetters = [
    ...new Set([
      ...equationTerms.addends.map((term) => term.charAt(0)),
      equationTerms.result.charAt(0),
    ]),
  ];

  if (leadingLetters.some((letter) => solutionByLetter[letter] === '0')) {
    throw new Error('Leading letters cannot map to 0');
  }

  const addendTotal = solutionTerms.addends.reduce(
    (total, term) => total + BigInt(term.digits),
    0n,
  );
  if (addendTotal !== BigInt(solutionTerms.result.digits)) {
    throw new Error('Cryptarithm solution does not satisfy the equation');
  }

  return {
    equation: normalizeExpression(equation),
    solution: normalizeSolution(solution),
    addends: equationTerms.addends,
    result: equationTerms.result,
    solutionAddends: solutionTerms.addends.map((term) => term.digits),
    solutionResult: solutionTerms.result.digits,
    letters,
    leadingLetters,
    solutionByLetter,
    initialLetters: letters.filter((letter) => initialLetters.has(letter)),
  };
}
