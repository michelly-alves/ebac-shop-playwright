import { type Locator } from '@playwright/test';

// Não segue redirecionamentos: um link quebrado redirecionado para a página inicial também responderia 200.
export async function linkTargetStatus(link: Locator): Promise<number> {
  const href = await link.getAttribute('href');
  if (!href || href === '#') throw new Error(`Link sem destino: href="${href}"`);
  const response = await link.page().request.get(href, { maxRedirects: 0 });
  return response.status();
}

export async function wordpressPageStatus(link: Locator): Promise<string> {
  const href = await link.getAttribute('href');
  const pageId = href && new URL(href, link.page().url()).searchParams.get('page_id');
  if (!pageId) return 'link sem page_id';
  const response = await link.page().request.get(`/wp-json/wp/v2/pages/${pageId}`);
  return `página ${pageId}: HTTP ${response.status()}`;
}
