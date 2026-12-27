import { type Locator, type Page, type TestInfo } from '@playwright/test';

export async function attachScreenshot(testInfo: TestInfo, target: Page | Locator, name: string) {
  const body = 'goto' in target ? await target.screenshot({ fullPage: true }) : await target.screenshot();
  await testInfo.attach(name, { body, contentType: 'image/png' });
}

export async function attachText(testInfo: TestInfo, name: string, lines: string[]) {
  await testInfo.attach(name, { body: lines.join('\n') + '\n', contentType: 'text/plain' });
}
