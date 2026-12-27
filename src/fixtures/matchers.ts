import { expect as baseExpect, type Locator } from '@playwright/test';
import { formatBRL, toCents } from '../utils/money';

export const expect = baseExpect.extend({
  async toHaveCents(locator: Locator, expected: number, options?: { timeout?: number }) {
    const isNot = this.isNot;
    let received: number | undefined;
    let lastText: string | undefined;
    let pass: boolean;
    try {
      await baseExpect
        .poll(async () => {
          received = undefined;
          lastText = undefined;
          // Uma exceção encerraria o poll imediatamente; sem valor legível, retorna null e a leitura é repetida.
          try {
            lastText = await locator.innerText({ timeout: 1_000 });
            received = toCents(lastText);
          } catch {
            return null;
          }
          return received === expected;
        }, options)
        .toBe(!isNot);
      pass = !isNot;
    } catch {
      pass = isNot;
    }

    return {
      name: 'toHaveCents',
      pass,
      expected,
      actual: received,
      message: () =>
        this.utils.matcherHint('toHaveCents', undefined, undefined, { isNot }) +
        '\n\n' +
        `Locator: ${locator}\n` +
        `Expected: ${isNot ? 'not ' : ''}${this.utils.printExpected(formatBRL(expected))}\n` +
        `Received: ${
          received !== undefined
            ? this.utils.printReceived(formatBRL(received))
            : `(nenhum valor lido${lastText === undefined ? '' : `: "${lastText}"`})`
        }`,
    };
  },
});
