import { errors, type Page, type Request } from '@playwright/test';

export const SIMULATED_RESPONSE_HEADER = 'x-qa-simulated';

export function requestSent(page: Page, matches: (request: Request) => boolean, windowMs: number): Promise<boolean> {
  return page.waitForRequest(matches, { timeout: windowMs }).then(
    () => true,
    (error: unknown) => {
      if (error instanceof errors.TimeoutError) return false;
      throw error;
    },
  );
}

const NGINX_502_PAGE =
  '<html><head><title>502 Bad Gateway</title></head><body><center><h1>502 Bad Gateway</h1></center><hr><center>nginx</center></body></html>';

export async function loseResponse(
  page: Page,
  matches: (url: URL) => boolean,
  trigger: () => Promise<void>,
): Promise<{ status: number; body: string }> {
  let serverReply = { status: 0, body: '' };
  await page.route(
    matches,
    async (route) => {
      const response = await route.fetch();
      serverReply = { status: response.status(), body: await response.text() };
      await route.fulfill({
        status: 502,
        contentType: 'text/html',
        headers: { [SIMULATED_RESPONSE_HEADER]: 'true' },
        body: NGINX_502_PAGE,
      });
    },
    { times: 1 },
  );
  await Promise.all([page.waitForResponse((response) => matches(new URL(response.url()))), trigger()]);
  return serverReply;
}
