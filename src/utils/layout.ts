import { expect, type Locator } from '@playwright/test';

export async function waitForStablePosition(locator: Locator, { interval = 300, timeout = 10_000 } = {}) {
  let previous: number | undefined;
  await expect
    .poll(
      async () => {
        const box = await locator.boundingBox();
        const current = box ? Math.round(box.y) : -1;
        const stable = current === previous;
        previous = current;
        return stable;
      },
      { intervals: [interval], timeout, message: 'elemento continuou mudando de posição' },
    )
    .toBe(true);
}
