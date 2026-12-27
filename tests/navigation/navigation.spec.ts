import { test, expect } from '../../src/fixtures/test';
import { messages } from '../../src/data/messages';
import { attachScreenshot, attachText } from '../../src/utils/evidence';

test.describe('Navegação', () => {
  test('menu "Comprar" abre a vitrine, e a busca encontra e abre o produto', async ({
    page,
    showcase,
    homePage,
    productListPage,
    productPage,
    header,
  }) => {
    const term = showcase.searchTerm;

    await test.step('menu "Comprar" abre a vitrine', async () => {
      await homePage.goto();
      await header.menuLink('Comprar').click();
      await expect(page).toHaveURL(/\/produtos\/$/);
      await expect(productListPage.heading).toHaveText(/produtos/i);
      // A vitrine é ordenada alfabeticamente, com 9 produtos por página; o produto do fluxo não está na primeira.
      await expect(productListPage.productTitles.first()).toBeVisible();
    });

    await test.step(`busca por "${term}" lista o produto`, async () => {
      await header.search(term);
      await expect(page).toHaveURL(new RegExp(`[?&]s=${term}`));
      await expect(productListPage.heading).toHaveText(messages.search.resultsHeading(term));
      await expect(productListPage.product(showcase.name)).toBeVisible();
    });

    await test.step('o resultado abre a página do produto', async () => {
      await productListPage.product(showcase.name).click();
      await expect(page).toHaveURL(new RegExp(`/product/${showcase.slug}/`));
      await expect(productPage.title).toHaveText(showcase.name);
    });
  });

  test('busca por termo inexistente mostra "nenhum produto" e nenhum resultado', async ({
    page,
    homePage,
    productListPage,
    header,
  }) => {
    const term = 'zzxqwknaoexiste123';

    await homePage.goto();
    // A busca só existe nas páginas internas; na home, está em um modal sem rótulo.
    await header.menuLink('Comprar').click();
    await header.search(term);

    await expect(page).toHaveURL(new RegExp(`[?&]s=${term}`));
    await expect(productListPage.heading).toHaveText(messages.search.resultsHeading(term));
    await expect(productListPage.noResults).toContainText(messages.search.noResults);
    await expect(productListPage.productTitles).toHaveCount(0);
  });

  test(
    'BUG-08: "Categorias" e "Mais vendidos", no menu principal, deveriam levar a uma página',
    { tag: '@bug' },
    async ({ page, homePage, header }, testInfo) => {
      await homePage.goto();

      const topLevel = header.menu.locator('ul.megamenu > li > a');
      const items = await topLevel.evaluateAll((links) =>
        links.map((a) => `${(a.textContent ?? '').trim()} → ${a.getAttribute('href')}`),
      );
      const homeSubmenu = await header.menu
        .locator('ul.megamenu > li')
        .filter({ has: page.getByRole('link', { name: 'Home', exact: true }) })
        .locator('.sub-menu a')
        .allTextContents();
      await attachScreenshot(testInfo, header.menu, 'bug08-menu-principal');
      await attachText(testInfo, 'bug08-medicao', [
        'Itens do menu principal e destino:',
        ...items.map((i) => `  - ${i}`),
        `Submenu "Home": ${homeSubmenu.map((t) => t.trim()).join(', ')}`,
      ]);

      for (const name of ['Categorias', 'Mais vendidos']) {
        await expect
          .soft(header.menuLink(name), `BUG-08: "${name}" deveria levar a uma página`)
          .not.toHaveAttribute('href', '#');
      }
    },
  );
});
